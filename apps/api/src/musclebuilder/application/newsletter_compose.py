"""Newsletter orchestration (impure): gather a user's context, generate the AI
coach note, render the email, and send it. Reused by the hourly cron and the
"send me a preview" route so they stay in sync."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.outbound.ai.groq_chat import GroqChatAdapter
from musclebuilder.adapters.outbound.db.repositories import (
    SqlPRRepo,
    SqlUserRepo,
    SqlWorkoutRepo,
)
from musclebuilder.application import catalogs
from musclebuilder.application.analytics import count_sets_by_muscle
from musclebuilder.application.chat_tools import _suggest_day
from musclebuilder.application.newsletter import (
    build_coach_note_prompt,
    build_daily_digest,
    render_digest_html,
)
from musclebuilder.application.streaks import compute_streak
from musclebuilder.application.weekly_volume import weekly_volume_per_muscle
from musclebuilder.config import settings
from musclebuilder.domain.newsletter import DailyDigest, NewsletterPrefs
from musclebuilder.domain.user import GoalType
from musclebuilder.ports.email import EmailSender

logger = structlog.get_logger()


def _primary_muscles(exercise_id: str) -> list[str]:
    ex = catalogs.get_exercise_enriched(exercise_id) or {}
    return list((ex.get("primary_muscles") or {}).keys())


def _fallback_note(digest: DailyDigest) -> str:
    if digest.suggestion_split == "rest":
        return (
            f"Today's a recovery day, {digest.user_name} — readiness is "
            f"{digest.readiness_band}. Rest well so tomorrow's session counts."
        )
    streak = (
        f" You're on a {digest.streak_current}-day streak — keep it alive."
        if digest.streak_current
        else ""
    )
    return (
        f"Let's get after it, {digest.user_name}: {digest.suggestion_split.replace('_', ' ')} "
        f"focus today.{streak} Train hard, log your sets, and trust the process."
    )


async def _generate_coach_note(digest: DailyDigest, coach: dict | None = None) -> str:
    if not settings.groq_api_key:
        return _fallback_note(digest)
    messages = build_coach_note_prompt(digest, coach)
    parts: list[str] = []
    try:
        async for chunk in GroqChatAdapter().stream(messages, [], "low"):
            if chunk.get("type") == "content":
                parts.append(chunk["delta"])
    except Exception:  # noqa: BLE001 - never let the AI note block the email
        logger.info("coach_note_generation_failed")
        return _fallback_note(digest)
    return "".join(parts).strip() or _fallback_note(digest)


async def build_digest_for_user(
    session: AsyncSession,
    user_id,
    *,
    local_dt: datetime,
) -> tuple[DailyDigest, str] | None:
    """Returns (digest, recipient_email) or None if the user is missing/has no email."""
    user_repo = SqlUserRepo(session)
    user = await user_repo.get_by_id(user_id)
    if not user or not user.email:
        return None

    from musclebuilder.adapters.outbound.db.repositories import SqlHealthRepo
    from musclebuilder.application.readiness import compute_readiness

    readiness = compute_readiness(await SqlHealthRepo(session).readiness_inputs(user_id))
    suggestion = await _suggest_day(user_id, session)

    workout_repo = SqlWorkoutRepo(session)
    now = datetime.now(timezone.utc)
    sessions = await workout_repo.list_sessions(user_id, now - timedelta(days=400), now)
    streak = compute_streak([s.started_at.date() for s in sessions if s.started_at], local_dt.date())

    sets = await workout_repo.list_sets_for_user(user_id, now - timedelta(days=7))
    counts = count_sets_by_muscle(sets, _primary_muscles)
    goal = await user_repo.get_goal(user_id)
    goal_type = goal.type if goal else GoalType.HYPERTROPHY
    custom = goal.weekly_volume_targets if goal else None
    volume = {
        "per_muscle": weekly_volume_per_muscle(counts, goal_type, custom or None),
        "total_sets": sum(counts.values()),
    }

    prs = [
        {"name": (catalogs.get_exercise_enriched(p.exercise_id) or {}).get("name", p.exercise_id),
         "exercise_id": p.exercise_id, "weight_kg": p.weight_kg, "reps": p.reps, "e1rm": p.e1rm}
        for p in await SqlPRRepo(session).list(user_id)
    ]

    digest = build_daily_digest(
        user_name=user.name,
        date_label=local_dt.strftime("%A, %B %d"),
        readiness=readiness,
        suggestion=suggestion,
        streak=streak,
        prs=prs,
        volume=volume,
    )
    return digest, user.email


async def send_newsletter_for_user(
    session: AsyncSession,
    sender: EmailSender,
    user_id,
    prefs: NewsletterPrefs,
    *,
    local_dt: datetime,
    coach: dict | None = None,
) -> bool:
    """Compose + send one user's daily email. Idempotency is the caller's job."""
    built = await build_digest_for_user(session, user_id, local_dt=local_dt)
    if not built:
        return False
    digest, email = built
    coach_note = await _generate_coach_note(digest, coach)

    unsubscribe_url = f"{settings.public_api_url.rstrip('/')}/newsletter/unsubscribe?token={prefs.unsubscribe_token}"
    html, text = render_digest_html(
        digest, coach_note, app_url=settings.public_app_url, unsubscribe_url=unsubscribe_url
    )
    focus = digest.suggestion_split.replace("_", " ").title()
    if digest.readiness_score is not None:
        subject = f"{focus} day · readiness {digest.readiness_score} — MuscleBuilder"
    else:
        subject = f"{focus} day — MuscleBuilder"
    return await sender.send(email, subject, html, text, list_unsubscribe=unsubscribe_url)
