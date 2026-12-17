from sqlalchemy import String, DateTime, func, ForeignKey, Integer, Float, Text, JSON, Enum as SQLEnum, Index, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base
from datetime import datetime
import uuid
import enum


class AnalysisStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class Video(Base):
    __tablename__ = "videos"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    # File info
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    duration: Mapped[float | None] = mapped_column(Float, nullable=True)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fps: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Metadata
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    platform: Mapped[str | None] = mapped_column(String(50), nullable=True)  # tiktok, instagram, youtube
    creator_handle: Mapped[str | None] = mapped_column(String(100), nullable=True)
    creator_followers: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Processing status
    is_processed: Mapped[bool] = mapped_column(Boolean, default=False)
    processing_error: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    owner: Mapped["User"] = relationship("User", back_populates="videos")
    analyses: Mapped[list["VideoAnalysis"]] = relationship("VideoAnalysis", back_populates="video", lazy="selectin", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_videos_owner_created", "owner_id", "created_at"),
        Index("ix_videos_status", "is_processed"),
    )

    def __repr__(self) -> str:
        return f"<Video(id={self.id}, filename={self.filename})>"


class VideoAnalysis(Base):
    __tablename__ = "video_analyses"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    video_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("videos.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    # Status
    status: Mapped[AnalysisStatus] = mapped_column(SQLEnum(AnalysisStatus), default=AnalysisStatus.PENDING, nullable=False)

    # Scores (0-100)
    overall_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    hook_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    retention_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    narrative_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    clarity_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    originality_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    emotional_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    shareability_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    audience_fit_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Confidence
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Category
    viral_potential_category: Mapped[str | None] = mapped_column(String(50), nullable=True)  # low, moderate, interesting, high, exceptional

    # Detailed analysis (JSON)
    visual_analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    audio_analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    transcription: Mapped[str | None] = mapped_column(Text, nullable=True)
    hook_analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    retention_analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    engagement_analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    recommendations: Mapped[list[dict] | None] = mapped_column(JSON, nullable=True)
    comparison_patterns: Mapped[list[dict] | None] = mapped_column(JSON, nullable=True)

    # Model info
    model_version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    processing_time: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Error
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    video: Mapped["Video"] = relationship("Video", back_populates="analyses")
    user: Mapped["User"] = relationship("User", back_populates="analyses")

    __table_args__ = (
        Index("ix_analyses_video_user", "video_id", "user_id"),
        Index("ix_analyses_status", "status"),
        Index("ix_analyses_created", "created_at"),
        Index("ix_analyses_score", "overall_score"),
    )

    def __repr__(self) -> str:
        return f"<VideoAnalysis(id={self.id}, video_id={self.video_id}, status={self.status})>"