from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlPRRepo, SqlUserRepo, SqlWorkoutRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application import catalogs
from musclebuilder.application.analytics import (
    count_sets_by_muscle,
    e1rm_series,
    muscle_balance,
)
from musclebuilder.application.weekly_volume import weekly_volume_per_muscle
from musclebuilder.domain.user import GoalType

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _primary_muscles(exercise_id: str) -> list[str]:
    ex = catalogs.get_exercise_enriched(exercise_id) or {}
    return list((ex.get("primary_muscles") or {}).keys())


@router.get("/volume")
async def volume(
    days: int = 7,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Weekly working-set volume per muscle vs. goal-based target range."""
    repo = SqlWorkoutRepo(session)
    since = datetime.now(timezone.utc) - timedelta(days=days)
    sets = await repo.list_sets_for_user(user_id, since)
    counts = count_sets_by_muscle(sets, _primary_muscles)

    goal = await SqlUserRepo(session).get_goal(user_id)
    goal_type = goal.type if goal else GoalType.HYPERTROPHY
    custom = goal.weekly_volume_targets if goal else None
    return {
        "days": days,
        "goal_type": goal_type.value,
        "per_muscle": weekly_volume_per_muscle(counts, goal_type, custom or None),
        "total_sets": sum(counts.values()),
    }


@router.get("/prs")
async def prs(
    exercise_id: str | None = None,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    pr_repo = SqlPRRepo(session)
    rows = await pr_repo.list(user_id, exercise_id)
    return [
        {
            "exercise_id": p.exercise_id,
            "name": (catalogs.get_exercise_enriched(p.exercise_id) or {}).get("name", p.exercise_id),
            "weight_kg": p.weight_kg,
            "reps": p.reps,
            "e1rm": p.e1rm,
            "achieved_at": p.achieved_at.isoformat(),
        }
        for p in rows
    ]


@router.get("/e1rm/{exercise_id}")
async def e1rm(
    exercise_id: str,
    days: int = 180,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    since = datetime.now(timezone.utc) - timedelta(days=days)
    sets = await repo.list_sets_for_user(user_id, since)
    for_ex = [s for s in sets if s["exercise_id"] == exercise_id]
    return {
        "exercise_id": exercise_id,
        "name": (catalogs.get_exercise_enriched(exercise_id) or {}).get("name", exercise_id),
        "series": e1rm_series(for_ex),
    }


@router.get("/muscle-balance")
async def muscle_balance_endpoint(
    days: int = 28,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    since = datetime.now(timezone.utc) - timedelta(days=days)
    sets = await repo.list_sets_for_user(user_id, since)
    counts = count_sets_by_muscle(sets, _primary_muscles)
    return {"days": days, **muscle_balance(counts)}
