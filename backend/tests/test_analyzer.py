"""
Tests for video analyzer.
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
import numpy as np

from app.services.analyzer import VideoAnalyzer
from app.services.video_processor import VideoProcessor
from app.schemas.analysis import AnalysisResult


@pytest.fixture
def mock_processor():
    processor = MagicMock(spec=VideoProcessor)
    processor.get_video_info = AsyncMock(return_value={
        "duration": 30.0,
        "width": 1920,
        "height": 1080,
        "fps": 30.0,
        "has_audio": True,
    })
    processor.extract_frames = AsyncMock(return_value=[
        np.random.randint(0, 255, (1080, 1920, 3), dtype=np.uint8) for _ in range(10)
    ])
    processor.extract_audio = AsyncMock(return_value="/tmp/audio.wav")
    processor.analyze_audio = AsyncMock(return_value={
        "has_voice": True,
        "has_music": False,
        "silence_ratio": 0.1,
        "volume_changes": 3,
        "tempo": 120,
        "avg_volume": 0.5,
    })
    processor.transcribe_audio = AsyncMock(return_value="This is a test video with a great hook!")
    processor.analyze_visual = AsyncMock(return_value={
        "scene_changes": 5,
        "movement_score": 60,
        "visual_rhythm_score": 55,
        "image_quality_score": 70,
        "composition_score": 65,
        "person_detected": True,
        "text_overlay_detected": True,
        "attention_elements": ["high_contrast"],
        "first_seconds_changes": 2,
        "dominant_colors": ["#ff0000", "#00ff00"],
        "brightness_variation": 15,
    })
    processor.cleanup = MagicMock()
    return processor


@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.get = AsyncMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    return db


@pytest.mark.asyncio
async def test_analyze_video_success(mock_processor, mock_db):
    """Test successful video analysis."""
    from app.models.video import Video, VideoAnalysis, AnalysisStatus
    import uuid
    
    # Setup mocks
    video_id = uuid.uuid4()
    analysis_id = uuid.uuid4()
    
    video = Video(
        id=video_id,
        owner_id=uuid.uuid4(),
        filename="test.mp4",
        original_filename="test.mp4",
        file_path="/fake/test.mp4",
        file_size=1024,
        mime_type="video/mp4",
        creator_followers=1000,
    )
    
    analysis = VideoAnalysis(
        id=analysis_id,
        video_id=video_id,
        user_id=video.owner_id,
        status=AnalysisStatus.PENDING,
    )
    
    mock_db.get.side_effect = lambda model, id: video if model == Video else analysis
    
    # Create analyzer
    analyzer = VideoAnalyzer(mock_processor, mock_db)
    
    # Run analysis
    result = await analyzer.analyze(analysis_id)
    
    # Verify result
    assert isinstance(result, AnalysisResult)
    assert 0 <= result.overall_score <= 100
    assert result.model_version == "0.1.0-rule-based"
    assert result.processing_time > 0
    
    # Verify database was updated
    assert analysis.status == AnalysisStatus.COMPLETED
    assert analysis.overall_score is not None
    mock_db.commit.assert_called()


@pytest.mark.asyncio
async def test_analyze_video_not_found(mock_processor, mock_db):
    """Test analysis with non-existent video."""
    from app.models.video import VideoAnalysis
    import uuid
    
    analysis_id = uuid.uuid4()
    mock_db.get.return_value = None
    
    analyzer = VideoAnalyzer(mock_processor, mock_db)
    
    with pytest.raises(ValueError, match="Analysis .* not found"):
        await analyzer.analyze(analysis_id)


@pytest.mark.asyncio
async def test_calculate_scores():
    """Test score calculation logic."""
    from app.services.analyzer import VideoAnalyzer
    
    analyzer = VideoAnalyzer(None, None)
    
    # Mock analysis objects
    from app.schemas.analysis import HookAnalysis, RetentionAnalysis, EngagementAnalysis
    
    hook = HookAnalysis(
        hook_strength=80,
        first_frame_impact=70,
        curiosity_score=60,
        surprise_score=20,
        promise_score=10,
        delivers_on_promise=True,
        visual_hook_score=75,
        audio_hook_score=50,
    )
    
    retention = RetentionAnalysis(
        intro_speed_score=85,
        dead_zones=[],
        repetition_score=20,
        rhythm_changes=4,
        narrative_progression_score=75,
        anticipation_score=60,
        payoff_score=70,
        dropout_risk_segments=[],
        estimated_retention_curve=[100, 95, 90, 85, 80, 75, 70, 65, 60, 55],
    )
    
    engagement = EngagementAnalysis(
        comment_potential=50,
        share_potential=60,
        save_potential=70,
        reaction_potential=40,
        debate_potential=30,
        identification_potential=55,
        explicit_cta=False,
        genuine_conversation_triggers=[],
    )
    
    visual = {"image_quality_score": 70}
    audio = {"avg_volume": 0.5}
    
    scores = analyzer._calculate_scores(hook, retention, engagement, visual, audio)
    
    assert "hook" in scores
    assert "retention" in scores
    assert "narrative" in scores
    assert "clarity" in scores
    assert "originality" in scores
    assert "emotional" in scores
    assert "shareability" in scores
    assert "audience_fit" in scores
    
    # Check all scores are in valid range
    for score in scores.values():
        assert 0 <= score <= 100


@pytest.mark.asyncio
async def test_generate_recommendations():
    """Test recommendation generation."""
    from app.services.analyzer import VideoAnalyzer
    from app.schemas.analysis import HookAnalysis, RetentionAnalysis, EngagementAnalysis
    
    analyzer = VideoAnalyzer(None, None)
    
    # Create analysis with issues
    hook = HookAnalysis(
        hook_strength=20,
        first_frame_impact=10,
        curiosity_score=5,
        surprise_score=5,
        promise_score=5,
        delivers_on_promise=False,
        visual_hook_score=15,
        audio_hook_score=10,
    )
    
    retention = RetentionAnalysis(
        intro_speed_score=15,
        dead_zones=[{"start": 3, "end": 8, "reason": "No scene changes"}],
        repetition_score=70,
        rhythm_changes=1,
        narrative_progression_score=30,
        anticipation_score=10,
        payoff_score=10,
        dropout_risk_segments=[],
        estimated_retention_curve=[100, 80, 60, 40, 30, 25, 20, 15, 10, 5],
    )
    
    engagement = EngagementAnalysis(
        comment_potential=10,
        share_potential=10,
        save_potential=10,
        reaction_potential=10,
        debate_potential=5,
        identification_potential=10,
        explicit_cta=False,
        genuine_conversation_triggers=[],
    )
    
    visual = {"image_quality_score": 30}
    audio = {"has_voice": True, "audio_quality_score": 20}
    
    scores = analyzer._calculate_scores(hook, retention, engagement, visual, audio)
    
    recommendations = analyzer._generate_recommendations(
        hook, retention, engagement, scores, visual, audio
    )
    
    # Should generate multiple high-priority recommendations
    assert len(recommendations) > 0
    
    # Check high priority recommendations exist
    high_priority = [r for r in recommendations if r.priority == "high"]
    assert len(high_priority) >= 2  # hook_weak, slow_intro, dead_zones
    
    # Verify recommendation structure
    for rec in recommendations:
        assert rec.id
        assert rec.category in ["hook", "retention", "engagement", "technical", "content"]
        assert rec.priority in ["high", "medium", "low"]
        assert rec.problem
        assert rec.why_it_hurts
        assert rec.solution
        assert rec.example
        assert 0 <= rec.estimated_impact <= 100