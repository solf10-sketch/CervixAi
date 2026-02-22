import uuid
from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, field_validator


class PatientCreate(BaseModel):
    full_name: str
    cpf: str
    date_of_birth: date
    phone: str | None = None
    email: str | None = None
    medical_history: dict[str, Any] = {}
    risk_factors: dict[str, Any] = {}

    @field_validator("cpf")
    @classmethod
    def validate_cpf(cls, v: str) -> str:
        digits = "".join(filter(str.isdigit, v))
        if len(digits) != 11:
            raise ValueError("CPF must have 11 digits")
        return digits


class PatientUpdate(BaseModel):
    full_name: str | None = None
    phone: str | None = None
    email: str | None = None
    medical_history: dict[str, Any] | None = None
    risk_factors: dict[str, Any] | None = None


class PatientOut(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    full_name: str
    cpf: str
    date_of_birth: date
    phone: str | None
    email: str | None
    medical_history: dict[str, Any]
    risk_factors: dict[str, Any]
    created_at: datetime
    updated_at: datetime
