import os
import shutil
import uuid
from pathlib import Path
from typing import Optional, BinaryIO
from fastapi import UploadFile, HTTPException
import aiofiles
import magic
from app.core.config import settings

ALLOWED_MIME_TYPES = {
    "video/mp4",
    "video/quicktime",  # .mov
    "video/x-msvideo",  # .avi
    "video/x-matroska",  # .mkv
    "video/webm",
}

MAX_FILE_SIZE = settings.MAX_UPLOAD_SIZE


class StorageService:
    """Handles file storage operations."""

    def __init__(self):
        self.upload_dir = Path(settings.UPLOAD_DIR)
        self.temp_dir = Path(settings.TEMP_DIR)
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        self.temp_dir.mkdir(parents=True, exist_ok=True)

    async def save_upload(
        self, 
        file: UploadFile, 
        user_id: uuid.UUID
    ) -> dict:
        """Save uploaded file and return metadata."""
        # Validate file type
        await self._validate_file(file)
        
        # Generate unique filename
        file_ext = Path(file.filename).suffix.lower()
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        user_dir = self.upload_dir / str(user_id)
        user_dir.mkdir(parents=True, exist_ok=True)
        file_path = user_dir / unique_filename
        
        # Save file
        size = 0
        async with aiofiles.open(file_path, "wb") as f:
            while chunk := await file.read(8192):
                size += len(chunk)
                if size > MAX_FILE_SIZE:
                    await f.close()
                    os.remove(file_path)
                    raise HTTPException(
                        status_code=413,
                        detail=f"File too large. Max size: {MAX_FILE_SIZE / (1024*1024)}MB"
                    )
                await f.write(chunk)
        
        # Verify MIME type from content
        mime_type = self._get_mime_type(file_path)
        if mime_type not in ALLOWED_MIME_TYPES:
            os.remove(file_path)
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file type: {mime_type}. Allowed: {', '.join(ALLOWED_MIME_TYPES)}"
            )
        
        return {
            "filename": unique_filename,
            "original_filename": file.filename,
            "file_path": str(file_path),
            "file_size": size,
            "mime_type": mime_type,
        }

    async def _validate_file(self, file: UploadFile):
        """Basic validation before saving."""
        if not file.filename:
            raise HTTPException(status_code=400, detail="No filename provided")
        
        # Check extension
        ext = Path(file.filename).suffix.lower()
        allowed_extensions = {".mp4", ".mov", ".avi", ".mkv", ".webm"}
        if ext not in allowed_extensions:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid extension: {ext}. Allowed: {', '.join(allowed_extensions)}"
            )

    def _get_mime_type(self, file_path: Path) -> str:
        """Detect MIME type from file content."""
        mime = magic.Magic(mime=True)
        return mime.from_file(str(file_path))

    def get_file_path(self, video_id: uuid.UUID, user_id: uuid.UUID) -> Path:
        """Get the file path for a video."""
        # This would typically query the database for the actual path
        # For now, we construct it
        return self.upload_dir / str(user_id) / f"{video_id}.mp4"

    def delete_file(self, file_path: str) -> bool:
        """Delete a file."""
        try:
            path = Path(file_path)
            if path.exists():
                path.unlink()
                return True
            return False
        except Exception:
            return False

    def delete_user_files(self, user_id: uuid.UUID) -> int:
        """Delete all files for a user."""
        user_dir = self.upload_dir / str(user_id)
        if user_dir.exists():
            count = len(list(user_dir.glob("*")))
            shutil.rmtree(user_dir)
            return count
        return 0

    def get_temp_path(self, suffix: str = "") -> str:
        """Get a temporary file path."""
        return str(self.temp_dir / f"{uuid.uuid4()}{suffix}")

    def cleanup_temp(self, max_age_hours: int = 24):
        """Clean up old temporary files."""
        import time
        now = time.time()
        for f in self.temp_dir.glob("*"):
            if f.is_file():
                age = now - f.stat().st_mtime
                if age > max_age_hours * 3600:
                    try:
                        f.unlink()
                    except Exception:
                        pass