from __future__ import annotations

from datetime import datetime

from musclebuilder.application.prs import estimate_e1rm

COMPOUND_IDS = {
    "barbell_bench_press", "barbell_back_squat", "deadlift", "overhead_press", "barbell_row",
    "front_squat", "romanian_deadlift", "hip_thrust", "leg_press",
}


def _as_dt(value) -> datetime | None:
    if isinstance(value, datetime):
        return value
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            return None
    return None


def _best_e1rm_per_session(history: list[dict]) -> list[float]:
    """Best estimated 1RM per calendar day, oldest -> newest."""
    by_day: dict[str, float] = {}
    for s in history:
        reps = int(s.get("reps", 0) or 0)
        weight = float(s.get("weight_kg", 0) or 0)
        if reps <= 0 or weight <= 0:
            continue
        dt = _as_dt(s.get("completed_at"))
        day = dt.date().isoformat() if dt else "?"
        e = estimate_e1rm(weight, reps)
        if day not in by_day or e > by_day[day]:
            by_day[day] = e
    return [by_day[d] for d in sorted(by_day)]


def _is_stalled(history: list[dict], lookback: int = 3) -> bool:
    """True if the best e1RM hasn't improved across the last `lookback` sessions."""
    series = _best_e1rm_per_session(history)
    if len(series) < lookback:
        return False
    window = series[-lookback:]
    # No new high across the window => stalled.
    return max(window[1:]) <= window[0] + 1e-6


def suggest_progression(
    history: list[dict],
    *,
    exercise_id: str = "",
    rep_low: int = 8,
    rep_high: int = 12,
    compound: bool | None = None,
) -> dict:
    """Double-progression with cross-session stall detection.

    `history` = recent sets for ONE exercise, each {weight_kg, reps, rpe, completed_at}.
    Returns {weight_kg, reps, rpe_target, scheme, rationale}.
    """
    if compound is None:
        compound = exercise_id in COMPOUND_IDS
    increment = 2.5 if compound else 1.0

    if not history:
        return {
            "weight_kg": None, "reps": rep_low, "rpe_target": 8.0,
            "scheme": "first_time", "rationale": "No history yet — start conservative and rate RPE.",
        }

    ordered = sorted(history, key=lambda s: _as_dt(s.get("completed_at")) or datetime.min)
    last = ordered[-1]
    last_weight = float(last.get("weight_kg", 0) or 0)
    last_reps = int(last.get("reps", 0) or 0)
    last_rpe = last.get("rpe")

    # Stall: no e1RM progress across recent sessions -> step back to resensitize.
    if _is_stalled(ordered):
        return {
            "weight_kg": round(last_weight * 0.9, 1),
            "reps": rep_low,
            "rpe_target": 7.0,
            "scheme": "stall_deload",
            "rationale": "Progress stalled over recent sessions — drop ~10% and rebuild.",
        }

    # Autoregulated deload when the last set was a grind.
    if last_rpe is not None and last_rpe >= 9.5:
        return {
            "weight_kg": round(last_weight * 0.95, 1),
            "reps": rep_low,
            "rpe_target": 8.0,
            "scheme": "deload",
            "rationale": "Last set was near-maximal (RPE >= 9.5) — back off 5%.",
        }

    # Double progression: top of the rep range with reps in reserve -> add load.
    if last_reps >= rep_high and (last_rpe is None or last_rpe <= 9):
        return {
            "weight_kg": round(last_weight + increment, 1),
            "reps": rep_low,
            "rpe_target": 8.0,
            "scheme": "add_load",
            "rationale": f"Hit {last_reps} reps at the top of the range — add {increment}kg and reset reps.",
        }

    # Otherwise climb reps within the range at the same load.
    return {
        "weight_kg": last_weight,
        "reps": min(last_reps + 1, rep_high),
        "rpe_target": 8.5,
        "scheme": "add_rep",
        "rationale": f"Stay at {last_weight}kg and add a rep toward {rep_high}.",
    }
