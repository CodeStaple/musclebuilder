from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.outbound.db.models import (
    ChatMessageModel,
    ChatSessionModel,
    GoalModel,
    GymProfileModel,
    HydrationLogModel,
    NutritionEntryModel,
    SetLogModel,
    UserModel,
    WorkoutSessionModel,
)
from musclebuilder.domain.nutrition import HydrationLog, NutritionEntry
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

    async def list_sets_for_user(self, user_id: UUID, from_dt: datetime) -> list[dict]:
        q = (
            select(SetLogModel, WorkoutSessionModel)
            .join(WorkoutSessionModel, SetLogModel.session_id == WorkoutSessionModel.id)
            .where(WorkoutSessionModel.user_id == user_id, SetLogModel.completed_at >= from_dt)
            .order_by(SetLogModel.completed_at.desc())
        )
        r = await self.session.execute(q)
        return [
            {
                "exercise_id": sl.exercise_id,
                "reps": sl.reps,
                "weight_kg": sl.weight_kg,
                "rpe": sl.rpe,
                "completed_at": sl.completed_at,
                "session_id": str(sl.session_id),
            }
            for sl, _ in r.all()
        ]

    async def list_sets_for_session(self, session_id: UUID) -> list[SetLog]:
        r = await self.session.execute(
            select(SetLogModel).where(SetLogModel.session_id == session_id).order_by(SetLogModel.set_index)
        )
        return [
            SetLog(
                id=m.id, session_id=m.session_id, exercise_id=m.exercise_id, set_index=m.set_index,
                reps=m.reps, weight_kg=m.weight_kg, rpe=m.rpe, completed_at=m.completed_at,
            )
            for m in r.scalars()
        ]

    async def update_set(self, session_id: UUID, set_index: int, **fields) -> SetLog | None:
        r = await self.session.execute(
            select(SetLogModel).where(SetLogModel.session_id == session_id, SetLogModel.set_index == set_index)
        )
        m = r.scalar_one_or_none()
        if not m:
            return None
        for k, v in fields.items():
            if hasattr(m, k) and v is not None:
                setattr(m, k, v)
        await self.session.commit()
        await self.session.refresh(m)
        return SetLog(
            id=m.id, session_id=m.session_id, exercise_id=m.exercise_id, set_index=m.set_index,
            reps=m.reps, weight_kg=m.weight_kg, rpe=m.rpe, completed_at=m.completed_at,
        )

    async def delete_set(self, session_id: UUID, set_index: int) -> bool:
        r = await self.session.execute(
            select(SetLogModel).where(SetLogModel.session_id == session_id, SetLogModel.set_index == set_index)
        )
        m = r.scalar_one_or_none()
        if not m:
            return False
        await self.session.delete(m)
        await self.session.commit()
        return True

    async def recent_exercise_ids(self, user_id: UUID, limit: int = 10) -> list[str]:
        sets = await self.list_sets_for_user(user_id, datetime.now(timezone.utc) - timedelta(days=30))
        seen: list[str] = []
        for s in sets:
            eid = s["exercise_id"]
            if eid not in seen:
                seen.append(eid)
            if len(seen) >= limit:
                break
        return seen

    async def last_sets_for_exercise(
        self, user_id: UUID, exercise_id: str, limit: int = 3
    ) -> list[dict]:
        q = (
            select(SetLogModel)
            .join(WorkoutSessionModel, SetLogModel.session_id == WorkoutSessionModel.id)
            .where(
                WorkoutSessionModel.user_id == user_id,
                SetLogModel.exercise_id == exercise_id,
            )
            .order_by(SetLogModel.completed_at.desc())
            .limit(limit)
        )
        r = await self.session.execute(q)
        return [
            {
                "reps": sl.reps,
                "weight_kg": sl.weight_kg,
                "rpe": sl.rpe,
                "completed_at": sl.completed_at.isoformat(),
            }
            for sl in r.scalars()
        ]


class SqlNutritionRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def log_entry(self, entry: NutritionEntry) -> NutritionEntry:
        m = NutritionEntryModel(
            user_id=entry.user_id,
            food_item_id=entry.food_item_id,
            grams=entry.grams,
            logged_at=entry.logged_at,
            source=entry.source,
            image_url=entry.image_url,
        )
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return NutritionEntry(
            id=m.id, user_id=m.user_id, food_item_id=m.food_item_id, grams=m.grams,
            logged_at=m.logged_at, source=m.source, image_url=m.image_url,
        )

    async def list_entries(self, user_id: UUID, day: date) -> list[NutritionEntry]:
        start = datetime.combine(day, datetime.min.time()).replace(tzinfo=timezone.utc)
        end = start + timedelta(days=1)
        r = await self.session.execute(
            select(NutritionEntryModel).where(
                NutritionEntryModel.user_id == user_id,
                NutritionEntryModel.logged_at >= start,
                NutritionEntryModel.logged_at < end,
            )
        )
        return [
            NutritionEntry(
                id=m.id, user_id=m.user_id, food_item_id=m.food_item_id, grams=m.grams,
                logged_at=m.logged_at, source=m.source,
            )
            for m in r.scalars()
        ]

    async def delete_entry(self, entry_id: UUID, user_id: UUID) -> bool:
        r = await self.session.execute(
            select(NutritionEntryModel).where(NutritionEntryModel.id == entry_id, NutritionEntryModel.user_id == user_id)
        )
        m = r.scalar_one_or_none()
        if not m:
            return False
        await self.session.delete(m)
        await self.session.commit()
        return True

    async def update_entry(self, entry_id: UUID, user_id: UUID, grams: float) -> NutritionEntry | None:
        r = await self.session.execute(
            select(NutritionEntryModel).where(NutritionEntryModel.id == entry_id, NutritionEntryModel.user_id == user_id)
        )
        m = r.scalar_one_or_none()
        if not m:
            return None
        m.grams = grams
        await self.session.commit()
        await self.session.refresh(m)
        return NutritionEntry(
            id=m.id, user_id=m.user_id, food_item_id=m.food_item_id, grams=m.grams, logged_at=m.logged_at, source=m.source,
        )

    async def log_hydration(self, log: HydrationLog) -> HydrationLog:
        m = HydrationLogModel(user_id=log.user_id, ml=log.ml, logged_at=log.logged_at)
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return HydrationLog(id=m.id, user_id=m.user_id, ml=m.ml, logged_at=m.logged_at)

    async def list_hydration(self, user_id: UUID, day: date) -> list[HydrationLog]:
        start = datetime.combine(day, datetime.min.time()).replace(tzinfo=timezone.utc)
        end = start + timedelta(days=1)
        r = await self.session.execute(
            select(HydrationLogModel).where(
                HydrationLogModel.user_id == user_id,
                HydrationLogModel.logged_at >= start,
                HydrationLogModel.logged_at < end,
            )
        )
        return [HydrationLog(id=m.id, user_id=m.user_id, ml=m.ml, logged_at=m.logged_at) for m in r.scalars()]

    async def delete_last_hydration(self, user_id: UUID, day: date) -> bool:
        logs = await self.list_hydration(user_id, day)
        if not logs:
            return False
        last = max(logs, key=lambda x: x.logged_at)
        r = await self.session.execute(select(HydrationLogModel).where(HydrationLogModel.id == last.id))
        m = r.scalar_one_or_none()
        if not m:
            return False
        await self.session.delete(m)
        await self.session.commit()
        return True


class SqlChatRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_session(self, user_id: UUID) -> UUID:
        m = ChatSessionModel(user_id=user_id)
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return m.id

    async def add_message(self, session_id: UUID, role: str, content: str, **kwargs) -> None:
        m = ChatMessageModel(
            session_id=session_id,
            role=role,
            content=content,
            reasoning=kwargs.get("reasoning"),
            tool_calls=kwargs.get("tool_calls"),
            tokens_in=kwargs.get("tokens_in"),
            tokens_out=kwargs.get("tokens_out"),
        )
        self.session.add(m)
        await self.session.commit()

    async def list_messages(self, session_id: UUID, cursor: str | None, limit: int) -> tuple[list, str | None]:
        r = await self.session.execute(
            select(ChatMessageModel)
            .where(ChatMessageModel.session_id == session_id)
            .order_by(ChatMessageModel.created_at)
            .limit(limit)
        )
        msgs = [
            {"role": m.role, "content": m.content, "reasoning": m.reasoning, "tool_calls": m.tool_calls}
            for m in r.scalars()
        ]
        return msgs, None

    async def list_sessions(self, user_id: UUID) -> list[dict]:
        r = await self.session.execute(
            select(ChatSessionModel).where(ChatSessionModel.user_id == user_id).order_by(ChatSessionModel.created_at.desc())
        )
        return [{"id": str(m.id), "summary": m.summary, "created_at": m.created_at.isoformat()} for m in r.scalars()]

    async def delete_session(self, session_id: UUID) -> None:
        await self.session.execute(ChatMessageModel.__table__.delete().where(ChatMessageModel.session_id == session_id))
        r = await self.session.execute(select(ChatSessionModel).where(ChatSessionModel.id == session_id))
        m = r.scalar_one_or_none()
        if m:
            await self.session.delete(m)
        await self.session.commit()
