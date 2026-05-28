from musclebuilder.application import catalogs
from musclebuilder.application.day_suggester import suggest_day
from uuid import uuid4


def test_foods_count():
    assert len(catalogs.list_foods(limit=100)) >= 50


def test_schedule_templates():
    assert len(catalogs.list_schedule_templates()) >= 15


def test_equipment_presets():
    assert len(catalogs.list_equipment_presets()) == 8


def test_exercise_filter():
    items = catalogs.list_exercises_enriched(muscle="pectoralis_upper", limit=10)
    assert len(items) >= 1


def test_suggest_day_first_time():
    result = suggest_day(uuid4(), __import__("datetime").date.today(), {}, [], [], [])
    assert "split" in result
    assert "first_time" in result.get("reason_codes", []) or result["split"] == "rest"
