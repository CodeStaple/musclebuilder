from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from musclebuilder.application.prs import estimate_e1rm

# Coarse muscle -> movement-group classification, reused for push/pull/legs balance.
# Kept local (not imported from day_suggester) to avoid a circular dependency and
# to allow muscles not covered by a split to fall through to "other".
_PUSH = {
    "pectoralis_upper", "pectoralis_lower", "anterior_deltoid", "lateral_deltoid",
    "triceps_brachii",
}
_PULL = {
    "latissimus_dorsi", "trapezius", "rhomboids", "posterior_deltoid",
    "biceps_brachii", "forearm_flexors",
}
_LEGS = {
    "quadriceps_rectus_femoris", "quadriceps_vastus_lateralis", "hamstrings",
    "gluteus_maximus", "adductors", "gastrocnemius", "soleus",
}


def classify_muscle(muscle: str) -> str:
    if muscle in _PUSH:
        return "push"
    if muscle in _PULL:
        return "pull"
    if muscle in _LEGS:
        return "legs"
    return "other"


def count_sets_by_muscle(
    sets: list[dict],
    get_primary_muscles: Callable[[str], list[str]],
) -> dict[str, int]:
    """One working set counts once toward each primary muscle of its exercise."""
    counts: dict[str, int] = {}
    for s in sets:
        for muscle in get_primary_muscles(s["exercise_id"]):
            counts[muscle] = counts.get(muscle, 0) + 1
    return counts


def _as_date_str(value) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, str):
        return value[:10]
    return str(value)


def e1rm_series(sets_for_exercise: list[dict]) -> list[dict]:
    """Best estimated-1RM per day for a single exercise, ascending by date."""
    best_per_day: dict[str, dict] = {}
    for s in sets_for_exercise:
        reps = int(s.get("reps", 0) or 0)
        weight = float(s.get("weight_kg", 0) or 0)
        if reps <= 0 or weight <= 0:
            continue
        e1rm = estimate_e1rm(weight, reps)
        day = _as_date_str(s.get("completed_at"))
        cur = best_per_day.get(day)
        if cur is None or e1rm > cur["e1rm"]:
            best_per_day[day] = {"date": day, "e1rm": e1rm, "weight_kg": weight, "reps": reps}
    return [best_per_day[d] for d in sorted(best_per_day)]


def muscle_balance(set_counts: dict[str, int]) -> dict:
    """Aggregate per-muscle set counts into push/pull/legs groups + a push:pull ratio."""
    groups = {"push": 0, "pull": 0, "legs": 0, "other": 0}
    for muscle, count in set_counts.items():
        groups[classify_muscle(muscle)] += count
    push, pull = groups["push"], groups["pull"]
    if pull > 0:
        push_pull_ratio = round(push / pull, 2)
    elif push > 0:
        push_pull_ratio = float("inf")
    else:
        push_pull_ratio = 0.0
    # Balanced training keeps push:pull roughly 1:1 (0.8-1.25 is "balanced").
    if push == 0 and pull == 0:
        verdict = "no_data"
    elif push_pull_ratio == float("inf") or push_pull_ratio > 1.5:
        verdict = "push_dominant"
    elif push_pull_ratio < 0.67:
        verdict = "pull_dominant"
    else:
        verdict = "balanced"
    return {
        "groups": groups,
        "push_pull_ratio": None if push_pull_ratio == float("inf") else push_pull_ratio,
        "verdict": verdict,
    }
