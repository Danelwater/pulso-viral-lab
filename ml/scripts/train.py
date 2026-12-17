#!/usr/bin/env python3
"""
Training script for PULSO viral prediction models.
"""

import os
import sys
import argparse
import logging
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from ml.training.train_model import run_training_pipeline, compare_models, DEFAULT_CONFIGS

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(description='Train PULSO viral prediction models')
    parser.add_argument('--dataset', required=True, help='Dataset name (must be preprocessed)')
    parser.add_argument('--data-dir', default='./data', help='Data directory')
    parser.add_argument('--output-dir', default='./models', help='Output directory for models')
    parser.add_argument('--models', nargs='+', choices=list(DEFAULT_CONFIGS.keys()),
                       default=['lgb_regression', 'cb_regression', 'xgb_regression', 'rf_regression', 'ridge_regression'],
                       help='Models to train')
    parser.add_argument('--compare-metric', default='mae', choices=['mae', 'rmse', 'r2', 'spearman'],
                       help='Metric for model comparison')
    
    args = parser.parse_args()

    print(f"\nTraining on dataset: {args.dataset}")
    print(f"Models: {', '.join(args.models)}")
    print(f"Data dir: {args.data_dir}")
    print(f"Output dir: {args.output_dir}")

    # Check if processed data exists
    processed_dir = Path(args.data_dir) / "processed" / args.dataset
    if not processed_dir.exists():
        logger.error(f"Processed data not found at {processed_dir}")
        logger.error("Run download_data.py first to preprocess the dataset")
        sys.exit(1)

    try:
        results = run_training_pipeline(
            dataset_name=args.dataset,
            data_dir=args.data_dir,
            model_configs=args.models,
            output_dir=args.output_dir
        )

        # Print comparison
        print("\n" + "=" * 60)
        print("MODEL COMPARISON")
        print("=" * 60)
        comparison_df = compare_models(results, args.compare_metric)
        if not comparison_df.empty:
            print(comparison_df.to_string(index=False))
            
            # Highlight best model
            best_model = comparison_df.iloc[0]['model']
            best_score = comparison_df.iloc[0][f'test_{args.compare_metric}']
            print(f"\n🏆 Best model: {best_model} (test {args.compare_metric}: {best_score:.4f})")
        else:
            print("No models completed successfully.")

        print(f"\nResults saved to: {Path(args.output_dir) / 'model_comparison.json'}")

    except Exception as e:
        logger.error(f"Training failed: {e}")
        sys.exit(1)


if __name__ == '__main__':
    main()