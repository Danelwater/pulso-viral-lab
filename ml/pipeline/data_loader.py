"""
Data loading and preprocessing pipeline for PULSO viral prediction model.
Handles multiple dataset sources with proper licensing compliance.
"""

import os
import json
import pandas as pd
import numpy as np
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any
from dataclasses import dataclass
from enum import Enum
import logging
import hashlib
import requests
from tqdm import tqdm

logger = logging.getLogger(__name__)


class DatasetLicense(Enum):
    COMMERCIAL = "commercial"
    RESEARCH_ONLY = "research_only"
    UNKNOWN = "unknown"


@dataclass
class DatasetInfo:
    name: str
    source_url: str
    license: DatasetLicense
    license_details: str
    estimated_size_gb: float
    num_videos: int
    num_creators: int
    has_video_files: bool
    fields: List[str]
    citation: str


# Known datasets (verify before use!)
KNOWN_DATASETS = {
    "tiktok_209k": DatasetInfo(
        name="TikTok 209K Videos",
        source_url="https://github.com/TikTok-Dataset/TikTok-Data",
        license=DatasetLicense.RESEARCH_ONLY,
        license_details="CC BY-NC 4.0 - Non-commercial use only",
        estimated_size_gb=50,
        num_videos=209000,
        num_creators=1872,
        has_video_files=False,
        fields=["video_id", "author_id", "play_count", "digg_count", "comment_count", 
                "share_count", "create_time", "author_follower_count", "video_duration"],
        citation="TikTok Dataset, CC BY-NC 4.0"
    ),
    "tiktok_50k_mit": DatasetInfo(
        name="TikTok 50K MIT License",
        source_url="https://huggingface.co/datasets/tiktok",
        license=DatasetLicense.COMMERCIAL,
        license_details="MIT License - Commercial use allowed",
        estimated_size_gb=500,
        num_videos=50000,
        num_creators=0,  # No follower data
        has_video_files=True,
        fields=["video_id", "play_count", "digg_count", "comment_count", "share_count"],
        citation="TikTok 50K, MIT License"
    ),
    "youtube_shorts": DatasetInfo(
        name="YouTube Shorts Dataset",
        source_url="https://github.com/youtube/shorts-dataset",
        license=DatasetLicense.RESEARCH_ONLY,
        license_details="Custom research license",
        estimated_size_gb=100,
        num_videos=100000,
        num_creators=5000,
        has_video_files=False,
        fields=["video_id", "channel_id", "view_count", "like_count", "comment_count",
                "published_at", "channel_subscriber_count", "duration"],
        citation="YouTube Shorts Dataset"
    ),
}


class DataLoader:
    """Loads and preprocesses viral video datasets."""

    def __init__(self, data_dir: str = "./data"):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.raw_dir = self.data_dir / "raw"
        self.processed_dir = self.data_dir / "processed"
        self.raw_dir.mkdir(exist_ok=True)
        self.processed_dir.mkdir(exist_ok=True)

    def download_dataset(self, dataset_name: str, force: bool = False) -> Path:
        """Download a dataset if not already present."""
        if dataset_name not in KNOWN_DATASETS:
            raise ValueError(f"Unknown dataset: {dataset_name}")

        info = KNOWN_DATASETS[dataset_name]
        output_path = self.raw_dir / f"{dataset_name}.parquet"

        if output_path.exists() and not force:
            logger.info(f"Dataset {dataset_name} already exists at {output_path}")
            return output_path

        logger.info(f"Downloading {dataset_name} from {info.source_url}")
        logger.warning(f"License: {info.license_details}")
        
        # This is a placeholder - actual download depends on dataset source
        # For HuggingFace datasets:
        # from datasets import load_dataset
        # ds = load_dataset(info.source_url)
        # ds.to_parquet(output_path)
        
        raise NotImplementedError(
            f"Download for {dataset_name} not implemented. "
            f"Please download manually from {info.source_url} "
            f"and place at {output_path}"
        )

    def load_raw(self, dataset_name: str) -> pd.DataFrame:
        """Load raw dataset."""
        path = self.raw_dir / f"{dataset_name}.parquet"
        if not path.exists():
            raise FileNotFoundError(f"Dataset not found: {path}. Run download_dataset first.")
        return pd.read_parquet(path)

    def verify_license(self, dataset_name: str, allow_commercial: bool = True) -> bool:
        """Verify dataset license compatibility."""
        if dataset_name not in KNOWN_DATASETS:
            logger.warning(f"Unknown dataset: {dataset_name}, assuming UNKNOWN license")
            return not allow_commercial

        info = KNOWN_DATASETS[dataset_name]
        if allow_commercial and info.license == DatasetLicense.RESEARCH_ONLY:
            logger.error(f"Dataset {dataset_name} has {info.license.value} license, not compatible with commercial use")
            return False
        return True


