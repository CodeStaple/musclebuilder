from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from datetime import timezone as dt_timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.outbound.db.models import (
    ApiTokenModel,
    ChatMessageModel,
    ChatSessionModel,
    ExternalStimulusModel,
    GoalModel,
    GymProfileModel,
    HealthSampleModel,
    HydrationLogModel,
    MoodCheckinModel,
    NewsletterPrefsModel,
    NewsletterSendModel,
    NutritionEntryModel,
    PRModel,
    SetLogModel,
    UserModel,
    WorkoutSessionModel,
)
from musclebuilder.domain.api_token import ApiToken
from musclebuilder.domain.newsletter import NewsletterPrefs
from musclebuilder.domain.nutrition import HydrationLog, NutritionEntry
from musclebuilder.domain.progress import PR
from musclebuilder.domain.recovery import MoodCheckin
from musclebuilder.domain.user import Goal, GymProfile, User
from musclebuilder.domain.workout import SetLog, WorkoutSession


class SqlUserRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, email: str, password_hash: str, name: str) -> User:
        m = UserModel(email=email, password_hash=password_hash, name=name)
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return User(id=m.id, email=m.email, name=m.name)

    async def get_by_email(self, email: str) -> tuple[User, str | None] | None:
        r = await self.session.execute(select(UserModel).where(UserModel.email == email))
        m = r.scalar_one_or_none()
        if not m:
            return None
        return User(id=m.id, email=m.email, name=m.name, sex=m.sex, units=m.units), m.password_hash

    async def get_by_auth0_sub(self, auth0_sub: str) -> User | None:
        r = await self.session.execute(select(UserModel).where(UserModel.auth0_sub == auth0_sub))
        m = r.scalar_one_or_none()
        if not m:
            return None
        return User(id=m.id, email=m.email, name=m.name, sex=m.sex, units=m.units, locale=m.locale)

    async def create_from_auth0(self, *, auth0_sub: str, email: str, name: str) -> User:
        m = UserModel(auth0_sub=auth0_sub, email=email, name=name, password_hash=None)
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return User(id=m.id, email=m.email, name=m.name)

    async def link_auth0(self, user_id: UUID, auth0_sub: str) -> User:
        r = await self.session.execute(select(UserModel).where(UserModel.id == user_id))
        m = r.scalar_one()
        m.auth0_sub = auth0_sub
        await self.session.commit()
        await self.session.refresh(m)
        return User(id=m.id, email=m.email, name=m.name, sex=m.sex, units=m.units, locale=m.locale)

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

    async def get_groq_api_key(self, user_id: UUID) -> str | None:
        """The user's personal (BYOK) Groq key, or None if they haven't set one."""
        r = await self.session.execute(select(UserModel.groq_api_key).where(UserModel.id == user_id))
        key = r.scalar_one_or_none()
        return key or None

    async def set_groq_api_key(self, user_id: UUID, key: str | None) -> None:
        """Store (or clear, when ``key`` is falsy) the user's BYOK Groq key."""
        r = await self.session.execute(select(UserModel).where(UserModel.id == user_id))
        m = r.scalar_one()
        m.groq_api_key = (key.strip() or None) if key else None
        await self.session.commit()

    async def get_goal(self, user_id: UUID) -> Goal | None:
        r = await self.session.execute(select(GoalModel).where(GoalModel.user_id == user_id, GoalModel.active))
        m = r.scalar_one_or_none()
        if not m:
            return None
        from musclebuilder.domain.user import GoalType
        return Goal(id=m.id, user_id=m.user_id, type=GoalType(m.type), weekly_volume_targets=m.weekly_volume_targets)

    async def set_goal(self, goal: Goal) -> Goal:
        # Idempotent: update the active goal in place (and demote any extras) so
        # repeated calls don't accumulate duplicate active goal rows.
        r = await self.session.execute(
            select(GoalModel).where(GoalModel.user_id == goal.user_id, GoalModel.active)
        )
        existing = list(r.scalars())
        if existing:
            primary, *extras = existing
            primary.type = goal.type.value
            primary.weekly_volume_targets = goal.weekly_volume_targets
            primary.calorie_offset = goal.calorie_offset
            primary.protein_g_per_kg = goal.protein_g_per_kg
            for extra in extras:
                extra.active = False
            await self.session.commit()
            return goal
        m = GoalModel(
            user_id=goal.user_id,
            type=goal.type.value,
            weekly_volume_targets=goal.weekly_volume_targets,
            calorie_offset=goal.calorie_offset,
            protein_g_per_kg=goal.protein_g_per_kg,
        )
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

        # Per-lift e1RM so stimulus is normalized to the user's actual strength
        # (previously hardcoded to 100, making heavy and light lifters identical).
        pr_repo = SqlPRRepo(self.session)
        e1rm_by_ex = await pr_repo.best_e1rm_by_exercise(user_id)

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
            e1rm = e1rm_by_ex.get(sl.exercise_id, 100.0)
            stimulus = set_log_to_muscle_stimulus(set_log, exercise, e1rm=e1rm)
            events.append((sl.completed_at, ex.name, ex.id, sl.set_index, stimulus))

        # Merge external (e.g. HealthKit workout) stimulus so cardio/strength
        # done outside the app still contributes to the recovery model.
        ext = await self.session.execute(
            select(ExternalStimulusModel).where(
                ExternalStimulusModel.user_id == user_id,
                ExternalStimulusModel.recorded_at >= from_dt,
            )
        )
        for row in ext.scalars():
            events.append(
                (row.recorded_at, row.activity or "Activity", "external", 0, dict(row.stimulus or {}))
            )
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


class SqlPRRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def add(self, pr: PR) -> PR:
        m = PRModel(
            user_id=pr.user_id,
            exercise_id=pr.exercise_id,
            weight_kg=pr.weight_kg,
            reps=pr.reps,
            e1rm=pr.e1rm,
            achieved_at=pr.achieved_at,
        )
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return PR(
            id=m.id, user_id=m.user_id, exercise_id=m.exercise_id, weight_kg=m.weight_kg,
            reps=m.reps, e1rm=m.e1rm, achieved_at=m.achieved_at,
        )

    async def list(self, user_id: UUID, exercise_id: str | None = None) -> list[PR]:
        q = select(PRModel).where(PRModel.user_id == user_id)
        if exercise_id:
            q = q.where(PRModel.exercise_id == exercise_id)
        q = q.order_by(PRModel.achieved_at.desc())
        r = await self.session.execute(q)
        return [
            PR(
                id=m.id, user_id=m.user_id, exercise_id=m.exercise_id, weight_kg=m.weight_kg,
                reps=m.reps, e1rm=m.e1rm, achieved_at=m.achieved_at,
            )
            for m in r.scalars()
        ]

    async def get_best(self, user_id: UUID, exercise_id: str) -> PR | None:
        q = (
            select(PRModel)
            .where(PRModel.user_id == user_id, PRModel.exercise_id == exercise_id)
            .order_by(PRModel.e1rm.desc())
            .limit(1)
        )
        r = await self.session.execute(q)
        m = r.scalar_one_or_none()
        if not m:
            return None
        return PR(
            id=m.id, user_id=m.user_id, exercise_id=m.exercise_id, weight_kg=m.weight_kg,
            reps=m.reps, e1rm=m.e1rm, achieved_at=m.achieved_at,
        )

    async def best_e1rm_by_exercise(self, user_id: UUID) -> dict[str, float]:
        q = (
            select(PRModel.exercise_id, func.max(PRModel.e1rm))
            .where(PRModel.user_id == user_id)
            .group_by(PRModel.exercise_id)
        )
        r = await self.session.execute(q)
        return {row[0]: row[1] for row in r.all()}


class SqlMoodRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def add(self, checkin: MoodCheckin) -> MoodCheckin:
        m = MoodCheckinModel(
            user_id=checkin.user_id,
            energy=checkin.energy,
            sleep_hours=checkin.sleep_hours,
            soreness=dict(checkin.soreness or {}),
            mood=checkin.mood,
            logged_at=checkin.logged_at,
        )
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return self._to_domain(m)

    async def get(self, user_id: UUID, day: date) -> MoodCheckin | None:
        start = datetime.combine(day, datetime.min.time()).replace(tzinfo=timezone.utc)
        end = start + timedelta(days=1)
        r = await self.session.execute(
            select(MoodCheckinModel)
            .where(
                MoodCheckinModel.user_id == user_id,
                MoodCheckinModel.logged_at >= start,
                MoodCheckinModel.logged_at < end,
            )
            .order_by(MoodCheckinModel.logged_at.desc())
            .limit(1)
        )
        m = r.scalar_one_or_none()
        return self._to_domain(m) if m else None

    async def recent(self, user_id: UUID, since: datetime) -> list[MoodCheckin]:
        r = await self.session.execute(
            select(MoodCheckinModel)
            .where(MoodCheckinModel.user_id == user_id, MoodCheckinModel.logged_at >= since)
            .order_by(MoodCheckinModel.logged_at.desc())
        )
        return [self._to_domain(m) for m in r.scalars()]

    @staticmethod
    def _to_domain(m: MoodCheckinModel) -> MoodCheckin:
        return MoodCheckin(
            id=m.id, user_id=m.user_id, energy=m.energy, sleep_hours=m.sleep_hours,
            soreness=m.soreness or {}, mood=m.mood, logged_at=m.logged_at,
        )


class SqlNotificationDeviceRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def register(
        self,
        user_id: UUID,
        platform: str,
        *,
        endpoint: str | None = None,
        p256dh: str | None = None,
        auth: str | None = None,
        apns_token: str | None = None,
    ) -> UUID:
        from musclebuilder.adapters.outbound.db.models import NotificationDeviceModel

        # Upsert on the natural key (web endpoint or apns token) to avoid dupes.
        existing = None
        if endpoint:
            r = await self.session.execute(
                select(NotificationDeviceModel).where(NotificationDeviceModel.endpoint == endpoint)
            )
            existing = r.scalar_one_or_none()
        elif apns_token:
            r = await self.session.execute(
                select(NotificationDeviceModel).where(NotificationDeviceModel.apns_token == apns_token)
            )
            existing = r.scalar_one_or_none()
        if existing:
            existing.user_id = user_id
            existing.p256dh = p256dh
            existing.auth = auth
            await self.session.commit()
            return existing.id
        m = NotificationDeviceModel(
            user_id=user_id, platform=platform, endpoint=endpoint,
            p256dh=p256dh, auth=auth, apns_token=apns_token,
        )
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return m.id

    async def list_for_user(self, user_id: UUID) -> list[dict]:
        from musclebuilder.adapters.outbound.db.models import NotificationDeviceModel

        r = await self.session.execute(
            select(NotificationDeviceModel).where(NotificationDeviceModel.user_id == user_id)
        )
        out = []
        for m in r.scalars():
            if m.platform == "web" and m.endpoint:
                out.append({"platform": "web", "subscription": {"endpoint": m.endpoint, "keys": {"p256dh": m.p256dh, "auth": m.auth}}})
            elif m.platform == "ios" and m.apns_token:
                out.append({"platform": "ios", "apns_token": m.apns_token})
        return out

    async def delete(self, user_id: UUID, endpoint: str | None, apns_token: str | None) -> bool:
        from musclebuilder.adapters.outbound.db.models import NotificationDeviceModel

        q = select(NotificationDeviceModel).where(NotificationDeviceModel.user_id == user_id)
        if endpoint:
            q = q.where(NotificationDeviceModel.endpoint == endpoint)
        elif apns_token:
            q = q.where(NotificationDeviceModel.apns_token == apns_token)
        else:
            return False
        r = await self.session.execute(q)
        m = r.scalar_one_or_none()
        if not m:
            return False
        await self.session.delete(m)
        await self.session.commit()
        return True


class SqlHealthRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def _avg(self, user_id: UUID, sample_type: str, since: datetime, until: datetime | None = None) -> float | None:
        q = select(func.avg(HealthSampleModel.value)).where(
            HealthSampleModel.user_id == user_id,
            HealthSampleModel.sample_type == sample_type,
            HealthSampleModel.recorded_at >= since,
        )
        if until is not None:
            q = q.where(HealthSampleModel.recorded_at <= until)
        r = await self.session.execute(q)
        v = r.scalar_one_or_none()
        return float(v) if v is not None else None

    async def readiness_inputs(self, user_id: UUID):
        """Gather health + subjective signals into the pure ReadinessInputs."""
        from musclebuilder.application.readiness import ReadinessInputs

        now = datetime.now(timezone.utc)
        recent_since = now - timedelta(days=3)
        baseline_since = now - timedelta(days=30)
        sleep_since = now - timedelta(days=2)

        hrv_recent = await self._avg(user_id, "hrv", recent_since)
        hrv_baseline = await self._avg(user_id, "hrv", baseline_since)
        rhr_recent = await self._avg(user_id, "resting_hr", recent_since)
        rhr_baseline = await self._avg(user_id, "resting_hr", baseline_since)
        sleep_hours = await self._avg(user_id, "sleep_hours", sleep_since)

        mood = await SqlMoodRepo(self.session).get(user_id, now.date())
        energy = mood.energy if mood else None
        soreness_avg = None
        if mood and mood.soreness:
            vals = list(mood.soreness.values())
            soreness_avg = sum(vals) / len(vals) if vals else None

        return ReadinessInputs(
            hrv_recent=hrv_recent,
            hrv_baseline=hrv_baseline,
            resting_hr_recent=rhr_recent,
            resting_hr_baseline=rhr_baseline,
            sleep_hours=sleep_hours,
            energy=energy,
            soreness_avg=soreness_avg,
        )


class SqlNewsletterRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    @staticmethod
    def _to_domain(m: NewsletterPrefsModel) -> NewsletterPrefs:
        return NewsletterPrefs(
            id=m.id,
            user_id=m.user_id,
            enabled=m.enabled,
            send_hour=m.send_hour,
            timezone=m.timezone,
            unsubscribe_token=m.unsubscribe_token,
        )

    async def get_prefs(self, user_id: UUID) -> NewsletterPrefs | None:
        r = await self.session.execute(
            select(NewsletterPrefsModel).where(NewsletterPrefsModel.user_id == user_id)
        )
        m = r.scalar_one_or_none()
        return self._to_domain(m) if m else None

    async def upsert_prefs(
        self,
        user_id: UUID,
        *,
        enabled: bool,
        send_hour: int,
        timezone: str,
    ) -> NewsletterPrefs:
        import secrets as _secrets

        r = await self.session.execute(
            select(NewsletterPrefsModel).where(NewsletterPrefsModel.user_id == user_id)
        )
        m = r.scalar_one_or_none()
        if m:
            m.enabled = enabled
            m.send_hour = send_hour
            m.timezone = timezone
            m.updated_at = datetime.now(dt_timezone.utc)
        else:
            m = NewsletterPrefsModel(
                user_id=user_id,
                enabled=enabled,
                send_hour=send_hour,
                timezone=timezone,
                unsubscribe_token=_secrets.token_urlsafe(32),
            )
            self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return self._to_domain(m)

    async def list_enabled(self) -> list[NewsletterPrefs]:
        r = await self.session.execute(
            select(NewsletterPrefsModel).where(NewsletterPrefsModel.enabled.is_(True))
        )
        return [self._to_domain(m) for m in r.scalars()]

    async def get_by_unsubscribe_token(self, token: str) -> NewsletterPrefs | None:
        r = await self.session.execute(
            select(NewsletterPrefsModel).where(NewsletterPrefsModel.unsubscribe_token == token)
        )
        m = r.scalar_one_or_none()
        return self._to_domain(m) if m else None

    async def disable_by_token(self, token: str) -> bool:
        r = await self.session.execute(
            select(NewsletterPrefsModel).where(NewsletterPrefsModel.unsubscribe_token == token)
        )
        m = r.scalar_one_or_none()
        if not m:
            return False
        m.enabled = False
        m.updated_at = datetime.now(dt_timezone.utc)
        await self.session.commit()
        return True

    async def already_sent(self, user_id: UUID, send_date: date) -> bool:
        r = await self.session.execute(
            select(NewsletterSendModel.id).where(
                NewsletterSendModel.user_id == user_id,
                NewsletterSendModel.send_date == send_date,
            )
        )
        return r.scalar_one_or_none() is not None

    async def mark_sent(self, user_id: UUID, send_date: date) -> None:
        self.session.add(NewsletterSendModel(user_id=user_id, send_date=send_date))
        await self.session.commit()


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
        # Fetch the most recent `limit` messages, then restore chronological order
        # so prompt reconstruction sees recent context (not just the oldest turns).
        r = await self.session.execute(
            select(ChatMessageModel)
            .where(ChatMessageModel.session_id == session_id)
            .order_by(ChatMessageModel.created_at.desc())
            .limit(limit)
        )
        rows = list(r.scalars())
        rows.reverse()
        msgs = [
            {"role": m.role, "content": m.content, "reasoning": m.reasoning, "tool_calls": m.tool_calls}
            for m in rows
        ]
        return msgs, None

    async def list_sessions(self, user_id: UUID) -> list[dict]:
        r = await self.session.execute(
            select(ChatSessionModel).where(ChatSessionModel.user_id == user_id).order_by(ChatSessionModel.created_at.desc())
        )
        return [{"id": str(m.id), "summary": m.summary, "created_at": m.created_at.isoformat()} for m in r.scalars()]

    async def user_owns_session(self, session_id: UUID, user_id: UUID) -> bool:
        r = await self.session.execute(
            select(ChatSessionModel.id).where(
                ChatSessionModel.id == session_id, ChatSessionModel.user_id == user_id
            )
        )
        return r.scalar_one_or_none() is not None

    async def delete_session(self, session_id: UUID) -> None:
        await self.session.execute(ChatMessageModel.__table__.delete().where(ChatMessageModel.session_id == session_id))
        r = await self.session.execute(select(ChatSessionModel).where(ChatSessionModel.id == session_id))
        m = r.scalar_one_or_none()
        if m:
            await self.session.delete(m)
        await self.session.commit()


