"""
Pytest configuration and fixtures.
"""

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.db.base import Base, get_db
from app.models.user import User
from app.models.video import Video
from app.services.auth import AuthService
from app.core.config import settings

# Test database
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

@pytest_asyncio.fixture(scope="session")
async def test_engine():
    """Create test database engine."""
    engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    yield engine
    
    await engine.dispose()

@pytest_asyncio.fixture
async def test_db(test_engine):
    """Create test database session."""
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        yield session

@pytest_asyncio.fixture
async def client(test_db):
    """Create test client with overridden database."""
    
    async def override_get_db():
        yield test_db
    
    app.dependency_overrides[get_db] = override_get_db
    
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    
    app.dependency_overrides.clear()

@pytest_asyncio.fixture
async def test_user(test_db):
    """Create test user."""
    auth_service = AuthService(test_db)
    user = await auth_service.create_user(
        email="test@example.com",
        password="testpassword123",
        full_name="Test User"
    )
    return user

@pytest_asyncio.fixture
async def auth_headers(test_db, test_user):
    """Create authentication headers."""
    auth_service = AuthService(test_db)
    session = await auth_service.create_session(test_user)
    
    return {"Cookie": f"session_token={session.token}"}

@pytest_asyncio.fixture
async def test_video(test_db, test_user):
    """Create test video record."""
    import uuid
    video = Video(
        id=uuid.uuid4(),
        owner_id=test_user.id,
        filename="test.mp4",
        original_filename="test.mp4",
        file_path="/fake/path/test.mp4",
        file_size=1024,
        mime_type="video/mp4",
        duration=30.0,
        width=1920,
        height=1080,
        fps=30.0,
        is_processed=True,
    )
    test_db.add(video)
    await test_db.commit()
    await test_db.refresh(video)
    return video