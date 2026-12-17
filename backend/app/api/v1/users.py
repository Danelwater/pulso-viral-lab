from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.base import get_db
from app.services.auth import AuthService
from app.schemas.user import UserResponse, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Dependency to get current user."""
    from app.api.v1.auth import get_current_user as auth_get_current_user
    return await auth_get_current_user(request, db)


@router.get("/me", response_model=UserResponse)
async def read_user_me(
    current_user: UserResponse = Depends(get_current_user),
):
    """Get current user profile."""
    return current_user


@router.patch("/me", response_model=UserResponse)
async def update_user_me(
    user_update: UserUpdate,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update current user profile."""
    from app.models.user import User
    from sqlalchemy import select
    
    result = await db.execute(select(User).where(User.id == current_user.id))
    user = result.scalar_one()
    
    if user_update.full_name is not None:
        user.full_name = user_update.full_name
    
    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/me")
async def delete_user_me(
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete current user account."""
    from app.models.user import User
    from sqlalchemy import select
    
    result = await db.execute(select(User).where(User.id == current_user.id))
    user = result.scalar_one()
    
    await db.delete(user)
    await db.commit()
    
    return {"message": "Account deleted successfully"}