from __future__ import annotations

from musclebuilder.domain.user import GoalType


VOLUME_TARGETS: dict[GoalType, tuple[float, float]] = {
    GoalType.HYPERTROPHY: (10, 20),
    GoalType.STRENGTH: (6, 12),
    GoalType.CUT: (8, 15),
    GoalType.RECOMP: (10, 18),
    GoalType.MAINTAIN: (6, 10),
}


def weekly_volume_per_muscle(
    set_counts: dict[str, int],
    goal_type: GoalType,
    custom_targets: dict[str, float] | None = None,
) -> dict[str, dict]:
    low, high = VOLUME_TARGETS.get(goal_type, (10, 20))
    target = (low + high) / 2
    result = {}
    all_muscles = set(set_counts) | set(custom_targets or {})
    for muscle in all_muscles:
        actual = set_counts.get(muscle, 0)
        tgt = (custom_targets or {}).get(muscle, target)
        result[muscle] = {"actual": actual, "target": tgt, "pct": round(actual / max(tgt, 1) * 100, 1)}
    return result


def detect_deload_need(
    volume_history: list[dict[str, int]],
    soreness_avg: float,
    threshold_pct: float = 130,
    soreness_threshold: float = 7,
) -> bool:
    if soreness_avg > soreness_threshold:
        return True
    if len(volume_history) < 3:
        return False
    for muscle_counts in volume_history[-3:]:
        for count in muscle_counts.values():
            if count > threshold_pct:
                return True
    return False
