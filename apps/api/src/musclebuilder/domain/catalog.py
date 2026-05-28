from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class CatalogFood(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    name: str
    serving_g: float = 100
    kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    category: str = "other"


class MealTemplateFood(BaseModel):
    model_config = ConfigDict(frozen=True)
    food_id: str
    grams: float


class MealTemplate(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    name: str
    kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    foods: tuple[MealTemplateFood, ...] = ()


class ScheduleTemplateEntry(BaseModel):
    model_config = ConfigDict(frozen=True)
    weekday: int
    kind: str
    split: str | None = None
    exercises: tuple[str, ...] = ()


class ScheduleTemplate(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    name: str
    days_per_week: int
    description: str
    entries: tuple[ScheduleTemplateEntry, ...] = ()


class EquipmentPreset(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    name: str
    description: str = ""
    equipment_ids: tuple[str, ...] = ()


class ExerciseCatalogMeta(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    default_sets: int = 3
    default_reps: int = 8
    default_rpe: float = 8.0
    default_rest_s: int = 90
    cues: tuple[str, ...] = ()
    split_tags: tuple[str, ...] = Field(default_factory=tuple)
