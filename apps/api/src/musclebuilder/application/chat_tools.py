from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.application import catalogs
from musclebuilder.application.day_suggester import suggest_day
from musclebuilder.adapters.outbound.db.repositories import (
    SqlHealthRepo,
    SqlMoodRepo,
    SqlNutritionRepo,
    SqlUserRepo,
    SqlWorkoutRepo,
)
from musclebuilder.application.heatmap_compute import compute_current_heatmap
from musclebuilder.application.progression import suggest_progression
from musclebuilder.application.readiness import compute_readiness
from musclebuilder.domain.nutrition import NutritionEntry
from musclebuilder.domain.recovery import MoodCheckin
from musclebuilder.domain.user import Goal, GoalType, GymProfile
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
        if name == "suggest_next_set":
            return await _suggest_next_set(user_id, session, args.get("exercise_id", ""))
        if name == "suggest_day_workout":
            return await _suggest_day(user_id, session)
        if name == "get_recovery_tip":
            return _recovery_tip(args.get("muscle_group", "chest"))
        if name == "get_today_log":
            return await _get_today_log(user_id, session)
        # ── onboarding / setup ──
        if name == "list_setup_options":
            return _list_setup_options()
        if name == "get_onboarding_status":
            return await _onboarding_status(user_id, session)
        if name == "update_profile":
            return await _update_profile(user_id, session, args)
        if name == "set_goal":
            return await _set_goal(user_id, session, args)
        if name == "set_gym_preset":
            return await _set_gym_preset(user_id, session, args)
        if name == "apply_schedule_template":
            return await _apply_schedule_template(user_id, session, args)
        if name == "log_checkin":
            return await _log_checkin(user_id, session, args)
        if name == "finish_onboarding":
            return await _finish_onboarding(user_id, session)
        return {"error": f"Unknown tool: {name}"}
    except Exception as e:
        return {"error": str(e), "tool": name}


