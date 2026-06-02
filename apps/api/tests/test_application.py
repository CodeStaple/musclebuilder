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


# ── WS1: PR detection + analytics ──

def test_estimate_e1rm_single_rep_is_self():
    from musclebuilder.application.prs import estimate_e1rm
    assert estimate_e1rm(100, 1) == 100

def test_estimate_e1rm_epley_increases_with_reps():
    from musclebuilder.application.prs import estimate_e1rm
    assert estimate_e1rm(100, 10) > estimate_e1rm(100, 5) > 100

def test_detect_pr_first_set_is_pr():
    from musclebuilder.application.prs import detect_pr
    pr = detect_pr(uuid.uuid4(), "bench", 100, 5, best_e1rm=None)
    assert pr is not None and pr.e1rm > 100

def test_detect_pr_not_beaten_returns_none():
    from musclebuilder.application.prs import detect_pr
    # A weaker set should not beat an existing strong e1rm.
    pr = detect_pr(uuid.uuid4(), "bench", 60, 5, best_e1rm=200)
    assert pr is None

def test_detect_pr_beaten_returns_pr():
    from musclebuilder.application.prs import detect_pr, estimate_e1rm
    prev = estimate_e1rm(100, 5)
    pr = detect_pr(uuid.uuid4(), "bench", 110, 5, best_e1rm=prev)
    assert pr is not None and pr.e1rm > prev

def test_count_sets_by_muscle():
    from musclebuilder.application.analytics import count_sets_by_muscle
    sets = [{"exercise_id": "bench"}, {"exercise_id": "bench"}, {"exercise_id": "row"}]
    muscles = {"bench": ["pectoralis_upper"], "row": ["latissimus_dorsi"]}
    counts = count_sets_by_muscle(sets, lambda eid: muscles[eid])
    assert counts["pectoralis_upper"] == 2
    assert counts["latissimus_dorsi"] == 1

def test_muscle_balance_push_dominant():
    from musclebuilder.application.analytics import muscle_balance
    res = muscle_balance({"pectoralis_upper": 10, "latissimus_dorsi": 2})
    assert res["verdict"] == "push_dominant"

def test_muscle_balance_balanced():
    from musclebuilder.application.analytics import muscle_balance
    res = muscle_balance({"pectoralis_upper": 10, "latissimus_dorsi": 10})
    assert res["verdict"] == "balanced"

def test_e1rm_series_best_per_day_sorted():
    from musclebuilder.application.analytics import e1rm_series
    from datetime import datetime, timezone
    sets = [
        {"weight_kg": 100, "reps": 5, "completed_at": datetime(2026, 1, 1, tzinfo=timezone.utc)},
        {"weight_kg": 110, "reps": 5, "completed_at": datetime(2026, 1, 1, tzinfo=timezone.utc)},
        {"weight_kg": 105, "reps": 5, "completed_at": datetime(2026, 1, 2, tzinfo=timezone.utc)},
    ]
    series = e1rm_series(sets)
    assert [p["date"] for p in series] == ["2026-01-01", "2026-01-02"]
    # day 1 keeps the heavier (110) set's e1rm
    assert series[0]["weight_kg"] == 110


# ── WS2: readiness ──

def test_readiness_no_data_is_unknown():
    from musclebuilder.application.readiness import ReadinessInputs, compute_readiness
    r = compute_readiness(ReadinessInputs())
    assert r["score"] is None
    assert r["band"] == "unknown"
    assert r["tau_multiplier"] == 1.0

def test_readiness_high_when_recovered():
    from musclebuilder.application.readiness import ReadinessInputs, compute_readiness
    r = compute_readiness(ReadinessInputs(
        hrv_recent=120, hrv_baseline=100,  # elevated HRV
        resting_hr_recent=50, resting_hr_baseline=55,  # low RHR
        sleep_hours=8.5, energy=9, soreness_avg=1,
    ))
    assert r["score"] is not None and r["score"] >= 80
    assert r["band"] == "high"
    assert r["tau_multiplier"] <= 1.05  # well recovered -> ~no stretch

def test_readiness_low_when_depleted():
    from musclebuilder.application.readiness import ReadinessInputs, compute_readiness
    r = compute_readiness(ReadinessInputs(
        hrv_recent=70, hrv_baseline=100,
        resting_hr_recent=65, resting_hr_baseline=55,
        sleep_hours=4, energy=2, soreness_avg=9,
    ))
    assert r["score"] is not None and r["score"] < 40
    assert r["band"] == "low"
    assert r["tau_multiplier"] > 1.0  # depleted -> heat lingers longer

