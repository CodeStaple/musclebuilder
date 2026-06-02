from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ReadinessInputs:
    """Normalized signals for the daily readiness score. Any field may be None
    (missing data); the score uses whatever is available and reweights."""

    hrv_recent: float | None = None       # last ~3 days avg, ms
    hrv_baseline: float | None = None      # last ~30 days avg, ms
    resting_hr_recent: float | None = None  # last ~3 days avg, bpm
    resting_hr_baseline: float | None = None  # last ~30 days avg, bpm
    sleep_hours: float | None = None        # last night
    energy: int | None = None               # subjective 1-10
    soreness_avg: float | None = None        # subjective 1-10 (higher = more sore)


# Relative weights of each component when all are present.
_WEIGHTS = {"hrv": 0.30, "rhr": 0.15, "sleep": 0.25, "energy": 0.15, "soreness": 0.15}


def _clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def _hrv_component(recent: float | None, baseline: float | None) -> float | None:
    # Higher HRV vs personal baseline = more recovered.
    if recent is None or baseline is None or baseline <= 0:
        return None
    ratio = recent / baseline
    return _clamp((ratio - 0.8) / 0.4)  # 0.8x -> 0, 1.0x -> 0.5, 1.2x -> 1.0


def _rhr_component(recent: float | None, baseline: float | None) -> float | None:
    # Lower resting HR vs baseline = more recovered.
    if recent is None or baseline is None or recent <= 0:
        return None
    ratio = baseline / recent
    return _clamp((ratio - 0.9) / 0.2)  # 10% above baseline -> 0, at/below -> high


def _sleep_component(hours: float | None) -> float | None:
    if hours is None:
        return None
    return _clamp(hours / 8.0)


def _energy_component(energy: int | None) -> float | None:
    if energy is None:
        return None
    return _clamp((energy - 1) / 9.0)


def _soreness_component(soreness_avg: float | None) -> float | None:
    if soreness_avg is None:
        return None
    return _clamp(1.0 - (soreness_avg - 1) / 9.0)


def tau_multiplier(score: int | None) -> float:
    """Low readiness -> slower modeled recovery (longer tau, heat persists)."""
    if score is None:
        return 1.0
    return round(1.0 + (1 - score / 100) * 0.5, 3)  # score 100 -> 1.0, 0 -> 1.5


def _advice(band: str) -> str:
    return {
        "high": "You're well recovered — push intensity or add a little volume today.",
        "moderate": "Train as planned, but keep a rep or two in reserve on top sets.",
        "low": "Recovery is down — favor lighter loads, technique work, or active recovery.",
        "unknown": "Log a check-in or sync health data to get a readiness score.",
    }[band]


def compute_readiness(inp: ReadinessInputs) -> dict:
    components = {
        "hrv": _hrv_component(inp.hrv_recent, inp.hrv_baseline),
        "rhr": _rhr_component(inp.resting_hr_recent, inp.resting_hr_baseline),
        "sleep": _sleep_component(inp.sleep_hours),
        "energy": _energy_component(inp.energy),
        "soreness": _soreness_component(inp.soreness_avg),
    }
    available = {k: v for k, v in components.items() if v is not None}
    if not available:
        return {
            "score": None,
            "band": "unknown",
            "components": components,
            "advice": _advice("unknown"),
            "tau_multiplier": 1.0,
        }
    total_w = sum(_WEIGHTS[k] for k in available)
    score01 = sum(available[k] * _WEIGHTS[k] for k in available) / total_w
    score = round(score01 * 100)
    band = "low" if score < 40 else "moderate" if score < 70 else "high"
    return {
        "score": score,
        "band": band,
        "components": {k: (round(v, 2) if v is not None else None) for k, v in components.items()},
        "advice": _advice(band),
        "tau_multiplier": tau_multiplier(score),
    }
