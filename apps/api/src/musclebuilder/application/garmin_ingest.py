"""Convert Garmin Daily Summary or activity FIT/TCX payloads to health samples."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Iterable, Iterator


def daily_summary_to_samples(summary: dict) -> Iterator[dict]:
    """Map a Garmin /wellness-api/rest/dailies item to health samples."""
    start_ts = summary.get("calendarDate") or summary.get("startTimeInSeconds")
    if isinstance(start_ts, (int, float)):
        when = datetime.fromtimestamp(start_ts, tz=timezone.utc)
    elif isinstance(start_ts, str):
        try:
            when = datetime.fromisoformat(start_ts)
        except ValueError:
            when = datetime.now(timezone.utc)
    else:
        when = datetime.now(timezone.utc)

    mapping = {
        "steps": ("steps", "count"),
        "restingHeartRateInBeatsPerMinute": ("resting_hr", "bpm"),
        "averageHeartRateInBeatsPerMinute": ("heart_rate", "bpm"),
        "vo2Max": ("vo2max", "ml/kg/min"),
        "totalKilocalories": ("active_energy", "kcal"),
        "sleepDurationInSeconds": ("sleep_hours", "hr"),
    }
    for key, (sample_type, unit) in mapping.items():
        raw = summary.get(key)
        if raw is None:
            continue
        try:
            value = float(raw)
        except (TypeError, ValueError):
            continue
        if sample_type == "sleep_hours":
            value = round(value / 3600.0, 3)
        yield {
            "sample_type": sample_type,
            "value": value,
            "unit": unit,
            "recorded_at": when,
            "source": "garmin",
        }


def garmin_summaries_to_samples(summaries: Iterable[dict]) -> list[dict]:
    out: list[dict] = []
    for s in summaries:
        out.extend(daily_summary_to_samples(s))
    return out


def parse_tcx_workout(xml_bytes: bytes) -> dict | None:
    """Extract minimal workout metadata from a TCX file (Garmin / Strava export)."""
    from xml.etree import ElementTree as ET

    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError:
        return None

    ns = {"tcx": "http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"}
    activity = root.find(".//tcx:Activities/tcx:Activity", ns)
    if activity is None:
        return None

    sport = activity.get("Sport", "Other")
    laps = activity.findall("tcx:Lap", ns)
    total_seconds = 0.0
    total_distance = 0.0
    total_calories = 0.0
    avg_hr_total = 0.0
    avg_hr_count = 0
    started_at: datetime | None = None

    for lap in laps:
        if started_at is None:
            t = lap.get("StartTime")
            if t:
                try:
                    started_at = datetime.fromisoformat(t.replace("Z", "+00:00"))
                except ValueError:
                    started_at = None
        ts = lap.findtext("tcx:TotalTimeSeconds", default="0", namespaces=ns)
        dm = lap.findtext("tcx:DistanceMeters", default="0", namespaces=ns)
        cal = lap.findtext("tcx:Calories", default="0", namespaces=ns)
        hr = lap.findtext("tcx:AverageHeartRateBpm/tcx:Value", default="", namespaces=ns)
        try:
            total_seconds += float(ts)
            total_distance += float(dm)
            total_calories += float(cal)
            if hr:
                avg_hr_total += float(hr)
                avg_hr_count += 1
        except ValueError:
            pass

    return {
        "sport": sport,
        "started_at": started_at,
        "duration_s": int(total_seconds),
        "distance_m": int(total_distance),
        "kcal": int(total_calories),
        "avg_hr": int(avg_hr_total / avg_hr_count) if avg_hr_count else None,
    }


# Garmin sport id → human label, from FIT SDK enums (most common subset).
FIT_SPORT_NAMES = {
    0: "Generic",
    1: "Running",
    2: "Cycling",
    3: "Transition",
    4: "FitnessEquipment",
    5: "Swimming",
    6: "Basketball",
    7: "Soccer",
    8: "Tennis",
    9: "AmericanFootball",
    10: "Training",
    11: "Walking",
    12: "CrossCountrySkiing",
    13: "AlpineSkiing",
    14: "Snowboarding",
    15: "Rowing",
    16: "Mountaineering",
    17: "Hiking",
    18: "Multisport",
    19: "Paddling",
    26: "EBiking",
    27: "Motorcycling",
    36: "StrengthTraining",
    37: "WaterSkiing",
    52: "EBikingBalance",
}


def parse_fit_workout(fit_bytes: bytes) -> dict | None:
    """Extract minimal workout metadata from a Garmin FIT activity file.

    Garmin's "Export Original" gives a FIT binary. We use fitdecode (pure
    Python) so no native deps are needed. Returns the same shape as
    :func:`parse_tcx_workout` for consistency.
    """
    try:
        import fitdecode  # type: ignore
    except ImportError:
        return None

    started_at: datetime | None = None
    duration_s = 0.0
    distance_m = 0.0
    kcal = 0.0
    avg_hr: int | None = None
    sport_label = "Other"

    try:
        import io

        with fitdecode.FitReader(io.BytesIO(fit_bytes)) as reader:
            for frame in reader:
                if not isinstance(frame, fitdecode.FitDataMessage):
                    continue
                if frame.name == "session":
                    for f in frame.fields:
                        if f.name == "start_time" and isinstance(f.value, datetime):
                            started_at = f.value
                        elif f.name == "total_elapsed_time" and f.value is not None:
                            duration_s = float(f.value)
                        elif f.name == "total_distance" and f.value is not None:
                            distance_m = float(f.value)
                        elif f.name == "total_calories" and f.value is not None:
                            kcal = float(f.value)
                        elif f.name == "avg_heart_rate" and f.value is not None:
                            avg_hr = int(f.value)
                        elif f.name == "sport":
                            if isinstance(f.value, int):
                                sport_label = FIT_SPORT_NAMES.get(f.value, "Other")
                            elif isinstance(f.value, str):
                                sport_label = f.value
    except Exception:
        return None

    if duration_s == 0 and started_at is None and kcal == 0:
        return None

    return {
        "sport": sport_label,
        "started_at": started_at,
        "duration_s": int(duration_s),
        "distance_m": int(distance_m),
        "kcal": int(kcal),
        "avg_hr": avg_hr,
    }


def parse_activity_file(content: bytes, filename: str = "") -> dict | None:
    """Auto-detect TCX vs FIT and parse accordingly."""
    lowered = filename.lower()
    if lowered.endswith(".fit") or content[:4] == b"\x0e\x10":
        return parse_fit_workout(content) or parse_tcx_workout(content)
    return parse_tcx_workout(content) or parse_fit_workout(content)