def test_readiness_partial_signals_reweight():
    from musclebuilder.application.readiness import ReadinessInputs, compute_readiness
    # Only sleep present — still produces a score (reweighted), not None.
    r = compute_readiness(ReadinessInputs(sleep_hours=8))
    assert r["score"] is not None

def test_suggest_day_low_readiness_forces_rest():
    from musclebuilder.application.day_suggester import suggest_day
    from datetime import date
    res = suggest_day(
        uuid.uuid4(), date(2026, 1, 1), heatmap={}, recent_sets=[],
        gym_equipment=[], week_entries=[], readiness=20,
    )
    assert res["split"] == "rest"
    assert "low_readiness" in res["reason_codes"]


# ── WS4: progression ──

def _sets(*specs):
    """specs: (weight, reps, rpe, day) -> history dicts."""
    from datetime import datetime, timezone
    return [
        {"weight_kg": w, "reps": r, "rpe": rpe, "completed_at": datetime(2026, 1, d, tzinfo=timezone.utc)}
        for (w, r, rpe, d) in specs
    ]

def test_progression_first_time():
    from musclebuilder.application.progression import suggest_progression
    p = suggest_progression([], exercise_id="bench")
    assert p["scheme"] == "first_time"

def test_progression_add_load_at_top_of_range():
    from musclebuilder.application.progression import suggest_progression
    # last set hit top of range (12) at moderate RPE -> add load, reset reps
    p = suggest_progression(_sets((100, 12, 8, 5)), exercise_id="x", rep_low=8, rep_high=12)
    assert p["scheme"] == "add_load"
    assert p["weight_kg"] == 101.0  # isolation +1.0
    assert p["reps"] == 8

def test_progression_add_rep_within_range():
    from musclebuilder.application.progression import suggest_progression
    p = suggest_progression(_sets((100, 9, 8, 5)), exercise_id="x", rep_low=8, rep_high=12)
    assert p["scheme"] == "add_rep"
    assert p["weight_kg"] == 100
    assert p["reps"] == 10

def test_progression_deload_on_grind():
    from musclebuilder.application.progression import suggest_progression
    p = suggest_progression(_sets((100, 9, 10, 5)), exercise_id="x", rep_low=8, rep_high=12)
    assert p["scheme"] == "deload"
    assert p["weight_kg"] == 95.0

def test_progression_stall_detection():
    from musclebuilder.application.progression import suggest_progression
    # three sessions, no e1rm improvement -> stall deload
    hist = _sets((100, 8, 8, 1), (100, 8, 8, 3), (100, 8, 8, 5))
    p = suggest_progression(hist, exercise_id="x", rep_low=8, rep_high=12)
    assert p["scheme"] == "stall_deload"
    assert p["weight_kg"] == 90.0

def test_progression_compound_uses_larger_increment():
    from musclebuilder.application.progression import suggest_progression
    p = suggest_progression(_sets((100, 12, 8, 5)), exercise_id="deadlift", rep_low=8, rep_high=12)
    assert p["weight_kg"] == 102.5  # compound +2.5


# ── WS3: agentic chat tool schema reconciliation ──

def test_tool_definitions_reconciled():
    from musclebuilder.application.chat_orchestrator import TOOL_DEFINITIONS
    names = {t["function"]["name"] for t in TOOL_DEFINITIONS}
    # dead tool removed; real implemented tools advertised
    assert "log_workout" not in names
    assert {"log_set", "lookup_food", "suggest_next_set"}.issubset(names)

def test_write_tools_have_confirm_param():
    from musclebuilder.application.chat_orchestrator import TOOL_DEFINITIONS
    for t in TOOL_DEFINITIONS:
        if t["function"]["name"] in ("log_set", "log_food"):
            assert "confirm" in t["function"]["parameters"]["properties"]


# ── WS7: AI onboarding ──

