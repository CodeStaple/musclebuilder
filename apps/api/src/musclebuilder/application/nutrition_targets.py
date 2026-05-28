from musclebuilder.application.calculators import calc_macros, calc_tdee
from musclebuilder.domain.nutrition import Macros
from musclebuilder.domain.user import Goal, GoalType


def calc_nutrition_targets(
    weight_kg: float,
    height_cm: float,
    age: int,
    sex: str,
    goal: Goal,
    body_fat_pct: float = 20,
) -> Macros:
    tdee = calc_tdee(sex, weight_kg, height_cm, age)
    return calc_macros(tdee + goal.calorie_offset, goal.type, weight_kg, body_fat_pct)
