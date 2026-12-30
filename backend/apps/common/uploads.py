import re
import uuid
from pathlib import Path

from django.conf import settings
from django.core.files.storage import default_storage
from PIL import Image, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

try:
    import cloudinary
    import cloudinary.uploader
except ImportError:  # pragma: no cover
    cloudinary = None

_ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
_SAFE_FOLDER_RE = re.compile(r"^[a-zA-Z0-9_-]{1,40}$")


def _sanitize_folder(folder: str) -> str:
    clean = (folder or "general").strip().strip("/\\")
    if not _SAFE_FOLDER_RE.match(clean):
        return "general"
    return clean


def validate_uploaded_file(file_obj, kind: str = "image"):
    if not file_obj:
        raise ValidationError("No file provided.")
    if file_obj.size <= 0:
        raise ValidationError("Uploaded file is empty.")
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

    # Verify actual binary image contents using Pillow so disguised scripts/HTML are rejected
    if kind == "image":
        try:
            pos = file_obj.tell()
            with Image.open(file_obj) as img:
                img.verify()
                if (img.format or "").upper() not in _ALLOWED_IMAGE_FORMATS:
                    raise ValidationError(f"Unsupported image content format '{img.format}'.")
            file_obj.seek(pos)
        except (UnidentifiedImageError, OSError, SyntaxError):
            raise ValidationError("Uploaded file is not a valid image.")
    elif ext in settings.ALLOWED_IMAGE_EXTENSIONS:
        try:
            pos = file_obj.tell()
            with Image.open(file_obj) as img:
                img.verify()
            file_obj.seek(pos)
        except (UnidentifiedImageError, OSError, SyntaxError):
            raise ValidationError("Uploaded document image is invalid or corrupted.")
    elif ext == ".pdf":
        pos = file_obj.tell()
        header = file_obj.read(5)
        file_obj.seek(pos)
        if header != b"%PDF-":
            raise ValidationError("Uploaded file is not a valid PDF document.")
    elif ext == ".docx":
        pos = file_obj.tell()
        header = file_obj.read(4)
        file_obj.seek(pos)
        if header not in (b"PK\x03\x04", b"PK\x05\x06"):
            raise ValidationError("Uploaded file is not a valid DOCX document.")
    elif ext == ".doc":
        pos = file_obj.tell()
        header = file_obj.read(8)
        file_obj.seek(pos)
        if header != b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
            raise ValidationError("Uploaded file is not a valid DOC document.")

    return ext


def store_uploaded_file(file_obj, folder: str = "general", kind: str = "image") -> str:
    ext = validate_uploaded_file(file_obj, kind=kind)
    safe_folder = _sanitize_folder(folder)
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
            folder=f"dealbay/{safe_folder}",
            resource_type="auto",
        )
        return res["secure_url"]

    filename = f"{safe_folder}/{uuid.uuid4().hex}{ext}"
    saved_path = default_storage.save(filename, file_obj)
    media_url = settings.MEDIA_URL.rstrip("/")
    return f"{media_url}/{saved_path}"
