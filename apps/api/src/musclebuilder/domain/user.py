from __future__ import annotations

from datetime import date, datetime
from enum import StrEnum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr


class UnitPref(StrEnum):
    KG = "kg"
    LB = "lb"


class GoalType(StrEnum):
    HYPERTROPHY = "hypertrophy"
    STRENGTH = "strength"
    CUT = "cut"
    RECOMP = "recomp"
    MAINTAIN = "maintain"


class User(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    email: EmailStr
    name: str
    sex: Literal["male", "female", "other"] = "other"
    dob: date | None = None
    units: UnitPref = UnitPref.KG
    locale: str = "en"
    timezone: str = "UTC"
    experience: Literal["beginner", "intermediate", "advanced"] | None = None
    created_at: datetime | None = None
    deleted_at: datetime | None = None


class Goal(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    type: GoalType
    weekly_volume_targets: dict[str, float] = {}
    calorie_offset: int = 0
    protein_g_per_kg: float = 2.0
    active: bool = True


class GymProfile(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    available_equipment_ids: tuple[str, ...] = ()
