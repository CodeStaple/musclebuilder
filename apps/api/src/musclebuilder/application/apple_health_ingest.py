from __future__ import annotations

from datetime import datetime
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
