from datetime import datetime, timedelta
from typing import Optional
import uuid
import secrets
import hashlib
from jose import jwt, JWTError
from passlib.context import CryptContext
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import settings
from app.models.user import User
from app.models.session import Session
from app.schemas.user import TokenPayload

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class AuthService:
    """Authentication and authorization service."""

    def __init__(self, db: AsyncSession):
        self.db = db

    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    def get_password_hash(self, password: str) -> str:
        return pwd_context.hash(password)

    def create_access_token(self, user_id: uuid.UUID, expires_delta: Optional[timedelta] = None) -> str:
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        
        to_encode = {
            "sub": str(user_id),
            "exp": expire,
            "type": "access",
        }
        return jwt.encode(to_encode, settings.SECRET_KEY, algorithm="HS256")

    def decode_token(self, token: str) -> Optional[TokenPayload]:
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
            return TokenPayload(**payload)
        except JWTError:
            return None

    async def create_user(self, email: str, password: str, full_name: Optional[str] = None) -> User:
        """Create a new user."""
        # Check if email exists
        existing = await self.db.execute(
            select(User).where(User.email == email)
        )
        if existing.scalar_one_or_none():
            raise ValueError("Email already registered")
        
        user = User(
            email=email,
            hashed_password=self.get_password_hash(password),
            full_name=full_name,
        )
        self.db.add(user)
        await self.db.commit()
        await self.db.refresh(user)
        return user

    async def authenticate(self, email: str, password: str) -> Optional[User]:
        """Authenticate user and return user if valid."""
        result = await self.db.execute(
            select(User).where(User.email == email)
        )
        user = result.scalar_one_or_none()
        
        if not user or not user.is_active:
            return None
        
        if not self.verify_password(password, user.hashed_password):
            return None
        
        return user

    async def create_session(self, user: User, user_agent: Optional[str] = None, ip_address: Optional[str] = None) -> Session:
        """Create a new session for user."""
        token = secrets.token_urlsafe(32)
        expires_at = datetime.utcnow() + timedelta(days=30)
        
        session = Session(
            user_id=user.id,
            token=token,
            user_agent=user_agent,
            ip_address=ip_address,
            expires_at=expires_at,
        )
        self.db.add(session)
        
        # Update last login
        user.last_login = datetime.utcnow()
        
        await self.db.commit()
        await self.db.refresh(session)
        return session

    async def get_user_from_token(self, token: str) -> Optional[User]:
        """Get user from access token."""
        payload = self.decode_token(token)
        if not payload:
            return None
        
        result = await self.db.execute(
            select(User).where(User.id == payload.sub)
        )
        user = result.scalar_one_or_none()
        
        if not user or not user.is_active:
            return None
        
        return user

    async def validate_session(self, session_token: str) -> Optional[User]:
        """Validate session token and return user."""
        result = await self.db.execute(
            select(Session).where(Session.token == session_token)
        )
        session = result.scalar_one_or_none()
        
        if not session:
            return None
        
        if session.expires_at < datetime.utcnow():
            await self.db.delete(session)
            await self.db.commit()
            return None
        
        result = await self.db.execute(
            select(User).where(User.id == session.user_id)
        )
        user = result.scalar_one_or_none()
        
        if not user or not user.is_active:
            return None
        
        return user

    async def revoke_session(self, session_token: str) -> bool:
        """Revoke a session."""
        result = await self.db.execute(
            select(Session).where(Session.token == session_token)
        )
        session = result.scalar_one_or_none()
        
        if session:
            await self.db.delete(session)
            await self.db.commit()
            return True
        return False

    async def revoke_all_sessions(self, user_id: uuid.UUID) -> int:
        """Revoke all sessions for a user."""
        result = await self.db.execute(
            select(Session).where(Session.user_id == user_id)
        )
        sessions = result.scalars().all()
        
        count = len(sessions)
        for session in sessions:
            await self.db.delete(session)
        
        await self.db.commit()
        return count

    def hash_token(self, token: str) -> str:
        """Hash a token for storage."""
        return hashlib.sha256(token.encode()).hexdigest()