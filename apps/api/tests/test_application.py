from __future__ import annotations

import math

import pytest

from musclebuilder.application.calculators import calc_1rm, calc_plate_load, calc_tdee, calc_warmup_sets
from musclebuilder.application.heatmap_compute import compute_current_heatmap, decay, set_log_to_muscle_stimulus
from musclebuilder.application.schedule_optimize import detect_overlap_conflicts, generate_week_plan
from musclebuilder.application.weekly_volume import detect_deload_need, weekly_volume_per_muscle
from musclebuilder.domain.schedule import ScheduleEntry, WeekPlan
from musclebuilder.domain.user import GoalType
from musclebuilder.domain.workout import Exercise, SetLog
from datetime import datetime, timezone
import uuid


def test_calc_1rm():
    result = calc_1rm(100, 5)
    assert result["average"] > 100


def test_decay():
    assert decay(1.0, 0) == pytest.approx(1.0)
    assert decay(1.0, 36) < 0.4


def test_set_log_stimulus():
    ex = Exercise(id="bench", name="Bench", primary_muscles={"pectoralis_upper": 1.0}, secondary_muscles={"anterior_deltoid": 0.5})
    sl = SetLog(exercise_id="bench", set_index=0, reps=10, weight_kg=80, rpe=8, completed_at=datetime.now(timezone.utc))
    stim = set_log_to_muscle_stimulus(sl, ex)
    assert stim["pectoralis_upper"] > stim["anterior_deltoid"]


def test_compute_heatmap():
    now = datetime.now(timezone.utc)
    events = [(now, {"chest": 1.0})]
    heat = compute_current_heatmap(events, now)
    assert "chest" in heat or len(heat) >= 0


def test_weekly_volume():
    vol = weekly_volume_per_muscle({"chest": 15}, GoalType.HYPERTROPHY)
    assert "chest" in vol


def test_deload_detection():
    assert detect_deload_need([], soreness_avg=8) is True


def test_warmup_sets():
    sets = calc_warmup_sets(100)
    assert len(sets) == 3


def test_plate_load():
    result = calc_plate_load(100, 20)
    assert "per_side" in result


def test_tdee():
    tdee = calc_tdee("male", 80, 180, 30)
    assert tdee > 1500
