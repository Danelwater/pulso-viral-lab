from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import List
import uuid
from app.db.base import get_db
from app.services.auth import AuthService
from app.models.video import Video, VideoAnalysis, AnalysisStatus
from app.schemas.video import VideoAnalysisResponse, AnalysisStatusResponse

router = APIRouter(prefix="/analyses", tags=["analyses"])


@router.get("/", response_model=List[VideoAnalysisResponse])
async def list_user_analyses(
    request: Request,
    page: int = 1,
    page_size: int = 20,
    status_filter: str = None,
    db: AsyncSession = Depends(get_db),
):
    """List all analyses for current user."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    query = select(VideoAnalysis).join(Video).where(Video.owner_id == user.id)
    
    if status_filter:
        try:
            status_enum = AnalysisStatus(status_filter)
            query = query.where(VideoAnalysis.status == status_enum)
        except ValueError:
            pass
    
    # Count total
    total_result = await db.execute(
        select(func.count(VideoAnalysis.id)).join(Video).where(Video.owner_id == user.id)
    )
    total = total_result.scalar()
    
    # Get analyses
    offset = (page - 1) * page_size
    query = query.order_by(VideoAnalysis.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    analyses = result.scalars().all()
    
    return [VideoAnalysisResponse.model_validate(a) for a in analyses]


@router.get("/stats")
async def get_analysis_stats(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Get user's analysis statistics."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Total analyses
    total_result = await db.execute(
        select(func.count(VideoAnalysis.id)).join(Video).where(Video.owner_id == user.id)
    )
    total = total_result.scalar()
    
    # Completed analyses
    completed_result = await db.execute(
        select(func.count(VideoAnalysis.id))
        .join(Video)
        .where(Video.owner_id == user.id, VideoAnalysis.status == AnalysisStatus.COMPLETED)
    )
    completed = completed_result.scalar()
    
    # Average score
    avg_result = await db.execute(
        select(func.avg(VideoAnalysis.overall_score))
        .join(Video)
        .where(Video.owner_id == user.id, VideoAnalysis.status == AnalysisStatus.COMPLETED)
    )
    avg_score = avg_result.scalar() or 0
    
    # Score distribution
    dist_result = await db.execute(
        select(VideoAnalysis.viral_potential_category, func.count(VideoAnalysis.id))
        .join(Video)
        .where(Video.owner_id == user.id, VideoAnalysis.status == AnalysisStatus.COMPLETED)
        .group_by(VideoAnalysis.viral_potential_category)
    )
    distribution = {row[0]: row[1] for row in dist_result.all()}
    
    # Recent scores for trend
    recent_result = await db.execute(
        select(VideoAnalysis.overall_score, VideoAnalysis.created_at)
        .join(Video)
        .where(Video.owner_id == user.id, VideoAnalysis.status == AnalysisStatus.COMPLETED)
        .order_by(VideoAnalysis.created_at.desc())
        .limit(10)
    )
    recent_scores = [{"score": row[0], "date": row[1].isoformat()} for row in recent_result.all()]
    
    return {
        "total_analyses": total,
        "completed_analyses": completed,
        "average_score": round(avg_score, 1),
        "score_distribution": distribution,
        "recent_scores": recent_scores,
    }


@router.delete("/{analysis_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_analysis(
    analysis_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Delete an analysis."""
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
    
    await db.delete(analysis)
    await db.commit()


@router.post("/compare")
async def compare_analyses(
    analysis_id_1: uuid.UUID,
    analysis_id_2: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Compare two analyses."""
    auth_service = AuthService(db)
    user = await auth_service.get_current_user(request, db)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Get both analyses
    result1 = await db.execute(
        select(VideoAnalysis)
        .join(Video)
        .where(VideoAnalysis.id == analysis_id_1, Video.owner_id == user.id)
    )
    analysis1 = result1.scalar_one_or_none()
    
    result2 = await db.execute(
        select(VideoAnalysis)
        .join(Video)
        .where(VideoAnalysis.id == analysis_id_2, Video.owner_id == user.id)
    )
    analysis2 = result2.scalar_one_or_none()
    
    if not analysis1 or not analysis2:
        raise HTTPException(status_code=404, detail="One or both analyses not found")
    
    if analysis1.status != AnalysisStatus.COMPLETED or analysis2.status != AnalysisStatus.COMPLETED:
        raise HTTPException(status_code=400, detail="Both analyses must be completed")
    
    # Compare scores
    scores = [
        ("overall_score", "Puntuación global"),
        ("hook_score", "Gancho"),
        ("retention_score", "Retención"),
        ("narrative_score", "Narrativa"),
        ("clarity_score", "Claridad"),
        ("originality_score", "Originalidad"),
        ("emotional_score", "Emoción"),
        ("shareability_score", "Compartibilidad"),
        ("audience_fit_score", "Ajuste a audiencia"),
    ]
    
    comparison = []
    for field, label in scores:
        v1 = getattr(analysis1, field)
        v2 = getattr(analysis2, field)
        if v1 is not None and v2 is not None:
            comparison.append({
                "metric": label,
                "video_1": v1,
                "video_2": v2,
                "difference": round(v1 - v2, 1),
                "winner": 1 if v1 > v2 else 2 if v2 > v1 else 0,
            })
    
    # Compare recommendations
    recs1 = {r["id"]: r for r in (analysis1.recommendations or [])}
    recs2 = {r["id"]: r for r in (analysis2.recommendations or [])}
    all_rec_ids = set(recs1.keys()) | set(recs2.keys())
    
    rec_comparison = []
    for rid in all_rec_ids:
        r1 = recs1.get(rid)
        r2 = recs2.get(rid)
        rec_comparison.append({
            "id": rid,
            "category": r1.get("category") if r1 else r2.get("category"),
            "video_1": r1,
            "video_2": r2,
        })
    
    return {
        "analysis_1": {"id": str(analysis1.id), "video_id": str(analysis1.video_id)},
        "analysis_2": {"id": str(analysis2.id), "video_id": str(analysis2.video_id)},
        "score_comparison": comparison,
        "recommendation_comparison": rec_comparison,
    }