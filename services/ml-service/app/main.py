import structlog
from fastapi import FastAPI, File, HTTPException, UploadFile, status

from app.model.predictor import predictor

log = structlog.get_logger(__name__)

app = FastAPI(
    title="CervixAI ML Service",
    description="EfficientNetB0 inference endpoint for cervical cancer risk classification",
    version="1.0.0",
)

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024  # 20 MB


@app.on_event("startup")
async def startup():
    """Load EfficientNetB0 model at startup (warm-up)."""
    predictor.load()
    log.info("ml_service_ready")


@app.get("/health", tags=["health"])
async def health():
    return {"status": "ok", "service": "cervixai-ml", "version": "1.0.0"}


@app.post("/predict", tags=["inference"])
async def predict(file: UploadFile = File(...)):
    """
    Classify a colposcopic image.

    - Applies CLAHE preprocessing (LAB color space, L channel)
    - Runs EfficientNetB0 inference
    - Returns risk level + probability distribution

    **Medical Disclaimer**: Results are AI-assisted screening only.
    Not a substitute for clinical evaluation by a qualified physician.
    """
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type: {file.content_type}",
        )

    image_bytes = await file.read()
    if len(image_bytes) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty file")
    if len(image_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large ({len(image_bytes) // 1024} KB). Maximum is {MAX_FILE_SIZE_BYTES // 1024 // 1024} MB.",
        )

    try:
        result = predictor.predict(image_bytes, file.content_type or "image/jpeg")
        return result
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))
    except Exception as e:
        log.error("prediction_error", error=str(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Inference failed — please try again",
        )
