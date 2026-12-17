"""
Tests for ML predictor.
"""

import pytest
from unittest.mock import MagicMock, patch
import numpy as np

from app.ml.predictor import ViralPredictor, create_viral_predictor
from app.ml.model_loader import ModelLoader
from app.schemas.analysis import AnalysisResult, VisualAnalysis, AudioAnalysis, HookAnalysis, RetentionAnalysis, EngagementAnalysis


@pytest.fixture
def mock_model_loader():
    loader = MagicMock(spec=ModelLoader)
    loader.list_models.return_value = ["lgb_regression_viral_score"]
    loader.get_best_model.return_value = "lgb_regression_viral_score"
    loader.predict.return_value = 75.5
    return loader


@pytest.fixture
def sample_analysis():
    """Create a sample analysis result for testing."""
    return AnalysisResult(
        overall_score=75.0,
        hook_score=80.0,
        retention_score=70.0,
        narrative_score=65.0,
        clarity_score=75.0,
        originality_score=60.0,
        emotional_score=55.0,
        shareability_score=70.0,
        audience_fit_score=50.0,
        confidence=85.0,
        viral_potential_category="high",
        visual_analysis=VisualAnalysis(
            scene_changes=5,
            movement_score=60,
            visual_rhythm_score=55,
            image_quality_score=70,
            composition_score=65,
            person_detected=True,
            text_overlay_detected=True,
            attention_elements=["high_contrast"],
            first_seconds_changes=2,
            dominant_colors=["#ff0000", "#00ff00"],
            brightness_variation=15,
        ),
        audio_analysis=AudioAnalysis(
            has_voice=True,
            has_music=False,
            silence_ratio=0.1,
            volume_changes=3,
            rhythm_score=65,
            audio_quality_score=75,
            sync_score=80,
            tempo=120,
        ),
        transcription="This is a test video with a great hook and clear value proposition!",
        hook_analysis=HookAnalysis(
            hook_type="promise",
            hook_strength=80,
            first_frame_impact=70,
            first_words="This is a test",
            first_sentence="This is a test video with a great hook!",
            curiosity_score=20,
            surprise_score=10,
            promise_score=60,
            delivers_on_promise=True,
            visual_hook_score=75,
            audio_hook_score=50,
        ),
        retention_analysis=RetentionAnalysis(
            intro_speed_score=85,
            dead_zones=[],
            repetition_score=20,
            rhythm_changes=4,
            narrative_progression_score=75,
            anticipation_score=60,
            payoff_score=70,
            dropout_risk_segments=[],
            estimated_retention_curve=[100, 95, 90, 85, 80, 75, 70, 65, 60, 55],
        ),
        engagement_analysis=EngagementAnalysis(
            comment_potential=50,
            share_potential=60,
            save_potential=70,
            reaction_potential=40,
            debate_potential=30,
            identification_potential=55,
            explicit_cta=False,
            genuine_conversation_triggers=[],
        ),
        recommendations=[],
        comparison_patterns=[],
        model_version="test",
        processing_time=1.0,
    )


def test_extract_ml_features(mock_model_loader, sample_analysis):
    """Test feature extraction from analysis."""
    predictor = ViralPredictor(mock_model_loader)
    features = predictor.extract_ml_features(sample_analysis)
    
    # Check all expected features are present
    expected_features = [
        'scene_changes', 'movement_score', 'visual_rhythm_score',
        'image_quality_score', 'composition_score', 'person_detected',
        'text_overlay_detected', 'first_seconds_changes', 'brightness_variation',
        'has_voice', 'has_music', 'silence_ratio', 'volume_changes',
        'rhythm_score', 'audio_quality_score', 'sync_score', 'tempo',
        'hook_strength', 'first_frame_impact', 'curiosity_score',
        'surprise_score', 'promise_score', 'delivers_on_promise',
        'visual_hook_score', 'audio_hook_score',
        'intro_speed_score', 'repetition_score', 'rhythm_changes',
        'narrative_progression_score', 'anticipation_score', 'payoff_score',
        'dead_zones_count',
        'comment_potential', 'share_potential', 'save_potential',
        'reaction_potential', 'debate_potential', 'identification_potential',
        'explicit_cta',
        'overall_score', 'hook_score', 'retention_score', 'narrative_score',
        'clarity_score', 'originality_score', 'emotional_score',
        'shareability_score', 'audience_fit_score',
    ]
    
    for feature in expected_features:
        assert feature in features, f"Missing feature: {feature}"
    
    # Check values are correct types
    for key, value in features.items():
        assert isinstance(value, (int, float)), f"Feature {key} has wrong type: {type(value)}"


def test_predict_viral_score(mock_model_loader, sample_analysis):
    """Test viral score prediction."""
    predictor = ViralPredictor(mock_model_loader)
    score = predictor.predict_viral_score(sample_analysis)
    
    assert score is not None
    assert isinstance(score, float)
    assert 0 <= score <= 100
    assert score == 75.5  # Mocked return value
    
    # Verify model loader was called
    mock_model_loader.predict.assert_called_once()


def test_predict_with_confidence(mock_model_loader, sample_analysis):
    """Test prediction with confidence interval."""
    # Setup multiple model predictions
    mock_model_loader.list_models.return_value = ["model1", "model2", "model3"]
    mock_model_loader.predict.side_effect = [75.0, 76.0, 74.0]
    
    predictor = ViralPredictor(mock_model_loader)
    result = predictor.predict_with_confidence(sample_analysis)
    
    assert "score" in result
    assert "confidence" in result
    assert "model_used" in result
    assert "individual_predictions" in result
    assert "ensemble_method" in result
    
    # Score should be median of [74, 75, 76] = 75
    assert result["score"] == 75.0
    assert result["ensemble_method"] == "median"
    assert 0 <= result["confidence"] <= 100


def test_predict_with_confidence_single_model(mock_model_loader, sample_analysis):
    """Test prediction with only one model available."""
    mock_model_loader.list_models.return_value = ["single_model"]
    mock_model_loader.predict.return_value = 75.5
    
    predictor = ViralPredictor(mock_model_loader)
    result = predictor.predict_with_confidence(sample_analysis)
    
    assert result["score"] == 75.5
    assert result["confidence"] == 70  # Default single model confidence


def test_create_viral_predictor():
    """Test factory function."""
    with patch('app.ml.predictor.get_model_loader') as mock_get_loader:
        mock_loader = MagicMock()
        mock_get_loader.return_value = mock_loader
        
        predictor = create_viral_predictor("./models")
        
        assert isinstance(predictor, ViralPredictor)
        mock_get_loader.assert_called_once_with("./models")