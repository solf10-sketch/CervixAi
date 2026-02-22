import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.ai_result import AIResultOut


ExamStatus = Literal["pending", "processing", "completed", "failed"]


class ExamOut(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    patient_id: uuid.UUID
    performed_by: uuid.UUID
    image_url: str | None
    notes: str | None
    status: ExamStatus
    disclaimer_accepted: bool
    disclaimer_accepted_at: datetime | None
    created_at: datetime
    updated_at: datetime
    ai_result: AIResultOut | None = None


class ExamStatusOut(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    status: ExamStatus


class ExamReviewRequest(BaseModel):
    clinical_review: str
