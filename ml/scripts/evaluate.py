#!/usr/bin/env python3
"""
Evaluation script for PULSO trained models.
"""

import os
import sys
import argparse
import logging
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from ml.evaluation.evaluate import run_evaluation_pipeline

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(description='Evaluate PULSO trained model')
    parser.add_argument('--model', required=True, help='Path to model file (.pkl or .txt for LightGBM)')
    parser.add_argument('--metadata', required=True, help='Path to metadata JSON file')
    parser.add_argument('--test-data', required=True, help='Path to test data parquet file')
    parser.add_argument('--output-dir', default='./evaluation_results', help='Output directory')
    
    args = parser.parse_args()

    # Verify files exist
    for path, name in [(args.model, 'Model'), (args.metadata, 'Metadata'), (args.test_data, 'Test data')]:
        if not Path(path).exists():
            logger.error(f"{name} not found: {path}")
            sys.exit(1)

    print(f"\nEvaluating model: {args.model}")
    print(f"Test data: {args.test_data}")
    print(f"Output: {args.output_dir}")

    try:
        report = run_evaluation_pipeline(
            model_path=args.model,
            metadata_path=args.metadata,
            test_data_path=args.test_data,
            output_dir=args.output_dir
        )

        print("\n" + "=" * 60)
        print("EVALUATION SUMMARY")
        print("=" * 60)
        
        metrics = report['overall_metrics']
        print(f"MAE:     {metrics['mae']:.4f}")
        print(f"RMSE:    {metrics['rmse']:.4f}")
        print(f"R²:      {metrics['r2']:.4f}")
        print(f"Spearman:{metrics['spearman']:.4f}")
        print(f"Calibration slope: {metrics.get('calibration_slope', 'N/A'):.4f}")
        
        print(f"\nResiduals: mean={metrics['error_mean']:.4f}, std={metrics['error_std']:.4f}")
        print(f"Outlier fraction: {report['residual_analysis']['outlier_fraction']:.2%}")
        
        print(f"\nTop 5 features:")
        for i, feat in enumerate(report['top_features'][:5], 1):
            print(f"  {i}. {feat['feature']}: {feat['importance']:.4f} ({feat['category']})")

        print(f"\n📊 Detailed results saved to: {args.output_dir}")
        print(f"   - evaluation_report.json")
        print(f"   - predictions_vs_actual.png")
        print(f"   - feature_importance.png")
        print(f"   - subgroup_performance.png")

    except Exception as e:
        logger.error(f"Evaluation failed: {e}")
        sys.exit(1)


if __name__ == '__main__':
    main()