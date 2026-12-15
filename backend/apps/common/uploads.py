import os
import uuid
from pathlib import Path
from django.conf import settings
from django.core.files.storage import default_storage
from rest_framework.exceptions import ValidationError

try:
    import cloudinary
    import cloudinary.uploader
except ImportError:  # pragma: no cover
    cloudinary = None


def validate_uploaded_file(file_obj, kind: str = "image"):
    if not file_obj:
        raise ValidationError("No file provided.")
    if file_obj.size > settings.MAX_UPLOAD_SIZE_BYTES:
        raise ValidationError("File size must not exceed 10 MB.")
    ext = Path(file_obj.name).suffix.lower()
    allowed = (
        settings.ALLOWED_IMAGE_EXTENSIONS
        if kind == "image"
        else settings.ALLOWED_DOCUMENT_EXTENSIONS
    )
    if ext not in allowed:
        raise ValidationError(f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(allowed))}")
    return ext


def store_uploaded_file(file_obj, folder: str = "general", kind: str = "image") -> str:
    ext = validate_uploaded_file(file_obj, kind=kind)
    if settings.USE_CLOUDINARY:
        if cloudinary is None:
            raise ValidationError("Cloudinary package is not installed on the server.")
        if not (settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
            raise ValidationError("Cloudinary credentials are missing while USE_CLOUDINARY=True.")
        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=True,
        )
        res = cloudinary.uploader.upload(
            file_obj,
            folder=f"dealbay/{folder}",
            resource_type="auto",
        )
        return res["secure_url"]

    filename = f"{folder}/{uuid.uuid4().hex}{ext}"
    saved_path = default_storage.save(filename, file_obj)
    media_url = settings.MEDIA_URL.rstrip("/")
    return f"{media_url}/{saved_path}"
