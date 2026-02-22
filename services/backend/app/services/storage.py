import io
from datetime import timedelta

from minio import Minio
from minio.error import S3Error

from app.core.config import settings

_client: Minio | None = None


def get_minio_client() -> Minio:
    global _client
    if _client is None:
        _client = Minio(
            settings.MINIO_ENDPOINT,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=settings.MINIO_SECURE,
        )
        _ensure_bucket(_client, settings.MINIO_BUCKET_EXAMS)
    return _client


def _ensure_bucket(client: Minio, bucket: str) -> None:
    if not client.bucket_exists(bucket):
        client.make_bucket(bucket)


def upload_exam_image(
    object_key: str,
    data: bytes,
    content_type: str = "image/jpeg",
) -> str:
    """Upload image bytes to MinIO and return the object key."""
    client = get_minio_client()
    client.put_object(
        bucket_name=settings.MINIO_BUCKET_EXAMS,
        object_name=object_key,
        data=io.BytesIO(data),
        length=len(data),
        content_type=content_type,
    )
    return object_key


def get_presigned_url(object_key: str, expires_hours: int = 1) -> str:
    """Generate a pre-signed URL for temporary public access."""
    client = get_minio_client()
    url = client.presigned_get_object(
        bucket_name=settings.MINIO_BUCKET_EXAMS,
        object_name=object_key,
        expires=timedelta(hours=expires_hours),
    )
    return url


def delete_exam_image(object_key: str) -> None:
    client = get_minio_client()
    try:
        client.remove_object(settings.MINIO_BUCKET_EXAMS, object_key)
    except S3Error:
        pass  # Already deleted or not found


def download_exam_image(object_key: str) -> bytes:
    """Download image bytes from MinIO."""
    client = get_minio_client()
    response = client.get_object(settings.MINIO_BUCKET_EXAMS, object_key)
    try:
        return response.read()
    finally:
        response.close()
        response.release_conn()
