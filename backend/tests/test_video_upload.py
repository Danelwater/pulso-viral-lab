"""
Tests for video upload functionality.
"""

import pytest
import io
from httpx import AsyncClient
from app.main import app

@pytest.mark.asyncio
async def test_upload_video_success(client: AsyncClient, auth_headers: dict):
    """Test successful video upload."""
    # Create a fake video file
    video_content = b"fake video content"
    files = {"file": ("test.mp4", io.BytesIO(video_content), "video/mp4")}
    
    response = await client.post("/api/v1/videos/upload", files=files, headers=auth_headers)
    
    assert response.status_code == 201
    data = response.json()
    assert "video_id" in data
    assert data["filename"] == "test.mp4"
    assert data["status"] == "uploaded"

@pytest.mark.asyncio
async def test_upload_invalid_file_type(client: AsyncClient, auth_headers: dict):
    """Test upload with invalid file type."""
    files = {"file": ("test.txt", io.BytesIO(b"not a video"), "text/plain")}
    
    response = await client.post("/api/v1/videos/upload", files=files, headers=auth_headers)
    
    assert response.status_code == 400
    assert "Invalid file type" in response.json()["detail"]

@pytest.mark.asyncio
async def test_upload_empty_file(client: AsyncClient, auth_headers: dict):
    """Test upload with empty file."""
    files = {"file": ("empty.mp4", io.BytesIO(b""), "video/mp4")}
    
    response = await client.post("/api/v1/videos/upload", files=files, headers=auth_headers)
    
    assert response.status_code == 400

@pytest.mark.asyncio
async def test_list_videos(client: AsyncClient, auth_headers: dict):
    """Test listing user videos."""
    response = await client.get("/api/v1/videos", headers=auth_headers)
    
    assert response.status_code == 200
    data = response.json()
    assert "videos" in data
    assert "total" in data
    assert "page" in data
    assert "page_size" in data

@pytest.mark.asyncio
async def test_get_video_not_found(client: AsyncClient, auth_headers: dict):
    """Test getting non-existent video."""
    import uuid
    fake_id = uuid.uuid4()
    
    response = await client.get(f"/api/v1/videos/{fake_id}", headers=auth_headers)
    
    assert response.status_code == 404

@pytest.mark.asyncio
async def test_delete_video(client: AsyncClient, auth_headers: dict, test_video):
    """Test deleting a video."""
    video_id = test_video.id
    
    response = await client.delete(f"/api/v1/videos/{video_id}", headers=auth_headers)
    
    assert response.status_code == 204
    
    # Verify it's gone
    response = await client.get(f"/api/v1/videos/{video_id}", headers=auth_headers)
    assert response.status_code == 404