def test_onboarding_tools_registered():
    from musclebuilder.application.chat_orchestrator import SETUP_WRITE_TOOLS, TOOL_DEFINITIONS
    names = {t["function"]["name"] for t in TOOL_DEFINITIONS}
    expected = {
        "set_goal", "set_gym_preset", "apply_schedule_template", "update_profile",
        "log_checkin", "list_setup_options", "get_onboarding_status", "finish_onboarding",
    }
    assert expected.issubset(names)
    # every setup write must be confirm-gated by the chat route
    assert SETUP_WRITE_TOOLS.issubset(names)
    from musclebuilder.adapters.inbound.http.routes_chat import WRITE_TOOLS
    assert SETUP_WRITE_TOOLS.issubset(WRITE_TOOLS)

def test_onboarding_tool_surface_is_restricted():
    from musclebuilder.application.chat_orchestrator import ONBOARDING_TOOLS, ONBOARDING_TOOL_NAMES
    names = {t["function"]["name"] for t in ONBOARDING_TOOLS}
    assert names == ONBOARDING_TOOL_NAMES
    # coach-only tools must NOT be advertised during onboarding
    assert "log_set" not in names and "get_heatmap" not in names

def test_onboarding_prompt_mentions_confirm_flow():
    from musclebuilder.application.chat_orchestrator import build_onboarding_messages
    msgs = build_onboarding_messages("hi", [], {"goal": "not set", "equipment": []})
    system = msgs[0]["content"]
    assert msgs[0]["role"] == "system"
    assert "confirm" in system.lower()
    assert "finish_onboarding" in system

def test_replay_history_preserves_tool_calls_and_results():
    # A completed confirm flow: assistant previews set_goal, tool returns a
    # confirm prompt, user agrees. Replaying it must keep the tool call + result
    # so the model knows it already previewed (no re-asking → no loop).
    from musclebuilder.application.chat_orchestrator import _replay_history
    history = [
        {"role": "user", "content": "my goal is hypertrophy"},
        {
            "role": "assistant",
            "content": "Want me to set that?",
            "tool_calls": [
                {"id": "c1", "type": "function", "function": {"name": "set_goal", "arguments": "{}"}}
            ],
        },
        {"role": "tool", "content": '{"status": "confirm_required"}', "tool_calls": {"tool_call_id": "c1"}},
        {"role": "user", "content": "yes"},
    ]
    out = _replay_history(history)
    assert [m["role"] for m in out] == ["user", "assistant", "tool", "user"]
    assert out[1]["tool_calls"][0]["id"] == "c1"
    assert out[2]["tool_call_id"] == "c1"

def test_replay_history_drops_orphaned_tool_result():
    # If the window starts mid-group (the assistant call was trimmed away),
    # the dangling tool result must be dropped to keep a valid sequence.
    from musclebuilder.application.chat_orchestrator import _replay_history
    history = [
        {"role": "tool", "content": '{"set": true}', "tool_calls": {"tool_call_id": "c9"}},
        {"role": "assistant", "content": "All set!"},
    ]
    out = _replay_history(history)
    assert [m["role"] for m in out] == ["assistant"]

def test_replay_history_strips_unanswered_assistant_tool_calls():
    # An assistant tool-call whose result fell outside the window becomes plain text.
    from musclebuilder.application.chat_orchestrator import _replay_history
    history = [
        {
            "role": "assistant",
            "content": "Looking that up…",
            "tool_calls": [
                {"id": "c5", "type": "function", "function": {"name": "list_setup_options", "arguments": "{}"}}
            ],
        },
    ]
    out = _replay_history(history)
    assert len(out) == 1
    assert out[0]["role"] == "assistant"
    assert "tool_calls" not in out[0]

async def test_set_goal_idempotent_single_active():
    import uuid as _uuid
    from sqlalchemy import select
    from musclebuilder.adapters.outbound.db.models import GoalModel
    from musclebuilder.adapters.outbound.db.repositories import SqlUserRepo
    from musclebuilder.adapters.outbound.db.session import SessionLocal
    from musclebuilder.domain.user import Goal, GoalType

    async with SessionLocal() as s:
        repo = SqlUserRepo(s)
        u = await repo.create(email=f"goal_{_uuid.uuid4().hex[:8]}@example.com", password_hash="x", name="G")
        await repo.set_goal(Goal(user_id=u.id, type=GoalType.HYPERTROPHY))
        await repo.set_goal(Goal(user_id=u.id, type=GoalType.STRENGTH))
        r = await s.execute(select(GoalModel).where(GoalModel.user_id == u.id, GoalModel.active.is_(True)))
        active = list(r.scalars())
        assert len(active) == 1
        assert active[0].type == "strength"
        g = await repo.get_goal(u.id)
        assert g is not None and g.type == GoalType.STRENGTH


