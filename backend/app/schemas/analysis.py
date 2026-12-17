from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from datetime import datetime


class VisualAnalysis(BaseModel):
    scene_changes: int
    movement_score: float  # 0-100
    visual_rhythm_score: float  # 0-100
    image_quality_score: float  # 0-100
    composition_score: float  # 0-100
    person_detected: bool
    text_overlay_detected: bool
    attention_elements: List[str]
    first_seconds_changes: int
    dominant_colors: List[str]
    brightness_variation: float


class AudioAnalysis(BaseModel):
    has_voice: bool
    has_music: bool
    silence_ratio: float  # 0-1
    volume_changes: int
    rhythm_score: float  # 0-100
    audio_quality_score: float  # 0-100
    sync_score: float  # 0-100
    speech_rate: Optional[float] = None  # words per minute
    music_genre: Optional[str] = None


class HookAnalysis(BaseModel):
    hook_type: Optional[Literal[
        "curiosity", "surprise", "question", "promise", 
        "conflict", "visual_impact", "story", "none"
    ]] = None
    hook_strength: float  # 0-100
    first_frame_impact: float  # 0-100
    first_words: Optional[str] = None
    first_sentence: Optional[str] = None
    curiosity_score: float  # 0-100
    surprise_score: float  # 0-100
    promise_score: float  # 0-100
    delivers_on_promise: bool
    visual_hook_score: float  # 0-100
    audio_hook_score: float  # 0-100


class RetentionAnalysis(BaseModel):
    intro_speed_score: float  # 0-100
    dead_zones: List[dict]  # [{start, end, reason}]
    repetition_score: float  # 0-100
    rhythm_changes: int
    narrative_progression_score: float  # 0-100
    anticipation_score: float  # 0-100
    payoff_score: float  # 0-100
    dropout_risk_segments: List[dict]
    estimated_retention_curve: List[float]  # percentage at each 10% interval


class EngagementAnalysis(BaseModel):
    comment_potential: float  # 0-100
    share_potential: float  # 0-100
    save_potential: float  # 0-100
    reaction_potential: float  # 0-100
    debate_potential: float  # 0-100
    identification_potential: float  # 0-100
    explicit_cta: bool
    genuine_conversation_triggers: List[str]


class Recommendation(BaseModel):
    id: str
    category: Literal["hook", "retention", "engagement", "technical", "content"]
    priority: Literal["high", "medium", "low"]
    problem: str
    why_it_hurts: str
    solution: str
    example: str
    estimated_impact: float  # 0-100


class ComparisonPattern(BaseModel):
    pattern_name: str
    description: str
    similarity_score: float  # 0-100
    reference_videos: int
    key_elements: List[str]


class AnalysisResult(BaseModel):
    # Scores
    overall_score: float
    hook_score: float
    retention_score: float
    narrative_score: float
    clarity_score: float
    originality_score: float
    emotional_score: float
    shareability_score: float
    audience_fit_score: float
    confidence: float
    viral_potential_category: Literal["low", "moderate", "interesting", "high", "exceptional"]

    # Detailed analysis
    visual_analysis: VisualAnalysis
    audio_analysis: AudioAnalysis
    transcription: Optional[str] = None
    hook_analysis: HookAnalysis
    retention_analysis: RetentionAnalysis
    engagement_analysis: EngagementAnalysis
    recommendations: List[Recommendation]
    comparison_patterns: List[ComparisonPattern]

    # Meta
    model_version: str
    processing_time: float
    analyzed_at: datetime = Field(default_factory=datetime.utcnow)