from __future__ import annotations

from musclebuilder.domain.catalog import (
    CatalogFood,
    EquipmentPreset,
    ExerciseCatalogMeta,
    MealTemplate,
    MealTemplateFood,
    ScheduleTemplate,
    ScheduleTemplateEntry,
)
from musclebuilder.seeds.load import load_json


def _foods() -> list[CatalogFood]:
    return [CatalogFood.model_validate(x) for x in load_json("foods.json")]


def _meal_templates() -> list[MealTemplate]:
    out: list[MealTemplate] = []
    for raw in load_json("meal_templates.json"):
        foods = tuple(MealTemplateFood.model_validate(f) for f in raw.get("foods", []))
        out.append(
            MealTemplate(
                id=raw["id"],
                name=raw["name"],
                kcal=raw["kcal"],
                protein_g=raw["protein_g"],
                carbs_g=raw["carbs_g"],
                fat_g=raw["fat_g"],
                foods=foods,
            )
        )
    return out


def _schedule_templates() -> list[ScheduleTemplate]:
    out: list[ScheduleTemplate] = []
    for raw in load_json("schedule_templates.json"):
        entries = tuple(
            ScheduleTemplateEntry(
                weekday=e["weekday"],
                kind=e["kind"],
                split=e.get("split"),
                exercises=tuple(e.get("exercises", [])),
            )
            for e in raw.get("entries", [])
        )
        out.append(
            ScheduleTemplate(
                id=raw["id"],
                name=raw["name"],
                days_per_week=raw["days_per_week"],
                description=raw.get("description", ""),
                entries=entries,
            )
        )
    return out


def _equipment_presets() -> list[EquipmentPreset]:
    return [
        EquipmentPreset(
            id=x["id"],
            name=x["name"],
            description=x.get("description", ""),
            equipment_ids=tuple(x.get("equipment_ids", [])),
        )
        for x in load_json("equipment_presets.json")
    ]


def _exercise_meta() -> dict[str, ExerciseCatalogMeta]:
    return {x["id"]: ExerciseCatalogMeta.model_validate(x) for x in load_json("exercise_catalog_meta.json")}


def list_foods(category: str | None = None, q: str | None = None, limit: int = 50, offset: int = 0) -> list[CatalogFood]:
    items = _foods()
    if category:
        items = [f for f in items if f.category == category]
    if q:
        ql = q.lower()
        items = [f for f in items if ql in f.name.lower() or ql in f.id]
    return items[offset : offset + limit]


def get_food(food_id: str) -> CatalogFood | None:
    return next((f for f in _foods() if f.id == food_id), None)


def list_meal_templates() -> list[MealTemplate]:
    return _meal_templates()


def get_meal_template(template_id: str) -> MealTemplate | None:
    return next((t for t in _meal_templates() if t.id == template_id), None)


def list_schedule_templates() -> list[ScheduleTemplate]:
    return _schedule_templates()


def get_schedule_template(template_id: str) -> ScheduleTemplate | None:
    return next((t for t in _schedule_templates() if t.id == template_id), None)


def list_equipment_presets() -> list[EquipmentPreset]:
    return _equipment_presets()


def get_equipment_preset(preset_id: str) -> EquipmentPreset | None:
    return next((p for p in _equipment_presets() if p.id == preset_id), None)


def list_exercises_enriched(
    muscle: str | None = None,
    equipment: str | None = None,
    q: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict]:
    meta = _exercise_meta()
    items = load_json("exercises.json")
    if muscle:
        items = [e for e in items if muscle in e.get("primary_muscles", {}) or muscle in e.get("secondary_muscles", {})]
    if equipment:
        items = [e for e in items if equipment in (e.get("equipment_ids") or [])]
    if q:
        ql = q.lower()
        items = [e for e in items if ql in e.get("name", "").lower() or ql in e.get("id", "")]
    out: list[dict] = []
    for e in items[offset : offset + limit]:
        m = meta.get(e["id"])
        row = dict(e)
        if m:
            row.update(
                default_sets=m.default_sets,
                default_reps=m.default_reps,
                default_rpe=m.default_rpe,
                default_rest_s=m.default_rest_s,
                cues=list(m.cues),
                split_tags=list(m.split_tags),
            )
        else:
            row.update(default_sets=3, default_reps=8, default_rpe=8.0, default_rest_s=90, cues=[], split_tags=[])
        out.append(row)
    return out


def get_exercise_enriched(exercise_id: str) -> dict | None:
    items = load_json("exercises.json")
    raw = next((e for e in items if e["id"] == exercise_id), None)
    if not raw:
        return None
    meta = _exercise_meta().get(exercise_id)
    row = dict(raw)
    if meta:
        row.update(
            default_sets=meta.default_sets,
            default_reps=meta.default_reps,
            default_rpe=meta.default_rpe,
            default_rest_s=meta.default_rest_s,
            cues=list(meta.cues),
            split_tags=list(meta.split_tags),
        )
    return row


def find_exercise_alternatives(muscle: str | None, equipment: str | None, exclude_id: str | None = None, limit: int = 10) -> list[dict]:
    items = list_exercises_enriched(muscle=muscle, equipment=equipment, limit=200)
    if exclude_id:
        items = [e for e in items if e["id"] != exclude_id]
    return items[:limit]
