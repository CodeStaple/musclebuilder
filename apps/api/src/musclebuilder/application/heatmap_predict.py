from __future__ import annotations

from datetime import date, datetime, timedelta

from musclebuilder.application.heatmap_compute import compute_current_heatmap, decay
from musclebuilder.domain.muscle import HeatValue
from musclebuilder.domain.schedule import ScheduleEntry, WeekPlan
from musclebuilder.domain.workout import Exercise, SetLog


def predict_end_of_week(
    current_events: list[tuple[datetime, dict[str, float]]],
    planned_sets: list[tuple[datetime, dict[str, float]]],
    week_end: datetime,
    now: datetime,
) -> dict[str, HeatValue]:
    """Forward-simulate heat to end of week."""
    all_events = list(current_events) + [
        (ts, sm) for ts, sm in planned_sets if ts <= week_end
    ]
    return compute_current_heatmap(all_events, week_end)


def plan_to_planned_stimulus(
    plan: WeekPlan,
    exercises: dict[str, Exercise],
    week_start: date,
) -> list[tuple[datetime, dict[str, float]]]:
    """Convert schedule entries to estimated stimulus events."""
    from musclebuilder.application.workout_to_stimulus import set_log_to_muscle_stimulus
    from musclebuilder.domain.workout import SetLog

    events: list[tuple[datetime, dict[str, float]]] = []
    for entry in plan.entries:
        if entry.kind != "workout":
            continue
        day = week_start + timedelta(days=entry.weekday)
        hour, minute = map(int, entry.time_slot.split(":"))
        ts = datetime(day.year, day.month, day.day, hour, minute)
        for ex_data in entry.exercises:
            ex_id = ex_data.get("exercise_id", "")
            exercise = exercises.get(ex_id)
            if not exercise:
                continue
            for i in range(ex_data.get("sets", 3)):
                sl = SetLog(
                    exercise_id=ex_id,
                    set_index=i,
                    reps=ex_data.get("reps", 10),
                    weight_kg=ex_data.get("weight_kg", 50),
                    rpe=ex_data.get("rpe", 7),
                    completed_at=ts,
                )
                events.append((ts, set_log_to_muscle_stimulus(sl, exercise)))
    return events
