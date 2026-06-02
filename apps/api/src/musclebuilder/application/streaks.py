from __future__ import annotations

from datetime import date


def compute_streak(workout_days: list[date], today: date) -> dict:
    """Current + longest training-day streak from the set of days with a workout.

    A streak is consecutive calendar days with at least one workout. The current
    streak counts back from today (or yesterday, so a rest-day-so-far still
    counts the prior run until it's actually broken).
    """
    days = sorted(set(workout_days))
    if not days:
        return {"current": 0, "longest": 0, "last_workout": None}

    # Longest run of consecutive days anywhere in history.
    longest = 1
    run = 1
    for prev, cur in zip(days, days[1:]):
        if (cur - prev).days == 1:
            run += 1
            longest = max(longest, run)
        else:
            run = 1

    # Current streak: walk backwards from the most recent day if it's today or
    # yesterday (a not-yet-trained today doesn't break the streak).
    current = 0
    last = days[-1]
    if (today - last).days <= 1:
        current = 1
        cursor = last
        for d in reversed(days[:-1]):
            if (cursor - d).days == 1:
                current += 1
                cursor = d
            else:
                break

    return {"current": current, "longest": longest, "last_workout": last.isoformat()}
