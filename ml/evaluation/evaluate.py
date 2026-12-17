"""
Model evaluation and analysis for PULSO viral prediction.
"""

import json
import logging
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from pathlib import Path
from typing import Dict, List, Any, Optional
from scipy import stats
from sklearn.metrics import (
    mean_absolute_error, mean_squared_error, r2_score,
    precision_recall_curve, roc_curve, auc,
    confusion_matrix, classification_report
)
import joblib

logger = logging.getLogger(__name__)


class ModelEvaluator:
    """Comprehensive model evaluation and visualization."""

    def __init__(self, model_path: str, metadata_path: str, test_data_path: str):
        self.model_path = Path(model_path)
        self.metadata_path = Path(metadata_path)
        self.test_data_path = Path(test_data_path)
        
        self.model = None
        self.metadata = None
        self.test_df = None
        self.scaler = None
        self.feature_names = None

    def load(self):
        """Load model, metadata, and test data."""
        # Load metadata
        with open(self.metadata_path, 'r') as f:
            self.metadata = json.load(f)
        
        self.feature_names = self.metadata.get('feature_names', [])
        
        # Load model
        if self.metadata['model_type'] == 'lgb':
            import lightgbm as lgb
            self.model = lgb.Booster(model_file=str(self.model_path))
        else:
            self.model = joblib.load(self.model_path)
        
        # Load scaler if needed
        if self.metadata['model_type'] in ['ridge', 'logistic']:
            scaler_path = self.model_path.with_suffix('').with_suffix('_scaler.pkl')
            self.scaler = joblib.load(scaler_path)
        
        # Load test data
        self.test_df = pd.read_parquet(self.test_data_path)
        
        logger.info(f"Loaded model: {self.metadata['model_type']}, test samples: {len(self.test_df)}")

    def prepare_features(self, df: pd.DataFrame) -> np.ndarray:
        """Prepare features from dataframe."""
        exclude_cols = ['author_id', 'video_id', 'create_time', 'performance_tier']
        exclude_cols += [c for c in df.columns if df[c].dtype == 'object']
        exclude_cols += [c for c in df.columns if 'creator' in c.lower() and 'count' not in c.lower()]
        
        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
        feature_cols = [c for c in numeric_cols if c not in exclude_cols and c != self.metadata['target_col']]
        
        if self.metadata['target_col'] in feature_cols:
            feature_cols.remove(self.metadata['target_col'])
        
        # Ensure all feature columns exist
        for col in self.feature_names:
            if col not in df.columns:
                df[col] = 0
        
        X = df[self.feature_names].fillna(0).values
        
        if self.metadata['model_type'] in ['ridge', 'logistic'] and self.scaler:
            X = self.scaler.transform(X)
        
        return X

    def predict(self, df: pd.DataFrame = None) -> np.ndarray:
        """Make predictions."""
        if df is None:
            df = self.test_df
        
        X = self.prepare_features(df)
        
        if self.metadata['model_type'] == 'lgb':
            return self.model.predict(X, num_iteration=self.model.best_iteration)
        else:
            return self.model.predict(X)

    def evaluate_regression(self, y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
        """Evaluate regression model."""
        metrics = {
            'mae': mean_absolute_error(y_true, y_pred),
            'rmse': np.sqrt(mean_squared_error(y_true, y_pred)),
            'r2': r2_score(y_true, y_pred),
            'spearman': stats.spearmanr(y_true, y_pred).correlation,
            'pearson': stats.pearsonr(y_true, y_pred)[0],
        }
        
        # Calibration analysis
        deciles = pd.qcut(y_pred, 10, labels=False, duplicates='drop')
        calib_df = pd.DataFrame({'pred': y_pred, 'actual': y_true})
        calib_df['decile'] = deciles
        calibration = calib_df.groupby('decile').mean()
        
        if len(calibration) > 1:
            slope, intercept = np.polyfit(calibration['pred'], calibration['actual'], 1)
            metrics['calibration_slope'] = slope
            metrics['calibration_intercept'] = intercept
            metrics['calibration_r2'] = r2_score(calibration['actual'], calibration['pred'])
        
        # Error distribution
        errors = y_pred - y_true
        metrics['error_mean'] = np.mean(errors)
        metrics['error_std'] = np.std(errors)
        metrics['error_median'] = np.median(errors)
        metrics['error_90th'] = np.percentile(np.abs(errors), 90)
        
        return metrics

    def evaluate_by_subgroups(self) -> Dict[str, Any]:
        """Evaluate model performance across different subgroups."""
        results = {}
        y_pred = self.predict()
        y_true = self.test_df[self.metadata['target_col']].values
        
        # By follower count buckets
        if 'author_follower_count' in self.test_df.columns:
            self.test_df['follower_bucket'] = pd.qcut(
                self.test_df['author_follower_count'], 
                q=5, 
                labels=['very_small', 'small', 'medium', 'large', 'very_large'],
                duplicates='drop'
            )
            
            bucket_results = {}
            for bucket in self.test_df['follower_bucket'].unique():
                mask = self.test_df['follower_bucket'] == bucket
                if mask.sum() >= 10:
                    bucket_results[bucket] = self.evaluate_regression(
                        y_true[mask], y_pred[mask]
                    )
            results['by_follower_bucket'] = bucket_results
        
        # By performance tier
        if 'performance_tier' in self.test_df.columns:
            tier_results = {}
            for tier in self.test_df['performance_tier'].unique():
                mask = self.test_df['performance_tier'] == tier
                if mask.sum() >= 10:
                    tier_results[tier] = self.evaluate_regression(
                        y_true[mask], y_pred[mask]
                    )
            results['by_performance_tier'] = tier_results
        
        # By video duration
        if 'duration' in self.test_df.columns:
            self.test_df['duration_bucket'] = pd.cut(
                self.test_df['duration'],
                bins=[0, 15, 30, 60, 120, 300, np.inf],
                labels=['0-15s', '15-30s', '30-60s', '1-2m', '2-5m', '5m+']
            )
            
            duration_results = {}
            for bucket in self.test_df['duration_bucket'].unique():
                mask = self.test_df['duration_bucket'] == bucket
                if mask.sum() >= 10:
                    duration_results[str(bucket)] = self.evaluate_regression(
                        y_true[mask], y_pred[mask]
                    )
            results['by_duration'] = duration_results
        
        return results

    def analyze_residuals(self) -> Dict[str, Any]:
        """Analyze prediction residuals."""
        y_pred = self.predict()
        y_true = self.test_df[self.metadata['target_col']].values
        residuals = y_pred - y_true
        
        # Basic stats
        residual_stats = {
            'mean': float(np.mean(residuals)),
            'std': float(np.std(residuals)),
            'median': float(np.median(residuals)),
            'skewness': float(stats.skew(residuals)),
            'kurtosis': float(stats.kurtosis(residuals)),
        }
        
        # Normality test
        _, p_value = stats.normaltest(residuals)
        residual_stats['normality_p_value'] = float(p_value)
        residual_stats['is_normal'] = p_value > 0.05
        
        # Heteroscedasticity check (residuals vs predicted)
        correlation = np.corrcoef(np.abs(residuals), y_pred)[0, 1]
        residual_stats['heteroscedasticity_correlation'] = float(correlation)
        
        # Outliers
        z_scores = np.abs((residuals - np.mean(residuals)) / np.std(residuals))
        residual_stats['outlier_fraction'] = float(np.mean(z_scores > 3))
        
        return residual_stats

    def get_feature_importance_analysis(self) -> pd.DataFrame:
        """Get detailed feature importance analysis."""
        if self.metadata['model_type'] in ['lgb', 'cb', 'xgb', 'rf']:
            if self.metadata['model_type'] == 'lgb':
                importance = self.model.feature_importance(importance_type='gain')
            elif self.metadata['model_type'] == 'cb':
                importance = self.model.get_feature_importance()
            elif self.metadata['model_type'] == 'xgb':
                importance = self.model.feature_importances_
            else:
                importance = self.model.feature_importances_
            
            fi_df = pd.DataFrame({
                'feature': self.feature_names,
                'importance': importance
            }).sort_values('importance', ascending=False)
            
            # Add feature categories
            fi_df['category'] = fi_df['feature'].apply(self._categorize_feature)
            
            return fi_df
        
        elif self.metadata['model_type'] == 'ridge':
            importance = np.abs(self.model.coef_)
            fi_df = pd.DataFrame({
                'feature': self.feature_names,
                'importance': importance
            }).sort_values('importance', ascending=False)
            fi_df['category'] = fi_df['feature'].apply(self._categorize_feature)
            return fi_df
        
        return pd.DataFrame()

    def _categorize_feature(self, feature: str) -> str:
        """Categorize feature by name."""
        feature = feature.lower()
        if any(x in feature for x in ['view', 'play', 'engagement', 'like', 'comment', 'share']):
            return 'engagement'
        elif any(x in feature for x in ['follower', 'creator', 'author']):
            return 'creator'
        elif any(x in feature for x in ['rate', 'ratio', 'percentile', 'rank']):
            return 'relative'
        elif any(x in feature for x in ['duration', 'hour', 'day', 'month', 'time', 'age']):
            return 'temporal'
        elif any(x in feature for x in ['median', 'max', 'deviation']):
            return 'relative'
        return 'other'

    def plot_predictions_vs_actual(self, save_path: str = None):
        """Create prediction vs actual scatter plot."""
        y_pred = self.predict()
        y_true = self.test_df[self.metadata['target_col']].values
        
        fig, axes = plt.subplots(1, 2, figsize=(12, 5))
        
        # Scatter plot
        axes[0].scatter(y_true, y_pred, alpha=0.5, s=1)
        axes[0].plot([y_true.min(), y_true.max()], [y_true.min(), y_true.max()], 'r--', lw=2)
        axes[0].set_xlabel('Actual')
        axes[0].set_ylabel('Predicted')
        axes[0].set_title(f'Predictions vs Actual (R²={r2_score(y_true, y_pred):.3f})')
        axes[0].grid(True, alpha=0.3)
        
        # Residual plot
        residuals = y_pred - y_true
        axes[1].scatter(y_pred, residuals, alpha=0.5, s=1)
        axes[1].axhline(y=0, color='r', linestyle='--')
        axes[1].set_xlabel('Predicted')
        axes[1].set_ylabel('Residual')
        axes[1].set_title('Residual Plot')
        axes[1].grid(True, alpha=0.3)
        
        plt.tight_layout()
        if save_path:
            plt.savefig(save_path, dpi=150, bbox_inches='tight')
        plt.close()

    def plot_feature_importance(self, top_n: int = 20, save_path: str = None):
        """Plot feature importance."""
        fi_df = self.get_feature_importance_analysis()
        if fi_df.empty:
            return
        
        top_features = fi_df.head(top_n).sort_values('importance', ascending=True)
        
        plt.figure(figsize=(10, max(6, top_n * 0.3)))
        colors = plt.cm.viridis(np.linspace(0, 1, len(top_features)))
        bars = plt.barh(range(len(top_features)), top_features['importance'], color=colors)
        plt.yticks(range(len(top_features)), top_features['feature'])
        plt.xlabel('Importance')
        plt.title(f'Top {top_n} Feature Importance')
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=150, bbox_inches='tight')
        plt.close()

    def plot_subgroup_performance(self, subgroup_results: Dict, save_path: str = None):
        """Plot performance across subgroups."""
        n_subgroups = len(subgroup_results)
        if n_subgroups == 0:
            return
        
        fig, axes = plt.subplots(1, n_subgroups, figsize=(5 * n_subgroups, 5))
        if n_subgroups == 1:
            axes = [axes]
        
        for ax, (subgroup_name, results) in zip(axes, subgroup_results.items()):
            if not results:
                continue
            
            categories = list(results.keys())
            maes = [results[cat].get('mae', 0) for cat in categories]
            
            ax.bar(range(len(categories)), maes)
            ax.set_xticks(range(len(categories)))
            ax.set_xticklabels(categories, rotation=45, ha='right')
            ax.set_ylabel('MAE')
            ax.set_title(f'Performance by {subgroup_name}')
            ax.grid(True, alpha=0.3, axis='y')
        
        plt.tight_layout()
        if save_path:
            plt.savefig(save_path, dpi=150, bbox_inches='tight')
        plt.close()

    def generate_report(self, output_dir: str) -> Dict[str, Any]:
        """Generate comprehensive evaluation report."""
        output_path = Path(output_dir)
        output_path.mkdir(parents=True, exist_ok=True)
        
        # Load if not already loaded
        if self.model is None:
            self.load()
        
        # Overall metrics
        y_true = self.test_df[self.metadata['target_col']].values
        y_pred = self.predict()
        
        overall_metrics = self.evaluate_regression(y_true, y_pred)
        subgroup_metrics = self.evaluate_by_subgroups()
        residual_analysis = self.analyze_residuals()
        feature_importance = self.get_feature_importance_analysis()
        
        # Generate plots
        self.plot_predictions_vs_actual(str(output_path / 'predictions_vs_actual.png'))
        self.plot_feature_importance(save_path=str(output_path / 'feature_importance.png'))
        self.plot_subgroup_performance(subgroup_metrics, str(output_path / 'subgroup_performance.png'))
        
        # Compile report
        report = {
            'model_info': self.metadata,
            'test_samples': len(self.test_df),
            'overall_metrics': overall_metrics,
            'subgroup_metrics': subgroup_metrics,
            'residual_analysis': residual_analysis,
            'top_features': feature_importance.head(20).to_dict('records') if not feature_importance.empty else [],
        }
        
        # Save report
        with open(output_path / 'evaluation_report.json', 'w') as f:
            json.dump(report, f, indent=2, default=str)
        
        logger.info(f"Evaluation report saved to {output_path}")
        return report


def run_evaluation_pipeline(
    model_path: str,
    metadata_path: str,
    test_data_path: str,
    output_dir: str = "./evaluation_results"
) -> Dict[str, Any]:
    """Run complete evaluation pipeline."""
    evaluator = ModelEvaluator(model_path, metadata_path, test_data_path)
    evaluator.load()
    return evaluator.generate_report(output_dir)