class FeatureExtractor:
    """Extracts features from raw video metadata for viral prediction."""

    def __init__(self):
        self.feature_names = []

    def extract_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """Extract all features from raw dataframe."""
        features = pd.DataFrame(index=df.index)

        # 1. Basic engagement features
        features = self._add_engagement_features(features, df)

        # 2. Creator-relative features (KEY for viral definition)
        features = self._add_creator_relative_features(features, df)

        # 3. Temporal features
        features = self._add_temporal_features(features, df)

        # 4. Video characteristics
        features = self._add_video_features(features, df)

        # 5. Interaction ratios
        features = self._add_interaction_ratios(features, df)

        self.feature_names = features.columns.tolist()
        return features

    def _add_engagement_features(self, features: pd.DataFrame, df: pd.DataFrame) -> pd.DataFrame:
        """Basic engagement metrics."""
        # Handle missing columns gracefully
        for col in ['play_count', 'digg_count', 'comment_count', 'share_count']:
            if col not in df.columns:
                df[col] = 0

        features['views'] = df['play_count'].astype(float)
        features['likes'] = df['digg_count'].astype(float)
        features['comments'] = df['comment_count'].astype(float)
        features['shares'] = df['share_count'].astype(float)

        # Total engagement
        features['total_engagement'] = features['likes'] + features['comments'] + features['shares']

        # Engagement rates
        features['like_rate'] = np.where(features['views'] > 0, features['likes'] / features['views'], 0)
        features['comment_rate'] = np.where(features['views'] > 0, features['comments'] / features['views'], 0)
        features['share_rate'] = np.where(features['views'] > 0, features['shares'] / features['views'], 0)
        features['engagement_rate'] = np.where(features['views'] > 0, features['total_engagement'] / features['views'], 0)

        return features

    def _add_creator_relative_features(self, features: pd.DataFrame, df: pd.DataFrame) -> pd.DataFrame:
        """Creator-relative features - CRITICAL for viral definition."""
        if 'author_follower_count' not in df.columns:
            logger.warning("No follower count available, skipping creator-relative features")
            features['views_per_follower'] = 0
            features['engagement_per_follower'] = 0
            return features

        followers = df['author_follower_count'].astype(float)
        followers = followers.replace(0, np.nan)  # Avoid division by zero

        # Views per follower (key viral metric)
        features['views_per_follower'] = features['views'] / followers

        # Engagement per follower
        features['engagement_per_follower'] = features['total_engagement'] / followers

        # Percentile within creator (requires creator grouping)
        if 'author_id' in df.columns:
            creator_groups = df.groupby('author_id')
            
            # Creator's median views
            creator_median_views = creator_groups['play_count'].transform('median')
            features['views_vs_creator_median'] = features['views'] / (creator_median_views + 1)
            
            # Creator's max views
            creator_max_views = creator_groups['play_count'].transform('max')
            features['views_vs_creator_max'] = features['views'] / (creator_max_views + 1)
            
            # Number of videos by creator
            features['creator_video_count'] = creator_groups['play_count'].transform('count')
            
            # Rank within creator (1 = best performing)
            features['creator_rank'] = creator_groups['play_count'].rank(ascending=False, method='min')
            
            # Percentile within creator
            features['creator_percentile'] = creator_groups['play_count'].rank(pct=True, method='min')

        return features

    def _add_temporal_features(self, features: pd.DataFrame, df: pd.DataFrame) -> pd.DataFrame:
        """Temporal features."""
        if 'create_time' in df.columns:
            dt = pd.to_datetime(df['create_time'], unit='s', errors='coerce')
            features['hour'] = dt.dt.hour.fillna(12).astype(int)
            features['day_of_week'] = dt.dt.dayofweek.fillna(0).astype(int)
            features['month'] = dt.dt.month.fillna(1).astype(int)
            features['is_weekend'] = (features['day_of_week'] >= 5).astype(int)
            
            # Video age in days (if we have a reference date)
            # features['video_age_days'] = (reference_date - dt).dt.days

        return features

    def _add_video_features(self, features: pd.DataFrame, df: pd.DataFrame) -> pd.DataFrame:
        """Video characteristic features."""
        if 'video_duration' in df.columns:
            features['duration'] = df['video_duration'].astype(float)
            features['is_short'] = (features['duration'] <= 60).astype(int)  # Shorts threshold
            features['duration_bucket'] = pd.cut(
                features['duration'], 
                bins=[0, 15, 30, 60, 120, 300, np.inf],
                labels=['0-15s', '15-30s', '30-60s', '1-2m', '2-5m', '5m+']
            ).cat.codes

        return features

    def _add_interaction_ratios(self, features: pd.DataFrame, df: pd.DataFrame) -> pd.DataFrame:
        """Interaction ratios between engagement types."""
        # Comment to like ratio
        features['comment_like_ratio'] = np.where(
            features['likes'] > 0, features['comments'] / features['likes'], 0
        )
        
        # Share to like ratio (virality indicator)
        features['share_like_ratio'] = np.where(
            features['likes'] > 0, features['shares'] / features['likes'], 0
        )
        
        # Comment to view vs like to view
        features['comment_vs_like_rate'] = np.where(
            features['like_rate'] > 0, features['comment_rate'] / features['like_rate'], 0
        )

        return features


