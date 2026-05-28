from __future__ import annotations

from musclebuilder.domain.nutrition import Macros
from musclebuilder.domain.user import GoalType


def calc_1rm(weight: float, reps: int) -> dict[str, float]:
    if reps <= 0:
        return {"epley": weight, "brzycki": weight, "average": weight}
    epley = weight * (1 + reps / 30)
    brzycki = weight * 36 / (37 - reps) if reps < 37 else weight
    return {"epley": round(epley, 2), "brzycki": round(brzycki, 2), "average": round((epley + brzycki) / 2, 2)}


def calc_tdee(
    sex: str,
    weight_kg: float,
    height_cm: float,
    age: int,
    activity: str = "moderate",
) -> float:
    if sex == "male":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    else:
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161
    multipliers = {
        "sedentary": 1.2,
        "light": 1.375,
        "moderate": 1.55,
        "active": 1.725,
        "very_active": 1.9,
    }
    return round(bmr * multipliers.get(activity, 1.55))


def calc_macros(tdee: float, goal: GoalType, weight_kg: float, body_fat_pct: float = 20) -> Macros:
    lean_mass = weight_kg * (1 - body_fat_pct / 100)
    protein = lean_mass * (2.2 if goal == GoalType.HYPERTROPHY else 1.8)
    fat = weight_kg * 0.9
    offsets = {GoalType.CUT: -500, GoalType.RECOMP: -200, GoalType.HYPERTROPHY: 300, GoalType.STRENGTH: 200}
    kcal = tdee + offsets.get(goal, 0)
    carbs = max(0, (kcal - protein * 4 - fat * 9) / 4)
    return Macros(protein_g=round(protein), carbs_g=round(carbs), fat_g=round(fat), kcal=round(kcal))


def calc_warmup_sets(top_set_weight: float) -> list[dict]:
    return [
        {"reps": 5, "pct": 0.4, "weight": round(top_set_weight * 0.4, 1)},
        {"reps": 3, "pct": 0.6, "weight": round(top_set_weight * 0.6, 1)},
        {"reps": 1, "pct": 0.8, "weight": round(top_set_weight * 0.8, 1)},
    ]


def calc_plate_load(target: float, bar_kg: float = 20, units: str = "kg") -> dict:
    plates_kg = [25, 20, 15, 10, 5, 2.5, 1.25] if units == "kg" else [45, 35, 25, 10, 5, 2.5]
    per_side = (target - bar_kg) / 2
    stack = []
    remaining = per_side
    for p in plates_kg:
        while remaining >= p - 0.01:
            stack.append(p)
            remaining -= p
    return {"per_side": stack, "total": target, "bar": bar_kg}


def calc_water_target(weight_kg: float, training_hours: float = 0) -> float:
    return weight_kg * 35 + training_hours * 500
