from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Request
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import List, Optional
import uuid
import os
from app.db.base import get_db
from app.services.auth import AuthService
from app.services.storage import StorageService
from app.services.video_processor import VideoProcessor
from app.services.analyzer import VideoAnalyzer
from app.models.video import Video, VideoAnalysis, AnalysisStatus
from app.schemas.video import (
    VideoUploadResponse,
    VideoResponse,
    VideoListResponse,
    VideoAnalysisRequest,
    VideoAnalysisResponse,
    AnalysisStatusResponse,
)
from app.core.config import settings

router = APIRouter(prefix="/videos", tags=["videos"])


async get_current_user = AuthService.get_current_user


@router.post("/upload", response_model=VideoUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_video(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Upload a video file."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    storage = StorageService()
    file_info = await storage.save_upload(file, user.id)
    
    # Create video record
    video = Video(
        owner_id=user.id,
        filename=file_info["filename"],
        original_filename=file_info["original_filename"],
        file_path=file_info["file_path"],
        file_size=file_info["file_size"],
        mime_type=file_info["mime_type"],
    )
    db.add(video)
    await db.commit()
    await db.refresh(video)
    
    # Extract basic metadata in background
    try:
        processor = VideoProcessor()
        video_info = await processor.get_video_info(video.file_path)
        video.duration = video_info.get("duration")
        video.width = video_info.get("width")
        video.height = video_info.get("height")
        video.fps = video_info.get("fps")
        video.is_processed = True
        await db.commit()
    except Exception as e:
        video.processing_error = str(e)
        await db.commit()
    
    return VideoUploadResponse(
        video_id=video.id,
        filename=video.filename,
        file_size=video.file_size,
        mime_type=video.mime_type,
    )


@router.get("/", response_model=VideoListResponse)
async def list_videos(
    request: Request,
    page: int = 1,
    page_size: int = 20,
    db: AsyncSession = Depends(get_db),
):
    """List user's videos."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Count total
    total_result = await db.execute(
        select(func.count(Video.id)).where(Video.owner_id == user.id)
    )
    total = total_result.scalar()
    
    # Get videos
    offset = (page - 1) * page_size
    result = await db.execute(
        select(Video)
        .where(Video.owner_id == user.id)
        .order_by(Video.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    videos = result.scalars().all()
    
    return VideoListResponse(
        videos=[VideoResponse.model_validate(v) for v in videos],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{video_id}", response_model=VideoResponse)
async def get_video(
    video_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Get video details."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    result = await db.execute(
        select(Video).where(Video.id == video_id, Video.owner_id == user.id)
    )
    video = result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    
    return VideoResponse.model_validate(video)


@router.delete("/{video_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_video(
    video_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Delete a video and its analyses."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    result = await db.execute(
        select(Video).where(Video.id == video_id, Video.owner_id == user.id)
    )
    video = result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    
    # Delete file
    storage = StorageService()
    storage.delete_file(video.file_path)
    
    # Delete record (cascades to analyses)
    await db.delete(video)
    await db.commit()


@router.post("/{video_id}/analyze", response_model=VideoAnalysisResponse, status_code=status.HTTP_202_ACCEPTED)
async def analyze_video(
    video_id: uuid.UUID,
    analysis_request: VideoAnalysisRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Start video analysis."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Verify video ownership
    result = await db.execute(
        select(Video).where(Video.id == video_id, Video.owner_id == user.id)
    )
    video = result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    
    if not video.is_processed:
        raise HTTPException(status_code=400, detail="Video not ready for analysis")
    
    # Update video metadata if provided
    if analysis_request.title:
        video.title = analysis_request.title
    if analysis_request.description:
        video.description = analysis_request.description
    if analysis_request.platform:
        video.platform = analysis_request.platform
    if analysis_request.creator_handle:
        video.creator_handle = analysis_request.creator_handle
    if analysis_request.creator_followers is not None:
        video.creator_followers = analysis_request.creator_followers
    
    # Create analysis record
    analysis = VideoAnalysis(
        video_id=video.id,
        user_id=user.id,
        status=AnalysisStatus.PENDING,
    )
    db.add(analysis)
    await db.commit()
    await db.refresh(analysis)
    
    # Start analysis in background (in production, use Celery)
    # For now, we'll run it synchronously but return immediately
    import asyncio
    asyncio.create_task(run_analysis(analysis.id, video.file_path, db))
    
    return VideoAnalysisResponse.model_validate(analysis)


async def run_analysis(analysis_id: uuid.UUID, video_path: str, db: AsyncSession):
    """Run analysis in background."""
    try:
        processor = VideoProcessor()
        analyzer = VideoAnalyzer(processor, db)
        await analyzer.analyze(analysis_id)
    except Exception as e:
        # Error is handled in analyzer
        pass
    finally:
        processor.cleanup()


@router.get("/{video_id}/analyses", response_model=List[VideoAnalysisResponse])
async def list_video_analyses(
    video_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """List all analyses for a video."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Verify video ownership
    result = await db.execute(
        select(Video).where(Video.id == video_id, Video.owner_id == user.id)
    )
    video = result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    
    result = await db.execute(
        select(VideoAnalysis)
        .where(VideoAnalysis.video_id == video_id)
        .order_by(VideoAnalysis.created_at.desc())
    )
    analyses = result.scalars().all()
    
    return [VideoAnalysisResponse.model_validate(a) for a in analyses]


@router.get("/analyses/{analysis_id}", response_model=VideoAnalysisResponse)
async def get_analysis(
    analysis_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Get analysis details."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    result = await db.execute(
        select(VideoAnalysis)
        .join(Video)
        .where(VideoAnalysis.id == analysis_id, Video.owner_id == user.id)
    )
    analysis = result.scalar_one_or_none()
    
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    return VideoAnalysisResponse.model_validate(analysis)


@router.get("/analyses/{analysis_id}/status", response_model=AnalysisStatusResponse)
async def get_analysis_status(
    analysis_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Get analysis status (for polling)."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    result = await db.execute(
        select(VideoAnalysis)
        .join(Video)
        .where(VideoAnalysis.id == analysis_id, Video.owner_id == user.id)
    )
    analysis = result.scalar_one_or_none()
    
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    # Calculate progress based on status
    progress_map = {
        AnalysisStatus.PENDING: 0,
        AnalysisStatus.PROCESSING: 50,
        AnalysisStatus.COMPLETED: 100,
        AnalysisStatus.FAILED: 100,
    }
    
    step_map = {
        AnalysisStatus.PENDING: "En cola",
        AnalysisStatus.PROCESSING: "Analizando vídeo...",
        AnalysisStatus.COMPLETED: "Completado",
        AnalysisStatus.FAILED: "Error",
    }
    
    return AnalysisStatusResponse(
        analysis_id=analysis.id,
        video_id=analysis.video_id,
        status=analysis.status,
        progress=progress_map.get(analysis.status, 0),
        current_step=step_map.get(analysis.status),
        error_message=analysis.error_message,
        created_at=analysis.created_at,
        updated_at=analysis.updated_at,
        completed_at=analysis.completed_at,
    )