class LabelGenerator:
    """Generates target labels for viral prediction."""

    def __init__(self):
        self.label_names = []

    def generate_labels(self, df: pd.DataFrame, features: pd.DataFrame) -> pd.DataFrame:
        """Generate multiple label types for different modeling approaches."""
        labels = pd.DataFrame(index=df.index)

        # 1. Continuous: Relative performance (views per follower)
        if 'views_per_follower' in features.columns:
            labels['relative_performance'] = features['views_per_follower']

        # 2. Continuous: Percentile within creator
        if 'creator_percentile' in features.columns:
            labels['creator_percentile'] = features['creator_percentile']

        # 3. Continuous: Deviation from creator median (log scale)
        if 'views_vs_creator_median' in features.columns:
            labels['median_deviation_log'] = np.log1p(features['views_vs_creator_median'])

        # 4. Binary: Top 10% within creator
        if 'creator_percentile' in features.columns:
            labels['is_top_10pct_creator'] = (features['creator_percentile'] >= 0.9).astype(int)

        # 5. Binary: Top 1% overall (absolute viral)
        views_p99 = features['views'].quantile(0.99) if 'views' in features.columns else np.inf
        labels['is_viral_absolute'] = (features['views'] >= views_p99).astype(int)

        # 6. Binary: High relative performance (top 20% views/follower)
        if 'views_per_follower' in features.columns:
            rel_p80 = features['views_per_follower'].quantile(0.80)
            labels['is_high_relative'] = (features['views_per_follower'] >= rel_p80).astype(int)

        # 7. Categorical: Performance tier
        if 'views_per_follower' in features.columns:
            bins = [-np.inf, 0.01, 0.1, 1.0, 10.0, np.inf]
            tier_labels = ['very_low', 'low', 'medium', 'high', 'exceptional']
            labels['performance_tier'] = pd.cut(
                features['views_per_follower'], bins=bins, labels=tier_labels
            )

        # 8. Viral score (0-100) combining multiple signals
        labels['viral_score'] = self._compute_viral_score(features)

        self.label_names = labels.columns.tolist()
        return labels

    def _compute_viral_score(self, features: pd.DataFrame) -> pd.Series:
        """Compute composite viral score (0-100)."""
        score = pd.Series(50, index=features.index)  # Base score

        # Relative performance component (0-30 points)
        if 'views_per_follower' in features.columns:
            rel_score = np.clip(np.log10(features['views_per_follower'] + 0.001) * 10 + 50, 0, 100)
            score += (rel_score - 50) * 0.3

        # Creator percentile component (0-25 points)
        if 'creator_percentile' in features.columns:
            pct_score = features['creator_percentile'] * 100
            score += (pct_score - 50) * 0.25

        # Engagement quality (0-20 points)
        if 'engagement_rate' in features.columns:
            eng_score = np.clip(features['engagement_rate'] * 1000, 0, 100)
            score += (eng_score - 50) * 0.2

        # Share rate bonus (0-15 points)
        if 'share_rate' in features.columns:
            share_score = np.clip(features['share_rate'] * 10000, 0, 100)
            score += (share_score - 50) * 0.15

        # Comment rate bonus (0-10 points)
        if 'comment_rate' in features.columns:
            comment_score = np.clip(features['comment_rate'] * 1000, 0, 100)
            score += (comment_score - 50) * 0.1

        return np.clip(score, 0, 100)


