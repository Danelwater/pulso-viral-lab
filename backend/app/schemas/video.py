from pydantic import BaseModel, Field, HttpUrl
from typing import Optional, List
from datetime import datetime
import uuid
from app.models.video import AnalysisStatus


class VideoUploadResponse(BaseModel):
    video_id: uuid.UUID
    filename: str
    file_size: int
    mime_type: str
    status: str = "uploaded"
    message: str = "Video uploaded successfully. Ready for analysis."


class VideoResponse(BaseModel):
    id: uuid.UUID
    filename: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: Optional[float] = None
    width: Optional[int] = None
    height: Optional[int] = None
    fps: Optional[float] = None
    title: Optional[str] = None
    description: Optional[str] = None
    platform: Optional[str] = None
    creator_handle: Optional[str] = None
    creator_followers: Optional[int] = None
    is_processed: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class VideoListResponse(BaseModel):
    videos: List[VideoResponse]
    total: int
    page: int
    page_size: int


class VideoAnalysisRequest(BaseModel):
    video_id: uuid.UUID
    title: Optional[str] = None
    description: Optional[str] = None
    platform: Optional[str] = Field(None, pattern="^(tiktok|instagram|youtube)$")
    creator_handle: Optional[str] = None
    creator_followers: Optional[int] = Field(None, ge=0)


class AnalysisStatusResponse(BaseModel):
    analysis_id: uuid.UUID
    video_id: uuid.UUID
    status: AnalysisStatus
    progress: Optional[int] = None  # 0-100
    current_step: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class VideoAnalysisResponse(BaseModel):
    id: uuid.UUID
    video_id: uuid.UUID
    status: AnalysisStatus
    overall_score: Optional[float] = None
    hook_score: Optional[float] = None
    retention_score: Optional[float] = None
    narrative_score: Optional[float] = None
    clarity_score: Optional[float] = None
    originality_score: Optional[float] = None
    emotional_score: Optional[float] = None
    shareability_score: Optional[float] = None
    audience_fit_score: Optional[float] = None
    confidence: Optional[float] = None
    viral_potential_category: Optional[str] = None
    visual_analysis: Optional[dict] = None
    audio_analysis: Optional[dict] = None
    transcription: Optional[str] = None
    hook_analysis: Optional[dict] = None
    retention_analysis: Optional[dict] = None
    engagement_analysis: Optional[dict] = None
    recommendations: Optional[List[dict]] = None
    comparison_patterns: Optional[List[dict]] = None
    model_version: Optional[str] = None
    processing_time: Optional[float] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True