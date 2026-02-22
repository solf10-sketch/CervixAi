import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel


class AIResultOut(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    exam_id: uuid.UUID
    risk_level: str
    confidence_score: Decimal
    class_probabilities: dict[str, Any]
    model_version: str
    inference_time_ms: int | None
    clinical_review: str | None
    reviewed_at: datetime | None
    created_at: datetime
