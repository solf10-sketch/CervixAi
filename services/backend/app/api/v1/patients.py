import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_current_user, get_db
from app.models.patient import Patient
from app.models.exam import Exam
from app.models.user import User
from app.schemas.patient import PatientCreate, PatientOut, PatientUpdate
from app.schemas.exam import ExamOut
from app.services import storage

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("/", response_model=List[PatientOut])
async def list_patients(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, description="Search by name"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = select(Patient)
    if search:
        query = query.where(Patient.full_name.ilike(f"%{search}%"))
    query = query.order_by(Patient.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/", response_model=PatientOut, status_code=status.HTTP_201_CREATED)
async def create_patient(
    body: PatientCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = await db.execute(select(Patient).where(Patient.cpf == body.cpf))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="CPF already registered")

    patient = Patient(
        full_name=body.full_name,
        cpf=body.cpf,
        date_of_birth=body.date_of_birth,
        phone=body.phone,
        email=body.email,
        medical_history=body.medical_history,
        risk_factors=body.risk_factors,
        created_by=current_user.id,
    )
    db.add(patient)
    await db.flush()
    return patient


@router.get("/{patient_id}", response_model=PatientOut)
async def get_patient(
    patient_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
    return patient


@router.patch("/{patient_id}", response_model=PatientOut)
async def update_patient(
    patient_id: uuid.UUID,
    body: PatientUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(patient, field, value)

    return patient


@router.get("/{patient_id}/exams", response_model=List[ExamOut])
async def list_patient_exams(
    patient_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    # Verify patient exists
    result = await db.execute(select(Patient).where(Patient.id == patient_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    query = (
        select(Exam)
        .where(Exam.patient_id == patient_id)
        .options(selectinload(Exam.ai_result))
        .order_by(Exam.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(query)
    exams = result.scalars().all()
    for exam in exams:
        if exam.image_key:
            exam.image_url = storage.get_presigned_url(exam.image_key, expires_hours=2)
    return exams
