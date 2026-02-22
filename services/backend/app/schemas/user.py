import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    crm_coren: str | None = None
    role: Literal["physician", "nurse", "admin"] = "physician"


class UserOut(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    email: str
    full_name: str
    crm_coren: str | None
    role: str
    is_active: bool
    created_at: datetime
