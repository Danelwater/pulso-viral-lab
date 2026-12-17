#!/usr/bin/env python3
"""
Download scripts for PULSO viral prediction datasets.
Run this script to download and prepare datasets for training.

IMPORTANT: Verify licenses before downloading!
- CC BY-NC 4.0: Research only, NOT for commercial use
- MIT: Commercial use allowed
"""

import os
import sys
import argparse
import logging
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from ml.pipeline.data_loader import run_preprocessing_pipeline, KNOWN_DATASETS, DatasetLicense

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(description='Download and preprocess datasets for PULSO')
    parser.add_argument('--dataset', choices=list(KNOWN_DATASETS.keys()), required=True,
                       help='Dataset to download and preprocess')
    parser.add_argument('--data-dir', default='./data', help='Data directory')
    parser.add_argument('--allow-commercial', action='store_true', default=True,
                       help='Allow datasets with commercial licenses')
    parser.add_argument('--list-datasets', action='store_true', help='List available datasets')
    parser.add_argument('--verify-only', action='store_true', help='Only verify license, do not process')
    
    args = parser.parse_args()

    if args.list_datasets:
        print("\nAvailable datasets:")
        print("=" * 80)
        for name, info in KNOWN_DATASETS.items():
            license_status = "✅ COMMERCIAL" if info.license == DatasetLicense.COMMERCIAL else "⚠️ RESEARCH ONLY" if info.license == DatasetLicense.RESEARCH_ONLY else "❓ UNKNOWN"
            print(f"\n{name}:")
            print(f"  Source: {info.source_url}")
            print(f"  License: {license_status} ({info.license_details})")
            print(f"  Size: ~{info.estimated_size_gb} GB")
            print(f"  Videos: {info.num_videos:,}")
            print(f"  Creators: {info.num_creators:,}")
            print(f"  Has video files: {info.has_video_files}")
            print(f"  Fields: {', '.join(info.fields[:5])}{'...' if len(info.fields) > 5 else ''}")
        return

    if args.dataset not in KNOWN_DATASETS:
        logger.error(f"Unknown dataset: {args.dataset}")
        return

    info = KNOWN_DATASETS[args.dataset]
    
    print(f"\nDataset: {args.dataset}")
    print(f"License: {info.license.value} - {info.license_details}")
    print(f"Estimated size: {info.estimated_size_gb} GB")
    print(f"Videos: {info.num_videos:,}")
    print(f"Creators: {info.num_creators:,}")
    
    # License check
    if info.license == DatasetLicense.RESEARCH_ONLY and args.allow_commercial:
        print("\n⚠️  WARNING: This dataset has a RESEARCH ONLY license (CC BY-NC 4.0)")
        print("   It CANNOT be used for commercial purposes.")
        print("   Set --allow-commercial=False if you only need research use.")
        response = input("\nContinue anyway? (y/N): ")
        if response.lower() != 'y':
            print("Aborted.")
            return
    
    if args.verify_only:
        print("\nLicense verification passed.")
        return

    # Check if raw data exists
    raw_path = Path(args.data_dir) / "raw" / f"{args.dataset}.parquet"
    if not raw_path.exists():
        print(f"\n❌ Raw data not found at {raw_path}")
        print(f"Please download the dataset manually from: {info.source_url}")
        print(f"And place it at: {raw_path}")
        print("\nFor HuggingFace datasets:")
        print(f"  from datasets import load_dataset")
        print(f"  ds = load_dataset('{info.source_url}')")
        print(f"  ds.to_parquet('{raw_path}')")
        return

    print(f"\n✅ Raw data found at {raw_path}")
    print("Starting preprocessing pipeline...")

    try:
        metadata = run_preprocessing_pipeline(
            dataset_name=args.dataset,
            data_dir=args.data_dir,
            allow_commercial=args.allow_commercial
        )
        print(f"\n✅ Preprocessing complete!")
        print(f"Features: {metadata['num_features']}")
        print(f"Labels: {metadata['num_labels']}")
        print(f"Samples: {metadata['num_samples']:,}")
        print(f"Data saved to: {Path(args.data_dir) / 'processed' / args.dataset}")
    except Exception as e:
        logger.error(f"Preprocessing failed: {e}")
        sys.exit(1)


if __name__ == '__main__':
    main()