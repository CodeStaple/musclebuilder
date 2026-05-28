from __future__ import annotations

import uuid
from datetime import date, datetime, timezone
from uuid import UUID

from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.outbound.db.models import (
    GoalModel,
    GymProfileModel,
    SetLogModel,
    UserModel,
    WorkoutSessionModel,
)
from musclebuilder.domain.schedule import ScheduleEntry, WeekPlan
from musclebuilder.domain.user import Goal, GymProfile, User
from musclebuilder.domain.workout import SetLog, WorkoutSession

pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")


class SqlUserRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, email: str, password_hash: str, name: str) -> User:
        m = UserModel(email=email, password_hash=password_hash, name=name)
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return User(id=m.id, email=m.email, name=m.name)

    async def get_by_email(self, email: str) -> tuple[User, str] | None:
        r = await self.session.execute(select(UserModel).where(UserModel.email == email))
        m = r.scalar_one_or_none()
        if not m:
            return None
        return User(id=m.id, email=m.email, name=m.name, sex=m.sex, units=m.units), m.password_hash

    async def get_by_id(self, user_id: UUID) -> User | None:
        r = await self.session.execute(select(UserModel).where(UserModel.id == user_id))
        m = r.scalar_one_or_none()
        if not m:
            return None
        return User(id=m.id, email=m.email, name=m.name, sex=m.sex, units=m.units, locale=m.locale)

    async def update(self, user_id: UUID, **fields) -> User:
        r = await self.session.execute(select(UserModel).where(UserModel.id == user_id))
        m = r.scalar_one()
        for k, v in fields.items():
            if hasattr(m, k):
                setattr(m, k, v)
        await self.session.commit()
        await self.session.refresh(m)
        return User(id=m.id, email=m.email, name=m.name, sex=m.sex, units=m.units)

    async def soft_delete(self, user_id: UUID) -> None:
        r = await self.session.execute(select(UserModel).where(UserModel.id == user_id))
        m = r.scalar_one()
        m.deleted_at = datetime.now(timezone.utc)
        await self.session.commit()

    async def get_goal(self, user_id: UUID) -> Goal | None:
        r = await self.session.execute(select(GoalModel).where(GoalModel.user_id == user_id, GoalModel.active))
        m = r.scalar_one_or_none()
        if not m:
            return None
        from musclebuilder.domain.user import GoalType
        return Goal(id=m.id, user_id=m.user_id, type=GoalType(m.type), weekly_volume_targets=m.weekly_volume_targets)

    async def set_goal(self, goal: Goal) -> Goal:
        m = GoalModel(user_id=goal.user_id, type=goal.type.value, weekly_volume_targets=goal.weekly_volume_targets)
        self.session.add(m)
        await self.session.commit()
        return goal

    async def get_gym_profile(self, user_id: UUID) -> GymProfile | None:
        r = await self.session.execute(select(GymProfileModel).where(GymProfileModel.user_id == user_id))
        m = r.scalar_one_or_none()
        if not m:
            return None
        return GymProfile(id=m.id, user_id=m.user_id, available_equipment_ids=tuple(m.available_equipment_ids or []))

    async def set_gym_profile(self, profile: GymProfile) -> GymProfile:
        r = await self.session.execute(select(GymProfileModel).where(GymProfileModel.user_id == profile.user_id))
        m = r.scalar_one_or_none()
        if m:
            m.available_equipment_ids = list(profile.available_equipment_ids)
        else:
            m = GymProfileModel(user_id=profile.user_id, available_equipment_ids=list(profile.available_equipment_ids))
            self.session.add(m)
        await self.session.commit()
        return profile


class SqlWorkoutRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_session(self, session: WorkoutSession) -> WorkoutSession:
        m = WorkoutSessionModel(user_id=session.user_id, started_at=session.started_at, source=session.source)
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return WorkoutSession(id=m.id, user_id=m.user_id, started_at=m.started_at, source=m.source)

    async def add_set(self, session_id: UUID, set_log: SetLog) -> SetLog:
        m = SetLogModel(
            session_id=session_id,
            exercise_id=set_log.exercise_id,
            set_index=set_log.set_index,
            reps=set_log.reps,
            weight_kg=set_log.weight_kg,
            rpe=set_log.rpe,
            rir=set_log.rir,
            completed_at=set_log.completed_at,
        )
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return SetLog(
            id=m.id, session_id=m.session_id, exercise_id=m.exercise_id, set_index=m.set_index,
            reps=m.reps, weight_kg=m.weight_kg, rpe=m.rpe, completed_at=m.completed_at,
        )

    async def finish_session(self, session_id: UUID, notes: str | None) -> WorkoutSession:
        r = await self.session.execute(select(WorkoutSessionModel).where(WorkoutSessionModel.id == session_id))
        m = r.scalar_one()
        m.finished_at = datetime.now(timezone.utc)
        m.notes = notes
        await self.session.commit()
        return WorkoutSession(id=m.id, user_id=m.user_id, started_at=m.started_at, finished_at=m.finished_at)

    async def list_sessions(self, user_id: UUID, from_dt: datetime, to_dt: datetime) -> list[WorkoutSession]:
        r = await self.session.execute(
            select(WorkoutSessionModel).where(
                WorkoutSessionModel.user_id == user_id,
                WorkoutSessionModel.started_at >= from_dt,
                WorkoutSessionModel.started_at <= to_dt,
            )
        )
        return [WorkoutSession(id=m.id, user_id=m.user_id, started_at=m.started_at, finished_at=m.finished_at) for m in r.scalars()]

    async def get_session(self, session_id: UUID) -> WorkoutSession | None:
        r = await self.session.execute(select(WorkoutSessionModel).where(WorkoutSessionModel.id == session_id))
        m = r.scalar_one_or_none()
        if not m:
            return None
        return WorkoutSession(id=m.id, user_id=m.user_id, started_at=m.started_at, finished_at=m.finished_at)

    async def delete_session(self, session_id: UUID) -> None:
        r = await self.session.execute(select(WorkoutSessionModel).where(WorkoutSessionModel.id == session_id))
        m = r.scalar_one()
        await self.session.delete(m)
        await self.session.commit()

    async def get_stimulus_events(self, user_id: UUID, from_dt: datetime) -> list[tuple]:
        from musclebuilder.adapters.outbound.db.models import ExerciseModel
        q = (
            select(SetLogModel, WorkoutSessionModel, ExerciseModel)
            .join(WorkoutSessionModel, SetLogModel.session_id == WorkoutSessionModel.id)
            .join(ExerciseModel, SetLogModel.exercise_id == ExerciseModel.id)
            .where(WorkoutSessionModel.user_id == user_id, SetLogModel.completed_at >= from_dt)
        )
        r = await self.session.execute(q)
        from musclebuilder.application.workout_to_stimulus import set_log_to_muscle_stimulus
        from musclebuilder.domain.workout import Exercise
        events = []
        for sl, ws, ex in r.all():
            exercise = Exercise(
                id=ex.id, name=ex.name, primary_muscles=ex.primary_muscles,
                secondary_muscles=ex.secondary_muscles, equipment_ids=tuple(ex.equipment_ids or []),
            )
            set_log = SetLog(
                exercise_id=sl.exercise_id, set_index=sl.set_index, reps=sl.reps,
                weight_kg=sl.weight_kg, rpe=sl.rpe, completed_at=sl.completed_at,
            )
            stimulus = set_log_to_muscle_stimulus(set_log, exercise)
            events.append((sl.completed_at, ex.name, ex.id, sl.set_index, stimulus))
        return events
