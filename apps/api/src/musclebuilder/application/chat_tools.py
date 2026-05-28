from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.application import catalogs
from musclebuilder.application.day_suggester import suggest_day
from musclebuilder.adapters.outbound.db.repositories import SqlNutritionRepo, SqlUserRepo, SqlWorkoutRepo
from musclebuilder.application.heatmap_compute import compute_current_heatmap
from musclebuilder.domain.nutrition import NutritionEntry
from musclebuilder.domain.workout import SetLog, WorkoutSession
from musclebuilder.seeds.load import load_json


async def execute_tool(name: str, args: dict[str, Any], user_id: UUID, session: AsyncSession) -> dict[str, Any]:
    try:
        if name == "get_heatmap":
            return await _get_heatmap(user_id, session, args.get("view", "current"))
        if name == "get_week_plan":
            return await _get_week_plan(user_id, session)
        if name == "lookup_exercise":
            return _lookup_exercise(args.get("name"), args.get("muscle"))
        if name == "lookup_food":
            return _lookup_food(args.get("name") or args.get("query", ""))
        if name == "log_set":
            return await _log_set(user_id, session, args)
        if name == "log_food":
            return await _log_food(user_id, session, args)
        if name == "apply_schedule_template":
            return {"template_id": args.get("template_id"), "note": "Use POST /schedule/apply from UI"}
        if name == "suggest_next_set":
            return _suggest_next_set(args.get("exercise_id", ""))
        if name == "suggest_day_workout":
            return await _suggest_day(user_id, session)
        if name == "get_recovery_tip":
            return _recovery_tip(args.get("muscle_group", "chest"))
        if name == "get_today_log":
            return await _get_today_log(user_id, session)
        return {"error": f"Unknown tool: {name}"}
    except Exception as e:
        return {"error": str(e), "tool": name}


async def _get_heatmap(user_id: UUID, session: AsyncSession, view: str) -> dict:
    repo = SqlWorkoutRepo(session)
    events = await repo.get_stimulus_events(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    heat_events = [(ts, stim) for ts, _n, _e, _i, stim in events]
    heatmap = compute_current_heatmap(heat_events, datetime.now(timezone.utc))
    return {k: {"heat": v.heat, "color": v.color} for k, v in heatmap.items()}


async def _get_week_plan(user_id: UUID, session: AsyncSession) -> dict:
    from sqlalchemy import select
    from musclebuilder.adapters.outbound.db.models import ScheduleEntryModel

    week_start = date.today() - timedelta(days=date.today().weekday())
    r = await session.execute(
        select(ScheduleEntryModel).where(ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == week_start)
    )
    return {"week_start": str(week_start), "entries": [{"weekday": m.weekday, "kind": m.kind} for m in r.scalars()]}


def _lookup_exercise(name: str | None, muscle: str | None) -> dict:
    items = catalogs.list_exercises_enriched(q=name, muscle=muscle, limit=5)
    return {"exercises": [{"id": e["id"], "name": e["name"]} for e in items]}


def _lookup_food(query: str) -> dict:
    items = catalogs.list_foods(q=query, limit=5)
    return {"foods": [f.model_dump() for f in items]}


async def _log_set(user_id: UUID, session: AsyncSession, args: dict) -> dict:
    repo = SqlWorkoutRepo(session)
    sessions = await repo.list_sessions(user_id, datetime.now(timezone.utc) - timedelta(hours=12), datetime.now(timezone.utc))
    session_id = sessions[0].id if sessions and not sessions[0].finished_at else None
    if not session_id:
        ws = await repo.create_session(WorkoutSession(user_id=user_id, started_at=datetime.now(timezone.utc)))
        session_id = ws.id
    sets = await repo.list_sets_for_session(session_id)
    sl = SetLog(
        exercise_id=args["exercise_id"],
        set_index=len(sets),
        reps=int(args.get("reps", 8)),
        weight_kg=float(args.get("weight_kg", 0)),
        rpe=float(args.get("rpe")) if args.get("rpe") else None,
        completed_at=datetime.now(timezone.utc),
    )
    result = await repo.add_set(session_id, sl)
    return {"session_id": str(session_id), "set": {"exercise_id": result.exercise_id, "reps": result.reps}}


async def _log_food(user_id: UUID, session: AsyncSession, args: dict) -> dict:
    repo = SqlNutritionRepo(session)
    food_id = args.get("food_id") or args.get("food_id_or_name") or "custom"
    entry = await repo.log_entry(
        NutritionEntry(
            user_id=user_id,
            food_item_id=food_id,
            grams=float(args.get("grams", 100)),
            logged_at=datetime.now(timezone.utc),
            source="manual",
        )
    )
    return {"logged": True, "entry_id": str(entry.id)}


def _suggest_next_set(exercise_id: str) -> dict:
    ex = catalogs.get_exercise_enriched(exercise_id)
    if not ex:
        return {"error": "Exercise not found"}
    return {
        "exercise_id": exercise_id,
        "suggested": {"reps": ex.get("default_reps", 8), "weight_kg": 60, "rpe": ex.get("default_rpe", 8)},
    }


async def _suggest_day(user_id: UUID, session: AsyncSession) -> dict:
    from sqlalchemy import select
    from musclebuilder.adapters.outbound.db.models import ScheduleEntryModel

    workout_repo = SqlWorkoutRepo(session)
    user_repo = SqlUserRepo(session)
    recent = await workout_repo.list_sets_for_user(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    gym = await user_repo.get_gym_profile(user_id)
    equipment = list(gym.available_equipment_ids) if gym else []
    events = await workout_repo.get_stimulus_events(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    heat_events = [(ts, stim) for ts, _n, _e, _i, stim in events]
    heatmap_vals = compute_current_heatmap(heat_events, datetime.now(timezone.utc))
    heatmap = {k: v.heat for k, v in heatmap_vals.items()}
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    r = await session.execute(
        select(ScheduleEntryModel).where(ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == week_start)
    )
    week_entries = [{"weekday": m.weekday, "kind": m.kind} for m in r.scalars()]
    return suggest_day(user_id, today, heatmap, recent, equipment, week_entries)


def _recovery_tip(muscle_group: str) -> dict:
    facts = load_json("recovery_facts.json")
    tip = next((f for f in facts if muscle_group.lower() in f.get("muscle", "").lower()), facts[0] if facts else None)
    return {"muscle_group": muscle_group, "tip": tip}


async def _get_today_log(user_id: UUID, session: AsyncSession) -> dict:
    workout_repo = SqlWorkoutRepo(session)
    nutrition_repo = SqlNutritionRepo(session)
    sets = await workout_repo.list_sets_for_user(user_id, datetime.now(timezone.utc).replace(hour=0, minute=0, second=0))
    meals = await nutrition_repo.list_entries(user_id, date.today())
    return {"sets_today": len(sets), "meals_today": len(meals)}
