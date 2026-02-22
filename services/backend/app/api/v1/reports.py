import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

import structlog

from app.core.dependencies import get_current_user, get_db
from app.models.exam import Exam
from app.models.patient import Patient
from app.models.user import User
from app.services.pdf_service import generate_exam_pdf
from app.services.storage import download_exam_image

log = structlog.get_logger(__name__)

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/{exam_id}", response_class=Response)
async def get_report(
    exam_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate and return a PDF report for the given exam."""
    result = await db.execute(
        select(Exam)
        .where(Exam.id == exam_id)
        .options(
            selectinload(Exam.ai_result),
            selectinload(Exam.patient),
            selectinload(Exam.performer),
        )
    )
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exam not found")
    if exam.status != "completed" or not exam.ai_result:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Report available only for completed exams with AI results",
        )

    patient: Patient = exam.patient
    physician: User = exam.performer
    ai = exam.ai_result

    # Download exam image from MinIO to embed in PDF
    image_bytes: bytes | None = None
    if exam.image_key:
        try:
            image_bytes = download_exam_image(exam.image_key)
        except Exception as exc:
            log.warning("pdf_image_download_failed", exam_id=str(exam.id), error=str(exc))

    pdf_bytes = generate_exam_pdf(
        exam_id=str(exam.id),
        patient_name=patient.full_name,
        patient_cpf=patient.cpf,
        patient_dob=patient.date_of_birth.strftime("%d/%m/%Y"),
        physician_name=physician.full_name,
        physician_crm=physician.crm_coren or "Não informado",
        exam_date=exam.created_at,
        risk_level=ai.risk_level,
        confidence_score=float(ai.confidence_score),
        class_probabilities=ai.class_probabilities,
        clinical_review=ai.clinical_review,
        notes=exam.notes,
        image_bytes=image_bytes,
    )

    filename = f"cervixai_laudo_{str(exam_id)[:8]}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