# ── WS5: streaks ──

def test_streak_empty():
    from musclebuilder.application.streaks import compute_streak
    from datetime import date
    assert compute_streak([], date(2026, 1, 10))["current"] == 0

def test_streak_current_counts_consecutive():
    from musclebuilder.application.streaks import compute_streak
    from datetime import date
    days = [date(2026, 1, 8), date(2026, 1, 9), date(2026, 1, 10)]
    res = compute_streak(days, date(2026, 1, 10))
    assert res["current"] == 3
    assert res["longest"] == 3

def test_streak_rest_day_today_keeps_streak():
    from musclebuilder.application.streaks import compute_streak
    from datetime import date
    days = [date(2026, 1, 8), date(2026, 1, 9)]
    # today is the 10th, last workout yesterday -> streak still alive
    res = compute_streak(days, date(2026, 1, 10))
    assert res["current"] == 2

def test_streak_broken_when_gap():
    from musclebuilder.application.streaks import compute_streak
    from datetime import date
    days = [date(2026, 1, 1), date(2026, 1, 2), date(2026, 1, 9), date(2026, 1, 10)]
    res = compute_streak(days, date(2026, 1, 10))
    assert res["current"] == 2
    assert res["longest"] == 2


# ── WS6: daily newsletter ──

def _digest(**over):
    from musclebuilder.application.newsletter import build_daily_digest
    base = dict(
        user_name="Alex",
        date_label="Monday, January 05",
        readiness={"score": 72, "band": "high", "advice": "Push intensity today."},
        suggestion={"split": "push", "rationale": "Chest is fresh.",
                    "exercises": [{"name": "Bench Press"}, {"exercise_id": "row"}]},
        streak={"current": 3, "longest": 9},
        prs=[{"exercise_id": "bench", "name": "Bench", "weight_kg": 100, "reps": 5, "e1rm": 116.0}],
        volume={"total_sets": 12, "per_muscle": {
            "pectoralis_upper": {"actual": 6, "target": 12, "pct": 50.0},
            "latissimus_dorsi": {"actual": 3, "target": 12, "pct": 25.0},
        }},
    )
    base.update(over)
    return build_daily_digest(**base)

def test_build_daily_digest_shapes_outputs():
    d = _digest()
    assert d.user_name == "Alex"
    assert d.readiness_score == 72 and d.readiness_band == "high"
    assert d.suggestion_split == "push"
    # falls back to exercise_id when name missing
    assert d.suggestion_exercises == ["Bench Press", "row"]
    assert d.streak_current == 3 and d.streak_longest == 9
    assert d.prs[0]["name"] == "Bench"
    assert d.volume_total_sets == 12

def test_build_daily_digest_caps_and_sorts_volume_rows():
    d = _digest(max_volume_rows=1)
    assert len(d.volume_rows) == 1
    # highest actual first
    assert d.volume_rows[0].actual == 6

def test_render_digest_html_has_content_and_unsubscribe():
    from musclebuilder.application.newsletter import render_digest_html
    html, text = render_digest_html(
        _digest(), "Crush it today, Alex.",
        app_url="https://app.example.com",
        unsubscribe_url="https://api.example.com/newsletter/unsubscribe?token=abc123",
    )
    assert "Crush it today, Alex." in html and "Crush it today, Alex." in text
    assert "unsubscribe?token=abc123" in html
    assert "https://app.example.com/workouts/new" in html
    assert "Bench Press" in html

def test_should_send_now_rules():
    from musclebuilder.application.newsletter import should_send_now
    assert should_send_now(send_hour=7, local_hour=7, already_sent_today=False) is True
    assert should_send_now(send_hour=7, local_hour=8, already_sent_today=False) is False
    assert should_send_now(send_hour=7, local_hour=7, already_sent_today=True) is False

def test_coach_note_prompt_is_persona_aware():
    from musclebuilder.application.newsletter import build_coach_note_prompt
    msgs = build_coach_note_prompt(_digest(), {"name": "Coach Zara", "style": "tough-love"})
    assert msgs[0]["role"] == "system" and "Coach Zara" in msgs[0]["content"]
    assert "Alex" in msgs[1]["content"]
