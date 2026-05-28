from __future__ import annotations

from datetime import date, timedelta

from musclebuilder.domain.schedule import ScheduleEntry, WeekPlan


def detect_overlap_conflicts(plan: WeekPlan) -> list[dict]:
    """Warn when same muscle group is hit within recovery window."""
    conflicts = []
    workout_days: dict[int, list[str]] = {}
    for entry in plan.entries:
        if entry.kind != "workout":
            continue
        muscles = []
        for ex in entry.exercises:
            muscles.extend(ex.get("muscles", []))
        workout_days.setdefault(entry.weekday, []).extend(muscles)

    days = sorted(workout_days.keys())
    for i, d1 in enumerate(days):
        for d2 in days[i + 1 :]:
            if d2 - d1 < 2:
                overlap = set(workout_days[d1]) & set(workout_days[d2])
                if overlap:
                    conflicts.append(
                        {
                            "day1": d1,
                            "day2": d2,
                            "muscles": list(overlap),
                            "message": f"Muscles {overlap} hit within {(d2-d1)*24}h — rest recommended",
                        }
                    )
    return conflicts


def apply_program_template(
    template: dict,
    user_id,
    week_start: date,
) -> WeekPlan:
    entries = []
    for day_data in template.get("days", []):
        entries.append(
            ScheduleEntry(
                user_id=user_id,
                weekday=day_data["weekday"],
                time_slot=day_data.get("time", "09:00"),
                kind=day_data.get("kind", "workout"),
                template_id=template.get("id"),
                exercises=tuple(day_data.get("exercises", [])),
            )
        )
    return WeekPlan(user_id=user_id, week_start=week_start, entries=tuple(entries))


def generate_week_plan(
    goal: str,
    days_per_week: int,
    equipment_ids: list[str],
    user_id,
    week_start: date,
) -> WeekPlan:
    """Simple rule-based week generator."""
    splits = {
        3: ["full_body", "rest", "full_body", "rest", "full_body", "rest", "rest"],
        4: ["upper", "lower", "rest", "upper", "lower", "rest", "rest"],
        6: ["push", "pull", "legs", "push", "pull", "legs", "rest"],
    }
    pattern = splits.get(days_per_week, splits[3])
    entries = []
    for i, kind in enumerate(pattern):
        if kind == "rest":
            entries.append(
                ScheduleEntry(user_id=user_id, weekday=i, time_slot="09:00", kind="rest")
            )
        else:
            entries.append(
                ScheduleEntry(
                    user_id=user_id,
                    weekday=i,
                    time_slot="09:00",
                    kind="workout",
                    exercises=({"split": kind, "sets": 3, "reps": 10},),
                )
            )
    return WeekPlan(user_id=user_id, week_start=week_start, entries=tuple(entries))
