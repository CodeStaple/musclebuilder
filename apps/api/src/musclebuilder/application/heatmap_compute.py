from __future__ import annotations

import math
from datetime import datetime
from typing import Iterable

from musclebuilder.domain.muscle import HeatValue
from musclebuilder.domain.workout import Exercise, SetLog


DEFAULT_TAU_HOURS = 36.0


def set_log_to_muscle_stimulus(
    set_log: SetLog,
    exercise: Exercise,
    e1rm: float = 100.0,
) -> dict[str, float]:
    """Map a set log to per-muscle stimulus values."""
    volume = set_log.reps * set_log.weight_kg
    rpe_mult = max(0.5, (set_log.rpe or 7) / 10)
    base = (volume / max(e1rm, 1)) * rpe_mult

    stimulus: dict[str, float] = {}
    for muscle, weight in exercise.primary_muscles.items():
        stimulus[muscle] = stimulus.get(muscle, 0) + base * weight * 1.0
    for muscle, weight in exercise.secondary_muscles.items():
        stimulus[muscle] = stimulus.get(muscle, 0) + base * weight * 0.5
    return stimulus


def decay(stimulus: float, hours_ago: float, tau: float = DEFAULT_TAU_HOURS) -> float:
    return stimulus * math.exp(-hours_ago / tau)


def compute_current_heatmap(
    events: Iterable[tuple[datetime, dict[str, float]]],
    now: datetime,
    tau_by_muscle: dict[str, float] | None = None,
    tau_scale: float = 1.0,
) -> dict[str, HeatValue]:
    """Sum decayed stimulus across all events.

    `tau_scale` globally stretches recovery time constants — driven by the
    user's daily readiness (low readiness -> >1.0 -> heat lingers longer).
    """
    heat: dict[str, float] = {}
    for ts, stimulus_map in events:
        hours_ago = (now - ts).total_seconds() / 3600
        for muscle, stimulus in stimulus_map.items():
            tau = (tau_by_muscle or {}).get(muscle, DEFAULT_TAU_HOURS) * tau_scale
            heat[muscle] = heat.get(muscle, 0) + decay(stimulus, hours_ago, tau)
    return {m: HeatValue(v) for m, v in heat.items()}


def heatmap_events_for_muscle(
    events: Iterable[tuple[datetime, str, str, int, dict[str, float]]],
    muscle: str,
    now: datetime,
    tau: float = DEFAULT_TAU_HOURS,
) -> list[dict]:
    """Return ordered contribution events for click-to-explain."""
    result = []
    for ts, exercise_name, exercise_id, set_index, stimulus_map in events:
        contribution = stimulus_map.get(muscle, 0)
        if contribution <= 0:
            continue
        hours_ago = (now - ts).total_seconds() / 3600
        remaining = decay(contribution, hours_ago, tau)
        result.append(
            {
                "timestamp": ts.isoformat(),
                "exercise": exercise_name,
                "exercise_id": exercise_id,
                "set_index": set_index,
                "contribution": round(contribution, 4),
                "remaining_after_decay": round(remaining, 4),
            }
        )
    result.sort(key=lambda x: x["timestamp"], reverse=True)
    return result
