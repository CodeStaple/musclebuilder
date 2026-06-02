from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from musclebuilder.domain.progress import PR


def estimate_e1rm(weight_kg: float, reps: int) -> float:
    """Epley estimated 1RM. A single rep is its own 1RM."""
    if reps <= 1:
        return round(weight_kg, 2)
    return round(weight_kg * (1 + reps / 30), 2)


def detect_pr(
    user_id: UUID,
    exercise_id: str,
    weight_kg: float,
    reps: int,
    *,
    best_e1rm: float | None,
    achieved_at: datetime | None = None,
) -> PR | None:
    """Return a new PR if this set's estimated 1RM beats the prior best, else None."""
    if reps <= 0 or weight_kg <= 0:
        return None
    e1rm = estimate_e1rm(weight_kg, reps)
    if best_e1rm is not None and e1rm <= best_e1rm + 1e-6:
        return None
    return PR(
        user_id=user_id,
        exercise_id=exercise_id,
        weight_kg=weight_kg,
        reps=reps,
        e1rm=e1rm,
        achieved_at=achieved_at or datetime.now(timezone.utc),
    )
