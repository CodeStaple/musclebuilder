"""Domain layer — pure frozen pydantic models."""

from musclebuilder.domain.muscle import HeatValue, MuscleGroup
from musclebuilder.domain.nutrition import (
    FoodItem,
    HydrationLog,
    Macros,
    Micros,
    NutritionEntry,
    SupplementLog,
)
from musclebuilder.domain.progress import BodyMetrics, PR, ProgressPhoto
from musclebuilder.domain.recovery import MoodCheckin, RecoveryCurve
from musclebuilder.domain.schedule import ProgramTemplate, ScheduleEntry, WeekPlan
from musclebuilder.domain.user import Goal, GoalType, GymProfile, UnitPref, User
from musclebuilder.domain.workout import Exercise, SetLog, WorkoutSession

__all__ = [
    "BodyMetrics",
    "Exercise",
    "FoodItem",
    "Goal",
    "GoalType",
    "GymProfile",
    "HeatValue",
    "HydrationLog",
    "Macros",
    "Micros",
    "MoodCheckin",
    "MuscleGroup",
    "NutritionEntry",
    "PR",
    "ProgramTemplate",
    "ProgressPhoto",
    "RecoveryCurve",
    "ScheduleEntry",
    "SetLog",
    "SupplementLog",
    "UnitPref",
    "User",
    "WeekPlan",
    "WorkoutSession",
]
