"""
Model training pipeline for PULSO viral prediction.
Supports multiple model types with proper evaluation.
"""

import os
import json
import pickle
import logging
import numpy as np
import pandas as pd
from pathlib import Path
from typing import Dict, List, Tuple, Optional, Any
from dataclasses import dataclass
from sklearn.model_selection import cross_val_score, KFold
from sklearn.metrics import (
    mean_absolute_error, mean_squared_error, r2_score,
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, classification_report, confusion_matrix
)
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.linear_model import Ridge, LogisticRegression
import lightgbm as lgb
import catboost as cb
import xgboost as xgb
import joblib

logger = logging.getLogger(__name__)


@dataclass
class ModelConfig:
    model_type: str  # 'lgb', 'cb', 'xgb', 'rf', 'ridge'
    task: str  # 'regression' or 'classification'
    params: Dict
    target_col: str


DEFAULT_CONFIGS = {
    'lgb_regression': ModelConfig(
        model_type='lgb',
        task='regression',
        target_col='viral_score',
        params={
            'objective': 'regression',
            'metric': 'mae',
            'boosting_type': 'gbdt',
            'num_leaves': 31,
            'learning_rate': 0.05,
            'feature_fraction': 0.8,
            'bagging_fraction': 0.8,
            'bagging_freq': 5,
            'verbose': -1,
            'random_state': 42,
            'n_estimators': 1000,
            'early_stopping_rounds': 50,
        }
    ),
    'lgb_classification': ModelConfig(
        model_type='lgb',
        task='classification',
        target_col='is_high_relative',
        params={
            'objective': 'binary',
            'metric': 'auc',
            'boosting_type': 'gbdt',
            'num_leaves': 31,
            'learning_rate': 0.05,
            'feature_fraction': 0.8,
            'bagging_fraction': 0.8,
            'bagging_freq': 5,
            'verbose': -1,
            'random_state': 42,
            'n_estimators': 1000,
            'early_stopping_rounds': 50,
        }
    ),
    'cb_regression': ModelConfig(
        model_type='cb',
        task='regression',
        target_col='viral_score',
        params={
            'loss_function': 'MAE',
            'eval_metric': 'MAE',
            'iterations': 1000,
            'learning_rate': 0.05,
            'depth': 6,
            'l2_leaf_reg': 3,
            'random_seed': 42,
            'early_stopping_rounds': 50,
            'verbose': False,
        }
    ),
    'xgb_regression': ModelConfig(
        model_type='xgb',
        task='regression',
        target_col='viral_score',
        params={
            'objective': 'reg:squarederror',
            'eval_metric': 'mae',
            'max_depth': 6,
            'learning_rate': 0.05,
            'subsample': 0.8,
            'colsample_bytree': 0.8,
            'n_estimators': 1000,
            'early_stopping_rounds': 50,
            'random_state': 42,
            'verbosity': 0,
        }
    ),
    'rf_regression': ModelConfig(
        model_type='rf',
        task='regression',
        target_col='viral_score',
        params={
            'n_estimators': 500,
            'max_depth': 15,
            'min_samples_split': 5,
            'min_samples_leaf': 2,
            'max_features': 'sqrt',
            'random_state': 42,
            'n_jobs': -1,
        }
    ),
    'ridge_regression': ModelConfig(
        model_type='ridge',
        task='regression',
        target_col='viral_score',
        params={
            'alpha': 1.0,
            'random_state': 42,
        }
    ),
}


