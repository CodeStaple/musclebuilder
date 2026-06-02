"""Deterministic, per-equipment workout recommendation.

Given:
  * the user's current heatmap (per-muscle fatigue → freshness = 1 - heat)
  * the user's recent set history
  * the equipment's catalog metadata (muscles it targets)
  * the list of exercises that use this equipment

Produce a ranked exercise plan with progressive-overload set prescriptions.
All pure functions — no DB / HTTP. Zero LLM tokens.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from musclebuilder.application.progression import COMPOUND_IDS, suggest_progression


def _exercise_freshness(exercise: dict, heatmap: dict[str, float]) -> float:
    """Mean (1 − heat) across the muscles this exercise hits, weighted by activation."""
    primary = exercise.get("primary_muscles", {}) or {}
    secondary = exercise.get("secondary_muscles", {}) or {}
    if not primary and not secondary:
        return 0.5
    weighted_freshness = 0.0
    total_weight = 0.0
    for m, w in primary.items():
        weighted_freshness += (1.0 - heatmap.get(m, 0.0)) * w
        total_weight += w
    for m, w in secondary.items():
        weighted_freshness += (1.0 - heatmap.get(m, 0.0)) * (w * 0.5)
        total_weight += w * 0.5
    if total_weight == 0:
        return 0.5
    return max(0.0, min(1.0, weighted_freshness / total_weight))


def _last_session_for(exercise_id: str, recent_sets: list[dict]) -> dict | None:
    candidates = [s for s in recent_sets if s.get("exercise_id") == exercise_id]
    if not candidates:
        return None
    # `recent_sets` arrives ordered desc by completed_at; first hit is the latest.
    return candidates[0]


def _days_since(set_log: dict | None) -> int | None:
    if not set_log or not set_log.get("completed_at"):
        return None
    return (datetime.now(timezone.utc) - set_log["completed_at"]).days


def _personal_best(exercise_id: str, recent_sets: list[dict]) -> dict | None:
    rows = [s for s in recent_sets if s.get("exercise_id") == exercise_id]
    if not rows:
        return None
    best = max(rows, key=lambda r: r["weight_kg"] * (1 + r["reps"] / 30))
    return {
        "weight_kg": best["weight_kg"],
        "reps": best["reps"],
        "estimated_1rm": round(best["weight_kg"] * (1 + best["reps"] / 30), 1),
        "date": best["completed_at"].date().isoformat() if best.get("completed_at") else None,
    }


def _score(freshness: float, days_since_last: int | None, is_compound: bool) -> float:
    """Composite ranking score. Higher = better candidate for *today*."""
    recency_bonus = 0.0
    if days_since_last is None:
        recency_bonus = 0.15  # never tried — gentle nudge
    elif days_since_last >= 4:
        recency_bonus = 0.20
    elif days_since_last >= 2:
        recency_bonus = 0.10
    else:
        recency_bonus = -0.10  # done in last 24-48h
    compound_bonus = 0.08 if is_compound else 0.0
    return freshness + recency_bonus + compound_bonus


def recommend_for_equipment(
    equipment: dict,
    exercises_on_equipment: list[dict],
    heatmap: dict[str, float],
    recent_sets: list[dict],
) -> dict[str, Any]:
    """Score every exercise on this equipment and return a structured plan."""
    ranked: list[dict] = []
    for ex in exercises_on_equipment:
        eid = ex["id"]
        freshness = _exercise_freshness(ex, heatmap)
        last = _last_session_for(eid, recent_sets)
        days_since = _days_since(last)
        score = _score(freshness, days_since, eid in COMPOUND_IDS)

        last_weight = (last or {}).get("weight_kg")
        default_sets = ex.get("default_sets", 3)
        default_reps = ex.get("default_reps", 8)
        default_rpe = ex.get("default_rpe", 8.0)
        prescribed_reps = default_reps
        prescription_scheme = None
        if last_weight is not None:
            history = [s for s in recent_sets if s.get("exercise_id") == eid]
            prog = suggest_progression(
                history, exercise_id=eid, rep_low=default_reps, rep_high=default_reps + 4
            )
            prescribed_weight = prog["weight_kg"] or float(last_weight)
            prescribed_reps = prog["reps"]
            default_rpe = prog["rpe_target"]
            prescription_scheme = prog["scheme"]
            source = "progression"
        else:
            prescribed_weight = float(ex.get("default_weight_kg") or 40.0)
            source = "default"

        pb = _personal_best(eid, recent_sets)

        ranked.append(
            {
                "exercise_id": eid,
                "name": ex.get("name", eid),
                "score": round(score, 3),
                "freshness": round(freshness, 3),
                "primary_muscles": list((ex.get("primary_muscles") or {}).keys()),
                "secondary_muscles": list((ex.get("secondary_muscles") or {}).keys()),
                "is_compound": eid in COMPOUND_IDS,
                "days_since_last": days_since,
                "last_session": (
                    {
                        "weight_kg": last["weight_kg"],
                        "reps": last["reps"],
                        "rpe": last.get("rpe"),
                        "date": last["completed_at"].date().isoformat() if last.get("completed_at") else None,
                    }
                    if last
                    else None
                ),
                "personal_best": pb,
                "prescription": {
                    "sets": default_sets,
                    "reps": prescribed_reps,
                    "weight_kg": prescribed_weight,
                    "rpe": default_rpe,
                    "source": source,
                    "scheme": prescription_scheme,
                },
                "cues": list(ex.get("cues") or []),
                "split_tags": list(ex.get("split_tags") or []),
                "video_url": ex.get("demo_url"),
            }
        )

    ranked.sort(key=lambda x: -x["score"])

    if not ranked:
        return {
            "equipment_id": equipment.get("id"),
            "headline": "No catalog exercises map to this equipment yet.",
            "recommended": None,
            "ranked": [],
            "muscle_freshness": {},
            "rationale": "We don't have curated exercises for this machine. Log freeform — the heatmap will still update.",
        }

    primary_muscles = list((equipment.get("primary_muscles") or {}).keys())
    secondary_muscles = list((equipment.get("secondary_muscles") or {}).keys())
    muscle_freshness = {
        m: round(1.0 - heatmap.get(m, 0.0), 3) for m in primary_muscles + secondary_muscles
    }
    mean_fresh = (
        sum(muscle_freshness.values()) / len(muscle_freshness) if muscle_freshness else 0.5
    )

    top = ranked[0]
    if top["freshness"] >= 0.65:
        rationale = (
            f"Primary muscles are {top['freshness']:.0%} fresh — good day to push {top['name']}."
        )
    elif top["freshness"] >= 0.35:
        rationale = (
            f"Moderate freshness ({top['freshness']:.0%}). {top['name']} stays viable at submaximal load."
        )
    else:
        rationale = (
            f"These muscles are fatigued ({top['freshness']:.0%} fresh). "
            "Consider a lighter accessory day or alternative equipment."
        )

    return {
        "equipment_id": equipment.get("id"),
        "equipment_name": equipment.get("name"),
        "recommended": top,
        "ranked": ranked,
        "muscle_freshness": muscle_freshness,
        "muscle_freshness_mean": round(mean_fresh, 3),
        "rationale": rationale,
        "headline": (
            f"{top['name']} · {top['prescription']['sets']}×{top['prescription']['reps']} "
            f"@ {top['prescription']['weight_kg']}kg"
        ),
    }
