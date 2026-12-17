"""
Model loader for PULSO ML models.
Loads trained models and provides unified prediction interface.
"""

import os
import json
import logging
import pickle
from pathlib import Path
from typing import Dict, List, Optional, Any, Union
import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)


class ModelLoader:
    """Loads and manages ML models for viral prediction."""

    def __init__(self, model_dir: str = "./models"):
        self.model_dir = Path(model_dir)
        self.models: Dict[str, Any] = {}
        self.metadata: Dict[str, Any] = {}
        self.scalers: Dict[str, Any] = {}
        self.feature_names: Dict[str, List[str]] = {}
        self.loaded = False

    def load_model(self, model_name: str) -> bool:
        """Load a specific model by name."""
        try:
            # Find model files
            model_files = list(self.model_dir.glob(f"{model_name}.*"))
            if not model_files:
                logger.warning(f"No model files found for {model_name}")
                return False

            # Load metadata
            metadata_path = self.model_dir / f"{model_name}_metadata.json"
            if metadata_path.exists():
                with open(metadata_path, 'r') as f:
                    self.metadata[model_name] = json.load(f)
            else:
                logger.warning(f"No metadata found for {model_name}")
                return False

            meta = self.metadata[model_name]
            model_type = meta.get('model_type', 'unknown')
            self.feature_names[model_name] = meta.get('feature_names', [])

            # Load model based on type
            if model_type == 'lgb':
                import lightgbm as lgb
                model_file = self.model_dir / f"{model_name}.txt"
                if model_file.exists():
                    self.models[model_name] = lgb.Booster(model_file=str(model_file))
                else:
                    logger.error(f"LightGBM model file not found: {model_file}")
                    return False
            else:
                # Joblib models
                model_file = self.model_dir / f"{model_name}.pkl"
                if model_file.exists():
                    import joblib
                    self.models[model_name] = joblib.load(model_file)
                else:
                    logger.error(f"Model file not found: {model_file}")
                    return False

            # Load scaler if needed
            if model_type in ['ridge', 'logistic']:
                scaler_file = self.model_dir / f"{model_name}_scaler.pkl"
                if scaler_file.exists():
                    import joblib
                    self.scalers[model_name] = joblib.load(scaler_file)

            logger.info(f"Loaded model: {model_name} ({model_type})")
            return True

        except Exception as e:
            logger.error(f"Failed to load model {model_name}: {e}")
            return False

    def load_all_models(self) -> int:
        """Load all available models in the model directory."""
        metadata_files = list(self.model_dir.glob("*_metadata.json"))
        loaded_count = 0
        
        for metadata_file in metadata_files:
            model_name = metadata_file.stem.replace('_metadata', '')
            if self.load_model(model_name):
                loaded_count += 1

        self.loaded = loaded_count > 0
        logger.info(f"Loaded {loaded_count} models")
        return loaded_count

    def predict(self, model_name: str, features: Dict[str, float]) -> Optional[float]:
        """Make prediction with a specific model."""
        if model_name not in self.models:
            logger.error(f"Model {model_name} not loaded")
            return None

        try:
            model = self.models[model_name]
            meta = self.metadata[model_name]
            model_type = meta.get('model_type', 'unknown')
            feature_names = self.feature_names.get(model_name, [])

            # Prepare feature vector
            X = np.array([[features.get(fname, 0.0) for fname in feature_names]])

            # Apply scaler if needed
            if model_name in self.scalers:
                X = self.scalers[model_name].transform(X)

            # Predict
            if model_type == 'lgb':
                pred = model.predict(X, num_iteration=model.best_iteration)
            else:
                pred = model.predict(X)

            return float(pred[0]) if len(pred) > 0 else None

        except Exception as e:
            logger.error(f"Prediction failed for {model_name}: {e}")
            return None

    def predict_batch(self, model_name: str, features_list: List[Dict[str, float]]) -> List[Optional[float]]:
        """Make batch predictions."""
        if model_name not in self.models:
            return [None] * len(features_list)

        try:
            model = self.models[model_name]
            meta = self.metadata[model_name]
            model_type = meta.get('model_type', 'unknown')
            feature_names = self.feature_names.get(model_name, [])

            # Prepare feature matrix
            X = np.array([[f.get(fname, 0.0) for fname in feature_names] for f in features_list])

            # Apply scaler if needed
            if model_name in self.scalers:
                X = self.scalers[model_name].transform(X)

            # Predict
            if model_type == 'lgb':
                preds = model.predict(X, num_iteration=model.best_iteration)
            else:
                preds = model.predict(X)

            return [float(p) for p in preds]

        except Exception as e:
            logger.error(f"Batch prediction failed for {model_name}: {e}")
            return [None] * len(features_list)

    def get_model_info(self, model_name: str) -> Optional[Dict]:
        """Get model metadata."""
        return self.metadata.get(model_name)

    def list_models(self) -> List[str]:
        """List loaded model names."""
        return list(self.models.keys())

    def get_best_model(self, metric: str = 'mae') -> Optional[str]:
        """Get the best model based on a metric (from comparison file)."""
        comparison_path = self.model_dir / "model_comparison.json"
        if not comparison_path.exists():
            return None

        try:
            with open(comparison_path, 'r') as f:
                comparison = json.load(f)

            best_model = None
            best_score = float('inf') if metric in ['mae', 'rmse'] else -float('inf')

            for name, result in comparison.items():
                if 'error' in result:
                    continue
                
                score = None
                if 'validation_metrics' in result:
                    score = result['validation_metrics'].get(metric)
                elif 'overall' in result:
                    score = result['overall'].get(metric)

                if score is not None:
                    if metric in ['mae', 'rmse']:
                        if score < best_score:
                            best_score = score
                            best_model = name
                    else:  # r2, spearman, etc.
                        if score > best_score:
                            best_score = score
                            best_model = name

            return best_model
        except Exception as e:
            logger.error(f"Failed to get best model: {e}")
            return None


# Global model loader instance
_model_loader: Optional[ModelLoader] = None


def get_model_loader(model_dir: str = "./models") -> ModelLoader:
    """Get or create global model loader."""
    global _model_loader
    if _model_loader is None:
        _model_loader = ModelLoader(model_dir)
        _model_loader.load_all_models()
    return _model_loader


def predict_viral_score(features: Dict[str, float], model_name: str = None) -> Optional[float]:
    """Convenience function for viral score prediction."""
    loader = get_model_loader()
    
    if model_name is None:
        model_name = loader.get_best_model('mae')
        if model_name is None and loader.list_models():
            model_name = loader.list_models()[0]
    
    if model_name is None:
        logger.error("No models available")
        return None

    return loader.predict(model_name, features)