class DataSplitter:
    """Splits data by creator to prevent leakage."""

    def __init__(self, test_size: float = 0.2, val_size: float = 0.1, random_state: int = 42):
        self.test_size = test_size
        self.val_size = val_size
        self.random_state = random_state

    def split_by_creator(self, df: pd.DataFrame, creator_col: str = 'author_id') -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
        """Split data ensuring same creator doesn't appear in multiple splits."""
        if creator_col not in df.columns:
            logger.warning(f"Creator column {creator_col} not found, using random split")
            return self._random_split(df)

        unique_creators = df[creator_col].unique()
        np.random.seed(self.random_state)
        np.random.shuffle(unique_creators)

        n_creators = len(unique_creators)
        n_test = int(n_creators * self.test_size)
        n_val = int(n_creators * self.val_size)

        test_creators = set(unique_creators[:n_test])
        val_creators = set(unique_creators[n_test:n_test + n_val])
        train_creators = set(unique_creators[n_test + n_val:])

        train_df = df[df[creator_col].isin(train_creators)].copy()
        val_df = df[df[creator_col].isin(val_creators)].copy()
        test_df = df[df[creator_col].isin(test_creators)].copy()

        logger.info(f"Split: train={len(train_df)} ({len(train_creators)} creators), "
                   f"val={len(val_df)} ({len(val_creators)} creators), "
                   f"test={len(test_df)} ({len(test_creators)} creators)")

        return train_df, val_df, test_df

    def _random_split(self, df: pd.DataFrame) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
        """Fallback random split."""
        np.random.seed(self.random_state)
        indices = np.random.permutation(len(df))
        
        n_test = int(len(df) * self.test_size)
        n_val = int(len(df) * self.val_size)
        
        test_idx = indices[:n_test]
        val_idx = indices[n_test:n_test + n_val]
        train_idx = indices[n_test + n_val:]

        return df.iloc[train_idx].copy(), df.iloc[val_idx].copy(), df.iloc[test_idx].copy()

    def save_splits(self, train_df: pd.DataFrame, val_df: pd.DataFrame, test_df: pd.DataFrame, 
                   output_dir: Path, creator_col: str = 'author_id'):
        """Save splits with creator IDs for reproducibility."""
        output_dir.mkdir(parents=True, exist_ok=True)
        
        # Save data
        train_df.to_parquet(output_dir / "train.parquet")
        val_df.to_parquet(output_dir / "val.parquet")
        test_df.to_parquet(output_dir / "test.parquet")
        
        # Save creator IDs for each split
        splits_info = {
            "train_creators": train_df[creator_col].unique().tolist() if creator_col in train_df.columns else [],
            "val_creators": val_df[creator_col].unique().tolist() if creator_col in val_df.columns else [],
            "test_creators": test_df[creator_col].unique().tolist() if creator_col in test_df.columns else [],
            "split_params": {
                "test_size": self.test_size,
                "val_size": self.val_size,
                "random_state": self.random_state,
            }
        }
        
        with open(output_dir / "splits_info.json", "w") as f:
            json.dump(splits_info, f, indent=2, default=str)


def run_preprocessing_pipeline(
    dataset_name: str,
    data_dir: str = "./data",
    allow_commercial: bool = True
) -> Dict[str, Any]:
    """Run complete preprocessing pipeline."""
    
    # Initialize components
    loader = DataLoader(data_dir)
    extractor = FeatureExtractor()
    label_gen = LabelGenerator()
    splitter = DataSplitter()

    # Verify license
    if not loader.verify_license(dataset_name, allow_commercial):
        raise ValueError(f"Dataset {dataset_name} license not compatible with commercial use")

    # Load raw data
    logger.info(f"Loading raw data for {dataset_name}")
    raw_df = loader.load_raw(dataset_name)
    logger.info(f"Loaded {len(raw_df)} videos from {raw_df['author_id'].nunique() if 'author_id' in raw_df.columns else 'unknown'} creators")

    # Extract features
    logger.info("Extracting features")
    features = extractor.extract_features(raw_df)

    # Generate labels
    logger.info("Generating labels")
    labels = label_gen.generate_labels(raw_df, features)

    # Combine
    full_df = pd.concat([raw_df, features, labels], axis=1)

    # Split by creator
    logger.info("Splitting data by creator")
    train_df, val_df, test_df = splitter.split_by_creator(full_df)

    # Save processed data
    processed_dir = Path(data_dir) / "processed" / dataset_name
    splitter.save_splits(train_df, val_df, test_df, processed_dir)

    # Save feature/label names
    metadata = {
        "feature_names": extractor.feature_names,
        "label_names": label_gen.label_names,
        "dataset_name": dataset_name,
        "num_samples": len(full_df),
        "num_features": len(extractor.feature_names),
        "num_labels": len(label_gen.label_names),
    }
    
    with open(processed_dir / "metadata.json", "w") as f:
        json.dump(metadata, f, indent=2, default=str)

    logger.info(f"Preprocessing complete. Data saved to {processed_dir}")
    return metadata