"""External CRUD API (``/v1``).

A stable, third-party-facing surface authenticated by personal API tokens
(``Authorization: Bearer mb_...``), distinct from the first-party Auth0 flow.
Endpoints are deliberately plain CRUD over the user's own data.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.api_token import get_api_token_user_id
from musclebuilder.adapters.outbound.db.repositories import (
    SqlNutritionRepo,
    SqlPRRepo,
    SqlWorkoutRepo,
)
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.domain.nutrition import NutritionEntry
from musclebuilder.domain.progress import PR
from musclebuilder.domain.workout import SetLog, WorkoutSession

router = APIRouter(prefix="/v1", tags=["external-api"])


# --------------------------------------------------------------------------- #
# Workouts
# --------------------------------------------------------------------------- #
class WorkoutCreate(BaseModel):
    started_at: datetime | None = None
    source: str = "manual"


class SetCreate(BaseModel):
    exercise_id: str
    set_index: int
    reps: int = Field(ge=0)
    weight_kg: float = Field(ge=0)
    rpe: float | None = Field(default=None, ge=1, le=10)
    completed_at: datetime | None = None


@router.get("/workouts")
async def list_workouts(
    days: int = Query(default=30, ge=1, le=400),
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    now = datetime.now(timezone.utc)
    sessions = await SqlWorkoutRepo(session).list_sessions(user_id, now - timedelta(days=days), now)
    return [s.model_dump(mode="json") for s in sessions]


@router.post("/workouts", status_code=201)
async def create_workout(
    body: WorkoutCreate,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    created = await repo.create_session(
        WorkoutSession(
            user_id=user_id,
            started_at=body.started_at or datetime.now(timezone.utc),
            source=body.source if body.source in ("manual", "template", "apple_health") else "manual",
        )
    )
    return created.model_dump(mode="json")


async def _owned_session(repo: SqlWorkoutRepo, session_id: UUID, user_id: UUID) -> WorkoutSession:
    sess = await repo.get_session(session_id)
    if not sess or sess.user_id != user_id:
        raise HTTPException(404, "Workout not found")
    return sess


@router.get("/workouts/{session_id}")
async def get_workout(
    session_id: UUID,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    sess = await _owned_session(repo, session_id, user_id)
    sets = await repo.list_sets_for_session(session_id)
    return {**sess.model_dump(mode="json"), "sets": [s.model_dump(mode="json") for s in sets]}


@router.delete("/workouts/{session_id}", status_code=204)
async def delete_workout(
    session_id: UUID,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    await _owned_session(repo, session_id, user_id)
    await repo.delete_session(session_id)
    return None


@router.post("/workouts/{session_id}/sets", status_code=201)
async def add_set(
    session_id: UUID,
    body: SetCreate,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    await _owned_session(repo, session_id, user_id)
    created = await repo.add_set(
        session_id,
        SetLog(
            exercise_id=body.exercise_id,
            set_index=body.set_index,
            reps=body.reps,
            weight_kg=body.weight_kg,
            rpe=body.rpe,
            completed_at=body.completed_at or datetime.now(timezone.utc),
        ),
    )
    return created.model_dump(mode="json")


# --------------------------------------------------------------------------- #
# Personal records
# --------------------------------------------------------------------------- #
class PRCreate(BaseModel):
    exercise_id: str
    weight_kg: float = Field(ge=0)
    reps: int = Field(ge=1)
    e1rm: float = Field(ge=0)
    achieved_at: datetime | None = None


@router.get("/prs")
async def list_prs(
    exercise_id: str | None = None,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    prs = await SqlPRRepo(session).list(user_id, exercise_id)
    return [p.model_dump(mode="json") for p in prs]


@router.post("/prs", status_code=201)
async def create_pr(
    body: PRCreate,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    created = await SqlPRRepo(session).add(
        PR(
            user_id=user_id,
            exercise_id=body.exercise_id,
            weight_kg=body.weight_kg,
            reps=body.reps,
            e1rm=body.e1rm,
            achieved_at=body.achieved_at or datetime.now(timezone.utc),
        )
    )
    return created.model_dump(mode="json")


# --------------------------------------------------------------------------- #
# Nutrition
# --------------------------------------------------------------------------- #
class NutritionCreate(BaseModel):
    food_item_id: str
    grams: float = Field(gt=0)
    logged_at: datetime | None = None


@router.get("/nutrition")
async def list_nutrition(
    day: date | None = None,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    target = day or datetime.now(timezone.utc).date()
    entries = await SqlNutritionRepo(session).list_entries(user_id, target)
    return [e.model_dump(mode="json") for e in entries]


@router.post("/nutrition", status_code=201)
async def create_nutrition(
    body: NutritionCreate,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    created = await SqlNutritionRepo(session).log_entry(
        NutritionEntry(
            user_id=user_id,
            food_item_id=body.food_item_id,
            grams=body.grams,
            logged_at=body.logged_at or datetime.now(timezone.utc),
        )
    )
    return created.model_dump(mode="json")


@router.delete("/nutrition/{entry_id}", status_code=204)
async def delete_nutrition(
    entry_id: UUID,
    user_id: UUID = Depends(get_api_token_user_id),
    session: AsyncSession = Depends(get_session),
):
    ok = await SqlNutritionRepo(session).delete_entry(entry_id, user_id)
    if not ok:
        raise HTTPException(404, "Entry not found")
    return None