async def _get_heatmap(user_id: UUID, session: AsyncSession, view: str) -> dict:
    repo = SqlWorkoutRepo(session)
    events = await repo.get_stimulus_events(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    heat_events = [(ts, stim) for ts, _n, _e, _i, stim in events]
    heatmap = compute_current_heatmap(heat_events, datetime.now(timezone.utc))
    # HeatValue is a float subclass — the value is the heat magnitude (0..1+).
    return {k: round(float(v), 3) for k, v in heatmap.items()}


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


async def _suggest_next_set(user_id: UUID, session: AsyncSession, exercise_id: str) -> dict:
    ex = catalogs.get_exercise_enriched(exercise_id)
    if not ex:
        return {"error": "Exercise not found"}
    repo = SqlWorkoutRepo(session)
    # Pull recent history for this lift and run the real progression engine.
    history = await repo.last_sets_for_exercise(user_id, exercise_id, limit=12)
    default_reps = ex.get("default_reps", 8)
    prog = suggest_progression(
        history, exercise_id=exercise_id, rep_low=default_reps, rep_high=default_reps + 4
    )
    suggested = {
        "reps": prog["reps"],
        "weight_kg": prog["weight_kg"],
        "rpe": prog["rpe_target"],
    }
    # Cold start: no history -> fall back to a catalog default weight.
    if suggested["weight_kg"] is None:
        suggested["weight_kg"] = float(ex.get("default_weight_kg") or 40.0)
    return {
        "exercise_id": exercise_id,
        "name": ex.get("name", exercise_id),
        "suggested": suggested,
        "scheme": prog["scheme"],
        "rationale": prog["rationale"],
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
    heatmap = {k: float(v) for k, v in heatmap_vals.items()}
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    r = await session.execute(
        select(ScheduleEntryModel).where(ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == week_start)
    )
    week_entries = [{"weekday": m.weekday, "kind": m.kind} for m in r.scalars()]
    readiness = compute_readiness(await SqlHealthRepo(session).readiness_inputs(user_id))
    return suggest_day(
        user_id, today, heatmap, recent, equipment, week_entries, readiness=readiness["score"]
    )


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


# ── Onboarding / setup tools ──

def _list_setup_options() -> dict:
    return {
        "goals": ["hypertrophy", "strength", "cut", "recomp", "maintain"],
        "experience_levels": ["beginner", "intermediate", "advanced"],
        "units": ["kg", "lb"],
        "gym_presets": [
            {"id": p.id, "name": p.name, "equipment_count": len(p.equipment_ids)}
            for p in catalogs.list_equipment_presets()
        ],
        "schedule_templates": [
            {"id": t.id, "name": t.name, "days": len(t.entries)}
            for t in catalogs.list_schedule_templates()
        ],
    }


async def _onboarding_status(user_id: UUID, session: AsyncSession) -> dict:
    from sqlalchemy import select
    from musclebuilder.adapters.outbound.db.models import ScheduleEntryModel

    user_repo = SqlUserRepo(session)
    goal = await user_repo.get_goal(user_id)
    gym = await user_repo.get_gym_profile(user_id)
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    r = await session.execute(
        select(ScheduleEntryModel).where(
            ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == week_start
        )
    )
    has_schedule = len(list(r.scalars())) > 0
    has_checkin = await SqlMoodRepo(session).get(user_id, today) is not None
    has_goal = goal is not None
    # A saved profile counts even when empty (e.g. a bodyweight-only athlete).
    has_gym = gym is not None
    return {
        "has_goal": has_goal,
        "has_gym_profile": has_gym,
        "has_schedule": has_schedule,
        "has_checkin": has_checkin,
        "core_complete": has_goal and has_gym,
    }


async def _update_profile(user_id: UUID, session: AsyncSession, args: dict) -> dict:
    fields = {
        k: v
        for k, v in {
            "name": args.get("name"),
            "units": args.get("units"),
            "timezone": args.get("timezone"),
            "experience": args.get("experience"),
        }.items()
        if v is not None
    }
    if not fields:
        return {"error": "No profile fields provided"}
    if "units" in fields and fields["units"] not in ("kg", "lb"):
        return {"error": "units must be 'kg' or 'lb'"}
    user = await SqlUserRepo(session).update(user_id, **fields)
    return {"updated": True, "profile": {"name": user.name, "units": user.units}}


async def _set_goal(user_id: UUID, session: AsyncSession, args: dict) -> dict:
    raw = (args.get("type") or "").lower()
    try:
        goal_type = GoalType(raw)
    except ValueError:
        return {"error": f"Unknown goal '{raw}'", "valid": [g.value for g in GoalType]}
    await SqlUserRepo(session).set_goal(Goal(user_id=user_id, type=goal_type))
    return {"set": True, "goal": goal_type.value}


async def _set_gym_preset(user_id: UUID, session: AsyncSession, args: dict) -> dict:
    preset = catalogs.get_equipment_preset(args.get("preset_id", ""))
    if not preset:
        return {
            "error": "Unknown preset",
            "valid": [p.id for p in catalogs.list_equipment_presets()],
        }
    await SqlUserRepo(session).set_gym_profile(
        GymProfile(user_id=user_id, available_equipment_ids=preset.equipment_ids)
    )
    return {"set": True, "preset": preset.name, "equipment_count": len(preset.equipment_ids)}


async def _apply_schedule_template(user_id: UUID, session: AsyncSession, args: dict) -> dict:
    from musclebuilder.adapters.outbound.db.models import ScheduleEntryModel

    tpl = catalogs.get_schedule_template(args.get("template_id", ""))
    if not tpl:
        return {
            "error": "Unknown template",
            "valid": [t.id for t in catalogs.list_schedule_templates()],
        }
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    # Onboarding overwrites the current week so re-applying is idempotent.
    await session.execute(
        ScheduleEntryModel.__table__.delete().where(
            ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == week_start
        )
    )
    for e in tpl.entries:
        session.add(
            ScheduleEntryModel(
                user_id=user_id,
                weekday=e.weekday,
                time_slot="09:00",
                kind=e.kind,
                template_id=tpl.id,
                exercises=list(e.exercises),
                week_start=week_start,
            )
        )
    await session.commit()
    return {"applied": True, "template": tpl.name, "days": len(tpl.entries)}


async def _log_checkin(user_id: UUID, session: AsyncSession, args: dict) -> dict:
    checkin = MoodCheckin(
        user_id=user_id,
        energy=int(args.get("energy", 7)),
        sleep_hours=float(args.get("sleep_hours", 8)),
        mood=int(args.get("mood", 7)),
        soreness={},
        logged_at=datetime.now(timezone.utc),
    )
    saved = await SqlMoodRepo(session).add(checkin)
    readiness = compute_readiness(await SqlHealthRepo(session).readiness_inputs(user_id))
    return {"logged": True, "checkin_id": str(saved.id), "readiness": readiness}


async def _finish_onboarding(user_id: UUID, session: AsyncSession) -> dict:
    status = await _onboarding_status(user_id, session)
    user_repo = SqlUserRepo(session)
    goal = await user_repo.get_goal(user_id)
    gym = await user_repo.get_gym_profile(user_id)
    return {
        "done": True,
        "summary": {
            "goal": goal.type.value if goal else None,
            "equipment_count": len(gym.available_equipment_ids) if gym else 0,
            "schedule": status["has_schedule"],
            "checkin": status["has_checkin"],
        },
    }