class ModelTrainer:
    """Trains and evaluates viral prediction models."""

    def __init__(self, config: ModelConfig, output_dir: str = "./models"):
        self.config = config
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.model = None
        self.scaler = StandardScaler()
        self.feature_names = None
        self.is_fitted = False

    def prepare_data(self, df: pd.DataFrame) -> Tuple[np.ndarray, np.ndarray]:
        """Prepare features and target from dataframe."""
        # Select numeric features only
        exclude_cols = ['author_id', 'video_id', 'create_time', 'performance_tier']
        exclude_cols += [c for c in df.columns if df[c].dtype == 'object']
        exclude_cols += [c for c in df.columns if 'creator' in c.lower() and 'count' not in c.lower()]
        
        # Keep only numeric columns
        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
        feature_cols = [c for c in numeric_cols if c not in exclude_cols and c != self.config.target_col]
        
        # Remove target from features if present
        if self.config.target_col in feature_cols:
            feature_cols.remove(self.config.target_col)

        X = df[feature_cols].fillna(0).values
        y = df[self.config.target_col].fillna(0).values

        self.feature_names = feature_cols
        return X, y

    def train(self, train_df: pd.DataFrame, val_df: pd.DataFrame) -> Dict[str, float]:
        """Train model with validation."""
        logger.info(f"Training {self.config.model_type} for {self.config.task}")
        
        X_train, y_train = self.prepare_data(train_df)
        X_val, y_val = self.prepare_data(val_df)

        # Scale features for linear models
        if self.config.model_type in ['ridge', 'logistic']:
            X_train = self.scaler.fit_transform(X_train)
            X_val = self.scaler.transform(X_val)

        # Train based on model type
        if self.config.model_type == 'lgb':
            self.model = self._train_lightgbm(X_train, y_train, X_val, y_val)
        elif self.config.model_type == 'cb':
            self.model = self._train_catboost(X_train, y_train, X_val, y_val)
        elif self.config.model_type == 'xgb':
            self.model = self._train_xgboost(X_train, y_train, X_val, y_val)
        elif self.config.model_type == 'rf':
            self.model = self._train_random_forest(X_train, y_train)
        elif self.config.model_type == 'ridge':
            self.model = self._train_ridge(X_train, y_train)
        else:
            raise ValueError(f"Unknown model type: {self.config.model_type}")

        # Evaluate on validation
        metrics = self.evaluate(X_val, y_val)
        
        self.is_fitted = True
        return metrics

    def _train_lightgbm(self, X_train, y_train, X_val, y_val):
        """Train LightGBM model."""
        train_data = lgb.Dataset(X_train, label=y_train, feature_name=self.feature_names)
        val_data = lgb.Dataset(X_val, label=y_val, feature_name=self.feature_names, reference=train_data)

        params = self.config.params.copy()
        n_estimators = params.pop('n_estimators', 1000)
        early_stopping = params.pop('early_stopping_rounds', 50)

        model = lgb.train(
            params,
            train_data,
            num_boost_round=n_estimators,
            valid_sets=[train_data, val_data],
            valid_names=['train', 'val'],
            callbacks=[lgb.early_stopping(early_stopping), lgb.log_evaluation(100)]
        )
        return model

    def _train_catboost(self, X_train, y_train, X_val, y_val):
        """Train CatBoost model."""
        model = cb.CatBoostRegressor(**self.config.params) if self.config.task == 'regression' else cb.CatBoostClassifier(**self.config.params)
        
        model.fit(
            X_train, y_train,
            eval_set=(X_val, y_val),
            feature_names=self.feature_names,
            use_best_model=True
        )
        return model

    def _train_xgboost(self, X_train, y_train, X_val, y_val):
        """Train XGBoost model."""
        model = xgb.XGBRegressor(**self.config.params) if self.config.task == 'regression' else xgb.XGBClassifier(**self.config.params)
        
        model.fit(
            X_train, y_train,
            eval_set=[(X_val, y_val)],
            verbose=False
        )
        return model

    def _train_random_forest(self, X_train, y_train):
        """Train Random Forest."""
        if self.config.task == 'regression':
            model = RandomForestRegressor(**self.config.params)
        else:
            model = RandomForestClassifier(**self.config.params)
        
        model.fit(X_train, y_train)
        return model

    def _train_ridge(self, X_train, y_train):
        """Train Ridge Regression."""
        model = Ridge(**self.config.params)
        model.fit(X_train, y_train)
        return model

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        """Make predictions on new data."""
        if not self.is_fitted:
            raise ValueError("Model not fitted yet")

        X, _ = self.prepare_data(df)
        
        if self.config.model_type in ['ridge', 'logistic']:
            X = self.scaler.transform(X)

        if self.config.model_type == 'lgb':
            return self.model.predict(X, num_iteration=self.model.best_iteration)
        else:
            return self.model.predict(X)

    def predict_proba(self, df: pd.DataFrame) -> np.ndarray:
        """Predict probabilities (classification only)."""
        if self.config.task != 'classification':
            raise ValueError("predict_proba only available for classification models")

        X, _ = self.prepare_data(df)
        
        if self.config.model_type in ['ridge', 'logistic']:
            X = self.scaler.transform(X)

        if self.config.model_type == 'lgb':
            return self.model.predict(X, num_iteration=self.model.best_iteration)
        elif hasattr(self.model, 'predict_proba'):
            return self.model.predict_proba(X)[:, 1]
        else:
            # For models without predict_proba, return predictions
            return self.model.predict(X)

    def evaluate(self, X: np.ndarray, y: np.ndarray) -> Dict[str, float]:
        """Evaluate model performance."""
        if self.config.model_type == 'lgb':
            y_pred = self.model.predict(X, num_iteration=self.model.best_iteration)
        else:
            y_pred = self.model.predict(X)

        metrics = {}

        if self.config.task == 'regression':
            metrics['mae'] = mean_absolute_error(y, y_pred)
            metrics['rmse'] = np.sqrt(mean_squared_error(y, y_pred))
            metrics['r2'] = r2_score(y, y_pred)
            
            # Spearman correlation
            from scipy.stats import spearmanr
            metrics['spearman'] = spearmanr(y, y_pred).correlation
            
            # Calibration: mean predicted vs actual by decile
            deciles = pd.qcut(y_pred, 10, labels=False, duplicates='drop')
            calibration = pd.DataFrame({'pred': y_pred, 'actual': y}).groupby(deciles).mean()
            metrics['calibration_slope'] = np.polyfit(calibration['pred'], calibration['actual'], 1)[0] if len(calibration) > 1 else 1.0

        else:  # classification
            y_pred_binary = (y_pred > 0.5).astype(int)
            metrics['accuracy'] = accuracy_score(y, y_pred_binary)
            metrics['precision'] = precision_score(y, y_pred_binary, zero_division=0)
            metrics['recall'] = recall_score(y, y_pred_binary, zero_division=0)
            metrics['f1'] = f1_score(y, y_pred_binary, zero_division=0)
            metrics['roc_auc'] = roc_auc_score(y, y_pred)

        logger.info(f"Validation metrics: {metrics}")
        return metrics

    def get_feature_importance(self) -> pd.DataFrame:
        """Get feature importance."""
        if not self.is_fitted:
            raise ValueError("Model not fitted yet")

        if self.config.model_type in ['lgb', 'cb', 'xgb', 'rf']:
            if self.config.model_type == 'lgb':
                importance = self.model.feature_importance(importance_type='gain')
            elif self.config.model_type == 'cb':
                importance = self.model.get_feature_importance()
            elif self.config.model_type == 'xgb':
                importance = self.model.feature_importances_
            else:  # rf
                importance = self.model.feature_importances_

            return pd.DataFrame({
                'feature': self.feature_names,
                'importance': importance
            }).sort_values('importance', ascending=False)

        elif self.config.model_type == 'ridge':
            return pd.DataFrame({
                'feature': self.feature_names,
                'importance': np.abs(self.model.coef_)
            }).sort_values('importance', ascending=False)

        return pd.DataFrame()

    def save(self, name: str = None):
        """Save model and scaler."""
        if not self.is_fitted:
            raise ValueError("Model not fitted yet")

        name = name or f"{self.config.model_type}_{self.config.task}_{self.config.target_col}"
        model_path = self.output_dir / f"{name}.pkl"
        scaler_path = self.output_dir / f"{name}_scaler.pkl"
        metadata_path = self.output_dir / f"{name}_metadata.json"

        # Save model
        if self.config.model_type == 'lgb':
            self.model.save_model(str(model_path.with_suffix('.txt')))
        else:
            joblib.dump(self.model, model_path)

        # Save scaler
        if self.config.model_type in ['ridge', 'logistic']:
            joblib.dump(self.scaler, scaler_path)

        # Save metadata
        metadata = {
            'model_type': self.config.model_type,
            'task': self.config.task,
            'target_col': self.config.target_col,
            'feature_names': self.feature_names,
            'params': self.config.params,
        }
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=2, default=str)

        logger.info(f"Model saved to {model_path}")
        return model_path

    @classmethod
    def load(cls, model_path: str, metadata_path: str = None):
        """Load saved model."""
        metadata_path = metadata_path or model_path.replace('.pkl', '_metadata.json').replace('.txt', '_metadata.json')
        
        with open(metadata_path, 'r') as f:
            metadata = json.load(f)

        config = ModelConfig(**metadata)
        trainer = cls(config)
        
        if config.model_type == 'lgb':
            trainer.model = lgb.Booster(model_file=model_path)
        else:
            trainer.model = joblib.load(model_path)

        if config.model_type in ['ridge', 'logistic']:
            scaler_path = model_path.replace('.pkl', '_scaler.pkl').replace('.txt', '_scaler.pkl')
            trainer.scaler = joblib.load(scaler_path)

        trainer.feature_names = metadata['feature_names']
        trainer.is_fitted = True
        return trainer


