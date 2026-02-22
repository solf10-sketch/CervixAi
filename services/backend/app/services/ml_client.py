import httpx
import structlog

from app.core.config import settings

log = structlog.get_logger(__name__)


class MLServiceError(Exception):
    pass


async def predict_risk(image_bytes: bytes, content_type: str = "image/jpeg") -> dict:
    """
    Send image to ML Service and return prediction result.

    Returns:
        {
            "risk_level": "normal" | "intermediary" | "high" | "inconclusive",
            "confidence_score": float,
            "class_probabilities": {"normal": float, "intermediary": float, "high": float},
            "model_version": str,
            "inference_time_ms": int,
        }
    """
    url = f"{settings.ML_SERVICE_URL}/predict"
    timeout = httpx.Timeout(60.0, connect=10.0)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                url,
                files={"file": ("image.jpg", image_bytes, content_type)},
            )
            response.raise_for_status()
            return response.json()
    except httpx.HTTPStatusError as exc:
        log.error(
            "ml_service_http_error",
            status_code=exc.response.status_code,
            detail=exc.response.text,
        )
        raise MLServiceError(f"ML Service returned {exc.response.status_code}") from exc
    except httpx.RequestError as exc:
        log.error("ml_service_connection_error", error=str(exc))
        raise MLServiceError(f"Cannot reach ML Service: {exc}") from exc
