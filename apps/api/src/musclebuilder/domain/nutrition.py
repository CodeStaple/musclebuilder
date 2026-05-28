from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class Macros(BaseModel):
    model_config = ConfigDict(frozen=True)
    protein_g: float
    carbs_g: float
    fat_g: float
    kcal: float


class Micros(BaseModel):
    model_config = ConfigDict(frozen=True)
    fiber_g: float = 0
    sugar_g: float = 0
    sodium_mg: float = 0
    iron_mg: float = 0
    calcium_mg: float = 0


class FoodItem(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str | None = None
    fdc_id: int | None = None
    name: str
    kcal_per_100g: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float = 0
    sugar_g: float = 0
    micros: Micros | None = None


class NutritionEntry(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    food_item_id: str
    grams: float
    logged_at: datetime
    source: Literal["search", "camera", "manual"] = "manual"
    image_url: str | None = None


class HydrationLog(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    ml: float
    logged_at: datetime


class SupplementLog(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    name: str
    dose: str
    logged_at: datetime
