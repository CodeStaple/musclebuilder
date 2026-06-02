from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any
from uuid import UUID

from musclebuilder.application.catalogs import get_exercise_enriched, list_exercises_enriched
from musclebuilder.application.progression import suggest_progression
from musclebuilder.domain.catalog import ScheduleTemplate

SPLIT_MUSCLES: dict[str, set[str]] = {
    "push": {"pectoralis_upper", "pectoralis_lower", "anterior_deltoid", "lateral_deltoid", "triceps_brachii"},
    "pull": {"latissimus_dorsi", "trapezius", "rhomboids", "posterior_deltoid", "biceps_brachii", "forearm_flexors"},
    "legs": {"quadriceps_rectus_femoris", "quadriceps_vastus_lateralis", "hamstrings", "gluteus_maximus", "adductors", "gastrocnemius", "soleus"},
    "upper": {"pectoralis_upper", "pectoralis_lower", "latissimus_dorsi", "anterior_deltoid", "biceps_brachii", "triceps_brachii"},
    "lower": {"quadriceps_rectus_femoris", "hamstrings", "gluteus_maximus", "gastrocnemius"},
    "full_body": {"pectoralis_upper", "latissimus_dorsi", "quadriceps_rectus_femoris", "gluteus_maximus", "anterior_deltoid"},
}

def _freshness(heatmap: dict[str, float], muscles: set[str]) -> float:
    if not muscles:
        return 0.5
    vals = [1.0 - heatmap.get(m, 0.0) for m in muscles]
    return sum(vals) / len(vals)


def _pick_split(heatmap: dict[str, float], template_entry_split: str | None, last_split: str | None) -> tuple[str, list[str]]:
    reason_codes: list[str] = []
    if template_entry_split:
        muscles = SPLIT_MUSCLES.get(template_entry_split, SPLIT_MUSCLES["full_body"])
        if _freshness(heatmap, muscles) > 0.55:
            reason_codes.append("template_rotation")
            return template_entry_split, reason_codes

    candidates = ["push", "pull", "legs", "upper", "lower", "full_body"]
    scored = [(s, _freshness(heatmap, SPLIT_MUSCLES.get(s, set()))) for s in candidates]
    scored.sort(key=lambda x: -x[1])
    best, score = scored[0]
    if score < 0.35:
        reason_codes.append("rest_day")
        return "rest", reason_codes
    reason_codes.append("freshness_pick")
    if last_split and best == last_split and len(scored) > 1:
        best = scored[1][0]
    return best, reason_codes


def suggest_day(
    user_id: UUID,
    target_date: date,
    heatmap: dict[str, float] | None,
    recent_sets: list[dict],
    gym_equipment: list[str],
    week_entries: list[dict],
    schedule_template: ScheduleTemplate | None = None,
    readiness: int | None = None,
) -> dict[str, Any]:
    heatmap = heatmap or {}
    weekday = target_date.weekday()
    template_split = None
    if schedule_template:
        for e in schedule_template.entries:
            if e.weekday == weekday and e.kind == "training":
                template_split = e.split
                break

    last_split = None
    if recent_sets:
        ex = get_exercise_enriched(recent_sets[-1].get("exercise_id", ""))
        if ex and ex.get("split_tags"):
            last_split = ex["split_tags"][0]

    split, reason_codes = _pick_split(heatmap, template_split, last_split)

    # Very low readiness overrides into a recovery day regardless of freshness.
    if readiness is not None and readiness < 35 and split != "rest":
        reason_codes.append("low_readiness")
        return {
            "date": str(target_date),
            "split": "rest",
            "rationale": f"Recovery day — readiness is low ({readiness}/100).",
            "confidence": 0.8,
            "reason_codes": reason_codes,
            "exercises": [],
        }

    if split == "rest":
        return {
            "date": str(target_date),
            "split": "rest",
            "rationale": "Recovery day — heat elevated across muscle groups.",
            "confidence": 0.85,
            "reason_codes": reason_codes,
            "exercises": [],
        }

    muscles = SPLIT_MUSCLES.get(split, SPLIT_MUSCLES["full_body"])
    all_ex = list_exercises_enriched(limit=200)
    done_recent: dict[str, int] = {}
    last_by_ex: dict[str, dict] = {}
    history_by_ex: dict[str, list[dict]] = {}
    for s in recent_sets:
        eid = s["exercise_id"]
        days_ago = (datetime.now(timezone.utc) - s["completed_at"]).days if s.get("completed_at") else 99
        done_recent[eid] = min(done_recent.get(eid, 99), days_ago)
        last_by_ex[eid] = s
        history_by_ex.setdefault(eid, []).append(s)

    gym_set = set(gym_equipment) if gym_equipment else None
    filtered = []
    for ex in all_ex:
        primary = set(ex.get("primary_muscles", {}).keys())
        if not primary.intersection(muscles):
            continue
        if gym_set is not None and gym_set:
            eq = ex.get("equipment_ids") or []
            if eq and not any(e in gym_set for e in eq):
                continue
        filtered.append(ex)

    if not filtered and not gym_equipment:
        reason_codes.append("no_equipment")
        filtered = [ex for ex in all_ex if set(ex.get("primary_muscles", {}).keys()).intersection(muscles)]

    if not recent_sets:
        reason_codes.append("first_time")

    filtered.sort(key=lambda e: -done_recent.get(e["id"], 99))
    count = 6 if split == "full_body" else 5 if split in ("upper", "lower") else 4
    picked = filtered[:count]

    # Sub-par readiness pulls back load slightly (autoregulation).
    deload_factor = 1.0
    if readiness is not None and readiness < 50:
        deload_factor = 0.92
        reason_codes.append("readiness_autoregulation")

    exercises_out = []
    for ex in picked:
        eid = ex["id"]
        last = last_by_ex.get(eid)
        default_reps = ex.get("default_reps", 8)
        weight = 60.0
        reps = default_reps
        sets = ex.get("default_sets", 3)
        rpe = ex.get("default_rpe", 8.0)
        source = "default"
        scheme = None
        last_session = None
        if last:
            prog = suggest_progression(
                history_by_ex.get(eid, []),
                exercise_id=eid,
                rep_low=default_reps,
                rep_high=default_reps + 4,
            )
            weight = round((prog["weight_kg"] or last["weight_kg"]) * deload_factor, 1)
            reps = prog["reps"]
            rpe = prog["rpe_target"]
            source = "progression"
            scheme = prog["scheme"]
            last_session = {
                "weight_kg": last["weight_kg"],
                "rpe": last.get("rpe"),
                "date": last["completed_at"].date().isoformat() if last.get("completed_at") else None,
            }
        exercises_out.append(
            {
                "exercise_id": eid,
                "name": ex.get("name", eid),
                "sets": sets,
                "reps": reps,
                "weight_kg": weight,
                "rpe": rpe,
                "source": source,
                "scheme": scheme,
                "last_session": last_session,
            }
        )

    fresh = _freshness(heatmap, muscles)
    return {
        "date": str(target_date),
        "split": split,
        "rationale": f"{split.replace('_', ' ').title()} day — freshness {fresh:.0%}.",
        "confidence": min(0.95, 0.5 + fresh * 0.5),
        "reason_codes": reason_codes,
        "exercises": exercises_out,
    }