def evaluate_model_comprehensive(
    trainer: ModelTrainer,
    test_df: pd.DataFrame,
    creator_col: str = 'author_id'
) -> Dict[str, Any]:
    """Comprehensive evaluation including per-creator and per-platform breakdown."""
    
    X_test, y_test = trainer.prepare_data(test_df)
    y_pred = trainer.predict(test_df)
    
    results = {
        'overall': trainer.evaluate(X_test, y_test),
        'feature_importance': trainer.get_feature_importance().to_dict('records'),
    }

    # Per-creator evaluation (if enough creators)
    if creator_col in test_df.columns:
        creator_metrics = []
        for creator_id, group in test_df.groupby(creator_col):
            if len(group) >= 3:  # Minimum samples
                X_g, y_g = trainer.prepare_data(group)
                if len(X_g) > 0:
                    try:
                        metrics = trainer.evaluate(X_g, y_g)
                        metrics['creator_id'] = creator_id
                        metrics['n_samples'] = len(group)
                        creator_metrics.append(metrics)
                    except:
                        pass
        
        if creator_metrics:
            creator_df = pd.DataFrame(creator_metrics)
            results['per_creator'] = {
                'mean_mae': creator_df['mae'].mean() if 'mae' in creator_df.columns else None,
                'median_mae': creator_df['mae'].median() if 'mae' in creator_df.columns else None,
                'creators_evaluated': len(creator_metrics),
            }

    # Performance by viral tier
    if 'performance_tier' in test_df.columns:
        tier_metrics = {}
        for tier in test_df['performance_tier'].unique():
            tier_df = test_df[test_df['performance_tier'] == tier]
            if len(tier_df) >= 10:
                X_t, y_t = trainer.prepare_data(tier_df)
                tier_metrics[tier] = trainer.evaluate(X_t, y_t)
        results['by_tier'] = tier_metrics

    # Performance by follower count buckets
    if 'author_follower_count' in test_df.columns:
        test_df['follower_bucket'] = pd.qcut(
            test_df['author_follower_count'], 
            q=5, 
            labels=['very_small', 'small', 'medium', 'large', 'very_large'],
            duplicates='drop'
        )
        bucket_metrics = {}
        for bucket in test_df['follower_bucket'].unique():
            bucket_df = test_df[test_df['follower_bucket'] == bucket]
            if len(bucket_df) >= 10:
                X_b, y_b = trainer.prepare_data(bucket_df)
                bucket_metrics[bucket] = trainer.evaluate(X_b, y_b)
        results['by_follower_bucket'] = bucket_metrics

    return results


