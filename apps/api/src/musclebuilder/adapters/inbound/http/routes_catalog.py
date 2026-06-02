from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.models import DevicePairingModel, ScheduleEntryModel
from musclebuilder.adapters.outbound.db.repositories import SqlNutritionRepo, SqlUserRepo, SqlWorkoutRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application import catalogs
from musclebuilder.application.day_suggester import suggest_day
from musclebuilder.application.heatmap_compute import compute_current_heatmap
from musclebuilder.application.workout_to_stimulus import set_log_to_muscle_stimulus
from musclebuilder.domain.nutrition import HydrationLog, NutritionEntry
from musclebuilder.domain.user import GymProfile
from musclebuilder.domain.workout import SetLog, WorkoutSession
from musclebuilder.seeds.load import load_json

catalog_router = APIRouter(tags=["catalog"])


async def _has_ios_pairing(user_id: UUID, session: AsyncSession) -> bool:
    r = await session.execute(
        select(DevicePairingModel).where(
            DevicePairingModel.user_id == user_id,
            DevicePairingModel.device_token_hash != "",
        )
    )
    return r.scalar_one_or_none() is not None


@catalog_router.get("/me/setup-status")
async def setup_status(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    user_repo = SqlUserRepo(session)
    workout_repo = SqlWorkoutRepo(session)
    nutrition_repo = SqlNutritionRepo(session)
    goal = await user_repo.get_goal(user_id)
    gym = await user_repo.get_gym_profile(user_id)
    sessions = await workout_repo.list_sessions(
        user_id, datetime.now(timezone.utc) - timedelta(days=365), datetime.now(timezone.utc)
    )
    meals = await nutrition_repo.list_entries(user_id, date.today())
    return {
        "has_goal": goal is not None,
        "has_gym_profile": gym is not None and len(gym.available_equipment_ids) > 0,
        "has_logged_workout": len(sessions) > 0,
        "has_logged_meal": len(meals) > 0,
        "has_ios_pairing": await _has_ios_pairing(user_id, session),
    }


@catalog_router.get("/exercises")
async def list_exercises(
    muscle: str | None = None,
    equipment: str | None = None,
    q: str | None = None,
    limit: int = 50,
    offset: int = 0,
):
    return catalogs.list_exercises_enriched(muscle=muscle, equipment=equipment, q=q, limit=limit, offset=offset)


@catalog_router.get("/exercises/recents")
async def exercise_recents(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    ids = await repo.recent_exercise_ids(user_id, 10)
    return [catalogs.get_exercise_enriched(i) for i in ids if catalogs.get_exercise_enriched(i)]


@catalog_router.get("/exercises/{exercise_id}")
async def get_exercise(exercise_id: str):
    ex = catalogs.get_exercise_enriched(exercise_id)
    if not ex:
        raise HTTPException(404, "Exercise not found")
    return ex


@catalog_router.get("/exercises/{exercise_id}/last-sets")
async def exercise_last_sets(
    exercise_id: str,
    limit: int = 3,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    return await repo.last_sets_for_exercise(user_id, exercise_id, limit=limit)


@catalog_router.get("/exercises/alternatives")
async def exercise_alternatives(muscle: str | None = None, equipment: str | None = None, exclude_id: str | None = None):
    return catalogs.find_exercise_alternatives(muscle=muscle, equipment=equipment, exclude_id=exclude_id)


@catalog_router.get("/foods")
async def list_foods(category: str | None = None, q: str | None = None, limit: int = 50, offset: int = 0):
    return [f.model_dump() for f in catalogs.list_foods(category=category, q=q, limit=limit, offset=offset)]


@catalog_router.get("/foods/recents")
async def food_recents(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlNutritionRepo(session)
    entries = await repo.list_entries(user_id, date.today())
    ids = []
    for e in entries:
        if e.food_item_id not in ids:
            ids.append(e.food_item_id)
    return [catalogs.get_food(fid).model_dump() for fid in ids[:10] if catalogs.get_food(fid)]


meals_router = APIRouter(prefix="/meals", tags=["meals"])


@meals_router.get("/templates")
async def meal_templates():
    return [t.model_dump() for t in catalogs.list_meal_templates()]


class ApplyMealRequest(BaseModel):
    template_id: str
    meal_slot: str = "lunch"


@meals_router.post("/apply")
async def apply_meal(
    body: ApplyMealRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    tpl = catalogs.get_meal_template(body.template_id)
    if not tpl:
        raise HTTPException(404, "Template not found")
    repo = SqlNutritionRepo(session)
    logged = []
    for f in tpl.foods:
        entry = await repo.log_entry(
            NutritionEntry(
                user_id=user_id,
                food_item_id=f.food_id,
                grams=f.grams,
                logged_at=datetime.now(timezone.utc),
                source="manual",
            )
        )
        logged.append(entry)
    return {"logged": len(logged), "template": tpl.name}


nutrition_router = APIRouter(prefix="/nutrition", tags=["nutrition"])


class LogFoodRequest(BaseModel):
    food_id: str | None = None
    name: str | None = None
    grams: float = Field(gt=0, le=2000)
    meal_slot: str | None = None


@nutrition_router.post("/log")
async def log_food(body: LogFoodRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    food_id = body.food_id or body.name or "custom"
    repo = SqlNutritionRepo(session)
    entry = await repo.log_entry(
        NutritionEntry(
            user_id=user_id,
            food_item_id=food_id,
            grams=body.grams,
            logged_at=datetime.now(timezone.utc),
            source="manual",
        )
    )
    return entry


@nutrition_router.get("/today")
async def nutrition_today(
    day: date | None = None,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    day = day or date.today()
    repo = SqlNutritionRepo(session)
    entries = await repo.list_entries(user_id, day)
    hydration = await repo.list_hydration(user_id, day)
    total = {"protein_g": 0.0, "carbs_g": 0.0, "fat_g": 0.0, "kcal": 0.0}
    entry_rows = []
    for e in entries:
        food = catalogs.get_food(e.food_item_id)
        if food:
            factor = e.grams / 100
            total["protein_g"] += food.protein_g * factor
            total["carbs_g"] += food.carbs_g * factor
            total["fat_g"] += food.fat_g * factor
            total["kcal"] += food.kcal * factor
        entry_rows.append({"id": str(e.id), "food_item_id": e.food_item_id, "grams": e.grams, "logged_at": e.logged_at.isoformat()})
    target = {"protein_g": 180, "carbs_g": 250, "fat_g": 70, "kcal": 2400}
    return {
        "date": str(day),
        "total": total,
        "target": target,
        "entries": entry_rows,
        "hydration_ml": sum(h.ml for h in hydration),
        "hydration_target_ml": 2500,
    }


class HydrationRequest(BaseModel):
    ml: float = Field(gt=0, le=2000)


@nutrition_router.post("/hydration")
async def log_hydration(body: HydrationRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlNutritionRepo(session)
    log = await repo.log_hydration(HydrationLog(user_id=user_id, ml=body.ml, logged_at=datetime.now(timezone.utc)))
    today = await repo.list_hydration(user_id, date.today())
    return {"ml": body.ml, "total_ml": sum(h.ml for h in today)}


@nutrition_router.delete("/hydration/last")
async def undo_hydration(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlNutritionRepo(session)
    ok = await repo.delete_last_hydration(user_id, date.today())
    if not ok:
        raise HTTPException(404, "Nothing to undo")
    today = await repo.list_hydration(user_id, date.today())
    return {"total_ml": sum(h.ml for h in today)}


@nutrition_router.delete("/log/{entry_id}")
async def delete_food_log(entry_id: UUID, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlNutritionRepo(session)
    ok = await repo.delete_entry(entry_id, user_id)
    if not ok:
        raise HTTPException(404, "Entry not found")
    return {"ok": True}


schedule_extra = APIRouter(prefix="/schedule", tags=["schedule"])


@schedule_extra.get("/templates")
async def schedule_templates():
    return [t.model_dump() for t in catalogs.list_schedule_templates()]


class ApplyScheduleRequest(BaseModel):
    template_id: str
    week_start: date
    overwrite: bool = False


@schedule_extra.post("/apply")
async def apply_schedule(
    body: ApplyScheduleRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    tpl = catalogs.get_schedule_template(body.template_id)
    if not tpl:
        raise HTTPException(404, "Template not found")
    r = await session.execute(
        select(ScheduleEntryModel).where(
            ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == body.week_start
        )
    )
    existing = list(r.scalars())
    if existing and not body.overwrite:
        raise HTTPException(
            409,
            detail={
                "message": "Week already has entries",
                "existing_days": sorted({e.weekday for e in existing}),
            },
        )
    if body.overwrite:
        await session.execute(
            ScheduleEntryModel.__table__.delete().where(
                ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == body.week_start
            )
        )
    for e in tpl.entries:
        session.add(
            ScheduleEntryModel(
                user_id=user_id,
                weekday=e.weekday,
                time_slot="09:00",
                kind=e.kind,
                template_id=body.template_id,
                exercises=list(e.exercises),
                week_start=body.week_start,
            )
        )
    await session.commit()
    return {"ok": True, "template": tpl.name, "entries": len(tpl.entries)}


@schedule_extra.get("/suggest-day")
async def suggest_day_route(
    day: date | None = None,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    day = day or date.today()
    workout_repo = SqlWorkoutRepo(session)
    user_repo = SqlUserRepo(session)
    recent = await workout_repo.list_sets_for_user(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    gym = await user_repo.get_gym_profile(user_id)
    equipment = list(gym.available_equipment_ids) if gym else []

    events = await workout_repo.get_stimulus_events(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    heat_events = [(ts, stim) for ts, _name, _eid, _idx, stim in events]
    heatmap_vals = compute_current_heatmap(heat_events, datetime.now(timezone.utc))
    heatmap = {k: float(v) for k, v in heatmap_vals.items()}

    week_start = day - timedelta(days=day.weekday())
    r = await session.execute(
        select(ScheduleEntryModel).where(ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == week_start)
    )
    week_entries = [{"weekday": m.weekday, "kind": m.kind, "split": None} for m in r.scalars()]

    from musclebuilder.adapters.outbound.db.repositories import SqlHealthRepo
    from musclebuilder.application.readiness import compute_readiness

    readiness = compute_readiness(await SqlHealthRepo(session).readiness_inputs(user_id))

    return suggest_day(
        user_id, day, heatmap, recent, equipment, week_entries, readiness=readiness["score"]
    )


equipment_extra = APIRouter(prefix="/equipment", tags=["equipment"])


@equipment_extra.get("/presets")
async def equipment_presets():
    return [p.model_dump() for p in catalogs.list_equipment_presets()]


class PresetRequest(BaseModel):
    preset_id: str




class FromSuggestionRequest(BaseModel):
    exercises: list[dict]
    split: str = "custom"


@catalog_router.post("/workouts/from-suggestion")
async def from_suggestion(
    body: FromSuggestionRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    ws = await repo.create_session(WorkoutSession(user_id=user_id, started_at=datetime.now(timezone.utc)))
    set_idx = 0
    for ex in body.exercises:
        for s in range(ex.get("sets", 3)):
            await repo.add_set(
                ws.id,
                SetLog(
                    exercise_id=ex["exercise_id"],
                    set_index=set_idx,
                    reps=ex.get("reps", 8),
                    weight_kg=ex.get("weight_kg", 0),
                    rpe=ex.get("rpe"),
                    completed_at=datetime.now(timezone.utc),
                ),
            )
            set_idx += 1
    return {"session_id": str(ws.id), "sets_created": set_idx, "split": body.split}