class SqlApiTokenRepo:
    """Personal API tokens for the external CRUD API."""

    def __init__(self, session: AsyncSession):
        self.session = session

    @staticmethod
    def _to_domain(m: ApiTokenModel) -> ApiToken:
        return ApiToken(
            id=m.id,
            user_id=m.user_id,
            name=m.name,
            prefix=m.prefix,
            scopes=tuple(m.scopes or []),
            created_at=m.created_at,
            last_used_at=m.last_used_at,
            expires_at=m.expires_at,
            revoked_at=m.revoked_at,
        )

    @staticmethod
    def hash_token(plaintext: str) -> str:
        import hashlib

        return hashlib.sha256(plaintext.encode()).hexdigest()

    async def create(
        self,
        user_id: UUID,
        name: str,
        *,
        scopes: tuple[str, ...] = (),
        expires_at: datetime | None = None,
    ) -> tuple[ApiToken, str]:
        """Create a token; returns (metadata, plaintext shown once)."""
        import secrets as _secrets

        from musclebuilder.config import settings

        secret = _secrets.token_urlsafe(32)
        plaintext = f"{settings.api_token_prefix}_{secret}"
        # Non-secret display label, e.g. "mb_8sJ2x…".
        prefix = plaintext[: len(settings.api_token_prefix) + 7]
        m = ApiTokenModel(
            user_id=user_id,
            name=name,
            token_hash=self.hash_token(plaintext),
            prefix=prefix,
            scopes=list(scopes),
            expires_at=expires_at,
        )
        self.session.add(m)
        await self.session.commit()
        await self.session.refresh(m)
        return self._to_domain(m), plaintext

    async def list_for_user(self, user_id: UUID) -> list[ApiToken]:
        r = await self.session.execute(
            select(ApiTokenModel)
            .where(ApiTokenModel.user_id == user_id, ApiTokenModel.revoked_at.is_(None))
            .order_by(ApiTokenModel.created_at.desc())
        )
        return [self._to_domain(m) for m in r.scalars()]

    async def revoke(self, user_id: UUID, token_id: UUID) -> bool:
        r = await self.session.execute(
            select(ApiTokenModel).where(
                ApiTokenModel.id == token_id,
                ApiTokenModel.user_id == user_id,
                ApiTokenModel.revoked_at.is_(None),
            )
        )
        m = r.scalar_one_or_none()
        if not m:
            return False
        m.revoked_at = datetime.now(timezone.utc)
        await self.session.commit()
        return True

    async def authenticate(self, plaintext: str) -> UUID | None:
        """Resolve a plaintext token to its owner, enforcing revocation/expiry."""
        r = await self.session.execute(
            select(ApiTokenModel).where(ApiTokenModel.token_hash == self.hash_token(plaintext))
        )
        m = r.scalar_one_or_none()
        if not m or m.revoked_at is not None:
            return None
        if m.expires_at is not None and m.expires_at < datetime.now(timezone.utc):
            return None
        m.last_used_at = datetime.now(timezone.utc)
        await self.session.commit()
        return m.user_id
