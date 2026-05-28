from __future__ import annotations

from datetime import datetime, timezone
from typing import Iterator
from xml.etree import ElementTree as ET


HK_WORKOUT_MUSCLE_MAP = {
    "HKWorkoutActivityTypeTraditionalStrengthTraining": {
        "pectoralis_upper": 0.8,
        "latissimus_dorsi": 0.6,
        "quadriceps_rectus_femoris": 0.7,
    },
    "HKWorkoutActivityTypeRunning": {
        "quadriceps_rectus_femoris": 0.9,
        "gastrocnemius": 0.7,
        "gluteus_maximus": 0.6,
    },
    "HKWorkoutActivityTypeCycling": {
        "quadriceps_rectus_femoris": 0.9,
        "gluteus_maximus": 0.7,
    },
}


# Maps Apple HealthKit identifiers → our internal sample_type names.
HK_QUANTITY_TYPE_MAP: dict[str, tuple[str, str | None]] = {
    "HKQuantityTypeIdentifierStepCount": ("steps", "count"),
    "HKQuantityTypeIdentifierHeartRate": ("heart_rate", "bpm"),
    "HKQuantityTypeIdentifierRestingHeartRate": ("resting_hr", "bpm"),
    "HKQuantityTypeIdentifierHeartRateVariabilitySDNN": ("hrv", "ms"),
    "HKQuantityTypeIdentifierVO2Max": ("vo2max", "ml/kg/min"),
    "HKQuantityTypeIdentifierBodyMass": ("body_mass", "kg"),
    "HKQuantityTypeIdentifierActiveEnergyBurned": ("active_energy", "kcal"),
    "HKQuantityTypeIdentifierBasalEnergyBurned": ("basal_energy", "kcal"),
    "HKCategoryTypeIdentifierSleepAnalysis": ("sleep_hours", "hr"),
}


def _parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        # Apple Health export uses e.g. "2024-05-15 10:14:32 +0200"
        if " " in value and "+" in value or value.endswith("Z"):
            iso = value.replace(" ", "T", 1)
            if iso.endswith("Z"):
                iso = iso[:-1] + "+00:00"
            return datetime.fromisoformat(iso)
        return datetime.fromisoformat(value)
    except ValueError:
        return None


def parse_apple_health_samples(xml_path: str) -> Iterator[dict]:
    """Stream-parse Apple Health export.xml yielding normalized health samples.

    Each yielded dict matches the `HealthSampleModel` schema:
        {sample_type, value, unit, recorded_at, source}
    """
    for _event, elem in ET.iterparse(xml_path, events=("end",)):
        if elem.tag != "Record":
            elem.clear()
            continue
        record_type = elem.get("type", "")
        mapping = HK_QUANTITY_TYPE_MAP.get(record_type)
        if not mapping:
            elem.clear()
            continue
        sample_type, default_unit = mapping
        raw_value = elem.get("value")
        try:
            value = float(raw_value) if raw_value is not None else None
        except ValueError:
            value = None
        if value is None and sample_type != "sleep_hours":
            elem.clear()
            continue
        recorded = _parse_dt(elem.get("startDate")) or _parse_dt(elem.get("endDate"))
        if not recorded:
            elem.clear()
            continue
        # Sleep is a category; convert to hours from start/end.
        if sample_type == "sleep_hours":
            start = _parse_dt(elem.get("startDate"))
            end = _parse_dt(elem.get("endDate"))
            if not start or not end:
                elem.clear()
                continue
            duration = (end - start).total_seconds() / 3600.0
            if duration <= 0:
                elem.clear()
                continue
            value = round(duration, 3)
        yield {
            "sample_type": sample_type,
            "value": value,
            "unit": elem.get("unit") or default_unit or "",
            "recorded_at": recorded.astimezone(timezone.utc),
            "source": "apple_health",
        }
        elem.clear()


def parse_apple_health_workouts(xml_path: str) -> Iterator[dict]:
    """Stream-parse Apple Health export.xml for workout records."""
    for event, elem in ET.iterparse(xml_path, events=("end",)):
        if elem.tag != "Record":
            elem.clear()
            continue
        record_type = elem.get("type", "")
        if "Workout" not in record_type and "HKWorkout" not in record_type:
            elem.clear()
            continue
        start = elem.get("startDate", "")
        end = elem.get("endDate", "")
        activity = elem.get("workoutActivityType", record_type)
        muscles = HK_WORKOUT_MUSCLE_MAP.get(activity, {"quadriceps_rectus_femoris": 0.5})
        yield {
            "start": start,
            "end": end,
            "activity": activity,
            "stimulus": muscles,
            "source": "apple_health",
        }
        elem.clear()


def parse_apple_health_metrics(xml_path: str) -> Iterator[dict]:
    """Extract body weight and body fat from Apple Health."""
    for event, elem in ET.iterparse(xml_path, events=("end",)):
        if elem.tag != "Record":
            elem.clear()
            continue
        record_type = elem.get("type", "")
        if record_type == "HKQuantityTypeIdentifierBodyMass":
            yield {
                "type": "weight",
                "value": float(elem.get("value", 0)),
                "unit": elem.get("unit", "kg"),
                "date": elem.get("startDate"),
            }
        elif record_type == "HKQuantityTypeIdentifierBodyFatPercentage":
            yield {
                "type": "body_fat",
                "value": float(elem.get("value", 0)),
                "date": elem.get("startDate"),
            }
        elem.clear()