def run_training_pipeline(
    dataset_name: str,
    data_dir: str = "./data",
    model_configs: List[str] = None,
    output_dir: str = "./models"
) -> Dict[str, Any]:
    """Run complete training pipeline for multiple models."""
    
    if model_configs is None:
        model_configs = ['lgb_regression', 'cb_regression', 'xgb_regression', 'rf_regression', 'ridge_regression']

    # Load processed data
    processed_dir = Path(data_dir) / "processed" / dataset_name
    train_df = pd.read_parquet(processed_dir / "train.parquet")
    val_df = pd.read_parquet(processed_dir / "val.parquet")
    test_df = pd.read_parquet(processed_dir / "test.parquet")

    logger.info(f"Loaded data: train={len(train_df)}, val={len(val_df)}, test={len(test_df)}")

    results = {}

    for config_name in model_configs:
        logger.info(f"\n{'='*50}")
        logger.info(f"Training {config_name}")
        logger.info(f"{'='*50}")

        config = DEFAULT_CONFIGS[config_name]
        trainer = ModelTrainer(config, output_dir)

        try:
            # Train
            val_metrics = trainer.train(train_df, val_df)
            
            # Save model
            model_path = trainer.save()

            # Comprehensive evaluation
            eval_results = evaluate_model_comprehensive(trainer, test_df)
            eval_results['validation_metrics'] = val_metrics
            eval_results['model_path'] = str(model_path)

            results[config_name] = eval_results

            logger.info(f"{config_name} completed. Val MAE: {val_metrics.get('mae', 'N/A')}")

        except Exception as e:
            logger.error(f"Failed to train {config_name}: {e}")
            results[config_name] = {'error': str(e)}

    # Save comparison results
    comparison_path = Path(output_dir) / "model_comparison.json"
    with open(comparison_path, 'w') as f:
        # Convert numpy types to native Python
        def convert(obj):
            if isinstance(obj, (np.integer, np.floating)):
                return float(obj)
            elif isinstance(obj, np.ndarray):
                return obj.tolist()
            elif isinstance(obj, pd.DataFrame):
                return obj.to_dict()
            elif isinstance(obj, dict):
                return {k: convert(v) for k, v in obj.items()}
            elif isinstance(obj, list):
                return [convert(v) for v in obj]
            return obj

        json.dump(convert(results), f, indent=2)

    logger.info(f"\nTraining complete. Results saved to {comparison_path}")
    return results


def compare_models(results: Dict[str, Any], metric: str = 'mae') -> pd.DataFrame:
    """Create model comparison table."""
    rows = []
    for name, result in results.items():
        if 'error' not in result:
            row = {'model': name}
            if 'validation_metrics' in result:
                row['val_' + metric] = result['validation_metrics'].get(metric)
            if 'overall' in result:
                row['test_' + metric] = result['overall'].get(metric)
            rows.append(row)
    
    df = pd.DataFrame(rows)
    if not df.empty and f'test_{metric}' in df.columns:
        df = df.sort_values(f'test_{metric}')
    return df