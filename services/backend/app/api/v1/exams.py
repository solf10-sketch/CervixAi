"""
Core endpoint: upload de exame colposcópico + inferência em background.
"""
import uuid
from datetime import datetime, timezone
from typing import List

import structlog
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_current_user, get_db, require_physician
from app.core.database import AsyncSessionLocal
from app.models.ai_result import AIResult
from app.models.exam import Exam
from app.models.patient import Patient
from app.models.user import User
from app.schemas.exam import ExamOut, ExamReviewRequest, ExamStatusOut
from app.services import ml_client, storage
from app.services.watermark import apply_exam_watermark

log = structlog.get_logger(__name__)

router = APIRouter(prefix="/exams", tags=["exams"])

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_SIZE = 20 * 1024 * 1024  # 20 MB


@router.get("/", response_model=List[ExamOut])
async def list_exams(
    skip: int = Query(0, ge=0),
    limit: int = Query(30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """List all exams ordered by most recent first."""
    query = (
        select(Exam)
        .options(selectinload(Exam.ai_result))
        .order_by(Exam.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/upload", response_model=ExamStatusOut, status_code=status.HTTP_202_ACCEPTED)
async def upload_exam(
    background_tasks: BackgroundTasks,
    patient_id: uuid.UUID = Form(...),
    disclaimer_accepted: bool = Form(...),
    notes: str | None = Form(None),
    patient_name: str | None = Form(None),
    captured_at: str | None = Form(None),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Upload a colposcopic image for AI analysis.

    - Validates disclaimer acceptance (mandatory medical safety step).
    - Uploads image to MinIO.
    - Creates Exam record (status=processing).
    - Dispatches background inference task.
    - Returns immediately with exam_id for polling.
    """
    if not disclaimer_accepted:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Disclaimer must be accepted before submitting an exam",
        )

    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type: {file.content_type}. Use JPEG, PNG or WebP.",
        )

    image_bytes = await file.read()
    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image exceeds 20 MB limit",
        )

    # Verify patient exists
    p_result = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = p_result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    # Resolve capture timestamp
    try:
        capture_dt = datetime.fromisoformat(captured_at) if captured_at else datetime.now(timezone.utc)
    except ValueError:
        capture_dt = datetime.now(timezone.utc)

    # Embed watermark: patient name + timestamp into the image pixels
    name_for_watermark = patient_name or patient.full_name
    image_bytes = apply_exam_watermark(image_bytes, name_for_watermark, capture_dt)

    # Upload watermarked image to MinIO
    object_key = f"exams/{patient_id}/{uuid.uuid4()}.jpg"
    storage.upload_exam_image(object_key, image_bytes, "image/jpeg")
    presigned_url = storage.get_presigned_url(object_key, expires_hours=24)

    # Create Exam record
    exam = Exam(
        patient_id=patient_id,
        performed_by=current_user.id,
        image_url=presigned_url,
        image_key=object_key,
        image_size_bytes=len(image_bytes),
        notes=notes,
        status="processing",
        disclaimer_accepted=True,
        disclaimer_accepted_at=datetime.now(timezone.utc),
    )
    db.add(exam)
    await db.flush()
    exam_id = exam.id

    log.info("exam_uploaded", exam_id=str(exam_id), patient_id=str(patient_id))

    # Background inference — uses its own DB session (cannot share the request session)
    background_tasks.add_task(
        _run_inference,
        exam_id=exam_id,
        image_bytes=image_bytes,
        content_type=file.content_type or "image/jpeg",
    )

    return exam


@router.get("/{exam_id}", response_model=ExamOut)
async def get_exam(
    exam_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Polling endpoint — check status and retrieve AI result when completed."""
    result = await db.execute(
        select(Exam)
        .where(Exam.id == exam_id)
        .options(selectinload(Exam.ai_result))
    )
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exam not found")
    if exam.image_key:
        exam.image_url = storage.get_presigned_url(exam.image_key, expires_hours=2)
    return exam


@router.put("/{exam_id}/review", response_model=ExamOut)
async def review_exam(
    exam_id: uuid.UUID,
    body: ExamReviewRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_physician),
):
    """Physician adds clinical review to an exam result."""
    result = await db.execute(
        select(Exam)
        .where(Exam.id == exam_id)
        .options(selectinload(Exam.ai_result))
    )
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exam not found")
    if exam.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only review completed exams",
        )

    ai = exam.ai_result
    if not ai:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AI result not found")

    ai.clinical_review = body.clinical_review
    ai.reviewed_by = current_user.id
    ai.reviewed_at = datetime.now(timezone.utc)

    log.info("exam_reviewed", exam_id=str(exam_id), reviewer=str(current_user.id))
    return exam


# ──────────────────────────────────────────────────────────────
# Background task: call ML Service and persist result
# ──────────────────────────────────────────────────────────────
async def _run_inference(
    exam_id: uuid.UUID,
    image_bytes: bytes,
    content_type: str,
) -> None:
    """Background task: invoke ML service and persist AIResult."""
    async with AsyncSessionLocal() as db:
        try:
            prediction = await ml_client.predict_risk(image_bytes, content_type)

            ai_result = AIResult(
                exam_id=exam_id,
                risk_level=prediction["risk_level"],
                confidence_score=prediction["confidence_score"],
                class_probabilities=prediction["class_probabilities"],
                model_version=prediction.get("model_version", "1.0.0"),
                inference_time_ms=prediction.get("inference_time_ms"),
            )
            db.add(ai_result)

            # Update exam status
            exam_result = await db.execute(select(Exam).where(Exam.id == exam_id))
            exam = exam_result.scalar_one()
            exam.status = "completed"

            await db.commit()
            log.info(
                "inference_completed",
                exam_id=str(exam_id),
                risk_level=prediction["risk_level"],
                confidence=prediction["confidence_score"],
            )

        except Exception as exc:
            await db.rollback()
            log.error("inference_failed", exam_id=str(exam_id), error=str(exc))

            # Mark exam as failed
            try:
                async with AsyncSessionLocal() as db2:
                    exam_result = await db2.execute(select(Exam).where(Exam.id == exam_id))
                    exam = exam_result.scalar_one_or_none()
                    if exam:
                        exam.status = "failed"
                        await db2.commit()
            except Exception:
                pass
