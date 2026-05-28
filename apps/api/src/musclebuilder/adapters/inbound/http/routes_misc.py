from __future__ import annotations

from fastapi import APIRouter, Depends, Header, UploadFile
from pydantic import BaseModel

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.ai.groq_chat import GroqVisionAdapter
from musclebuilder.adapters.outbound.food.usda_fdc import USDAFDCClient
from musclebuilder.application.calculators import calc_1rm, calc_plate_load, calc_tdee, calc_warmup_sets

router = APIRouter(tags=["misc"])

calc_router = APIRouter(prefix="/calc", tags=["calculators"])


class OneRMRequest(BaseModel):
    weight: float
    reps: int


@calc_router.post("/1rm")
async def one_rm(body: OneRMRequest):
    return calc_1rm(body.weight, body.reps)


class TDeeRequest(BaseModel):
    sex: str
    weight: float
    height: float
    age: int
    activity: str = "moderate"


@calc_router.post("/tdee")
async def tdee(body: TDeeRequest):
    return {"tdee": calc_tdee(body.sex, body.weight, body.height, body.age, body.activity)}


class PlateLoadRequest(BaseModel):
    target: float
    bar_kg: float = 20
    units: str = "kg"


@calc_router.post("/plate-load")
async def plate_load(body: PlateLoadRequest):
    return calc_plate_load(body.target, body.bar_kg, body.units)


class WarmupRequest(BaseModel):
    top_set: float


@calc_router.post("/warmup")
async def warmup(body: WarmupRequest):
    return calc_warmup_sets(body.top_set)


food_router = APIRouter(prefix="/foods", tags=["foods"])


@food_router.get("/search")
async def search_foods(q: str, limit: int = 20):
    client = USDAFDCClient()
    items = await client.search(q, limit)
    return [{"id": i.id, "name": i.name, "kcal_per_100g": i.kcal_per_100g, "protein_g": i.protein_g, "carbs_g": i.carbs_g, "fat_g": i.fat_g} for i in items]


equipment_router = APIRouter(prefix="/equipment", tags=["equipment"])


@equipment_router.get("")
async def list_equipment(line: str | None = None, muscle: str | None = None):
    from musclebuilder.seeds.load import load_json
    items = load_json("technogym.json")
    if line:
        items = [i for i in items if i.get("line") == line]
    if muscle:
        items = [i for i in items if muscle in i.get("primary_muscles", {})]
    return items


@equipment_router.get("/{equipment_id}")
async def get_equipment(equipment_id: str):
    from fastapi import HTTPException

    from musclebuilder.seeds.load import load_json

    items = load_json("technogym.json")
    found = next((i for i in items if i.get("id") == equipment_id), None)
    if not found:
        raise HTTPException(404, "Equipment not found")
    return found


@equipment_router.get("/{equipment_id}/exercises")
async def equipment_exercises(equipment_id: str):
    """List exercises whose seed entry references this equipment_id."""
    from musclebuilder.application import catalogs

    rows = catalogs.list_exercises_enriched(equipment=equipment_id, limit=200)
    return rows


@equipment_router.get("/{equipment_id}/recommendation")
async def equipment_recommendation(
    equipment_id: str,
    authorization: str | None = Header(default=None),
):
    """Personalised plan if Authorization is a valid Bearer token, otherwise
    a cold-start plan derived purely from catalog defaults. Public on purpose:
    signed-out visitors should still see a useful equipment page."""
    from datetime import datetime, timedelta, timezone
    from uuid import UUID

    from fastapi import HTTPException

    from musclebuilder.adapters.inbound.http.middleware.auth_jwt import decode_token
    from musclebuilder.adapters.outbound.db.repositories import SqlWorkoutRepo
    from musclebuilder.adapters.outbound.db.session import SessionLocal
    from musclebuilder.application import catalogs
    from musclebuilder.application.equipment_recommendation import recommend_for_equipment
    from musclebuilder.application.heatmap_compute import compute_current_heatmap
    from musclebuilder.config import settings as _settings
    from musclebuilder.seeds.load import load_json

    items = load_json("technogym.json")
    equipment = next((i for i in items if i.get("id") == equipment_id), None)
    if not equipment:
        raise HTTPException(404, "Equipment not found")

    exercises = catalogs.list_exercises_enriched(equipment=equipment_id, limit=200)

    heatmap: dict[str, float] = {}
    recent_sets: list[dict] = []

    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1]
        try:
            payload = decode_token(token, _settings.jwt_secret)
            if payload.get("type") == "access":
                user_id = UUID(payload["sub"])
                async with SessionLocal() as session:
                    repo = SqlWorkoutRepo(session)
                    since = datetime.now(timezone.utc) - timedelta(days=21)
                    events = await repo.get_stimulus_events(user_id, since)
                    heatmap_vals = compute_current_heatmap(
                        [(ts, stim) for ts, _n, _e, _i, stim in events],
                        datetime.now(timezone.utc),
                    )
                    heatmap = {m: v.heat for m, v in heatmap_vals.items()}
                    recent_sets = await repo.list_sets_for_user(user_id, since)
        except HTTPException:
            pass  # token invalid → fall back to cold start
        except Exception:
            pass

    return recommend_for_equipment(equipment, exercises, heatmap, recent_sets)


library_router = APIRouter(prefix="/library", tags=["library"])


def _merge(by_id: dict, base: dict) -> dict:
    extra = by_id.get(base.get("id"), {})
    return {**base, **extra}


@library_router.get("/recovery")
async def recovery_facts():
    from musclebuilder.seeds.load import load_json
    return load_json("recovery_facts.json")


@library_router.get("/tricks")
async def tricks():
    from musclebuilder.seeds.load import load_json
    base = load_json("tricks.json")
    meta = {m["id"]: m for m in load_json("tricks_meta.json")}
    return [_merge(meta, t) for t in base]


@library_router.get("/tricks/{trick_id}")
async def trick_detail(trick_id: str):
    from fastapi import HTTPException

    from musclebuilder.seeds.load import load_json

    base_items = load_json("tricks.json")
    base = next((t for t in base_items if t.get("id") == trick_id), None)
    if not base:
        raise HTTPException(404, "Trick not found")
    meta = {m["id"]: m for m in load_json("tricks_meta.json")}
    return _merge(meta, base)


programs_router = APIRouter(prefix="/programs", tags=["programs"])


@programs_router.get("")
async def list_programs():
    from musclebuilder.seeds.load import load_json
    base = load_json("programs.json")
    meta = {m["id"]: m for m in load_json("programs_meta.json")}
    out = []
    for p in base:
        merged = _merge(meta, p)
        # Don't include the full days[] in list view to keep payload light.
        if "structure" in merged:
            merged = {**merged, "structure": {**merged["structure"], "days": []}}
        out.append(merged)
    return out


@programs_router.get("/{program_id}")
async def program_detail(program_id: str):
    from fastapi import HTTPException

    from musclebuilder.application import catalogs
    from musclebuilder.seeds.load import load_json

    base_items = load_json("programs.json")
    base = next((p for p in base_items if p.get("id") == program_id), None)
    if not base:
        raise HTTPException(404, "Program not found")
    meta = {m["id"]: m for m in load_json("programs_meta.json")}
    merged = _merge(meta, base)

    # Enrich each exercise in each day with the catalog name + cues + primary muscles.
    enriched_days = []
    for day in (merged.get("structure", {}) or {}).get("days", []) or []:
        ex_rows = []
        for ex in day.get("exercises", []) or []:
            eid = ex.get("exercise_id", "")
            full = catalogs.get_exercise_enriched(eid) or {}
            ex_rows.append(
                {
                    "exercise_id": eid,
                    "name": full.get("name") or eid.replace("_", " ").title(),
                    "sets": ex.get("sets"),
                    "reps": ex.get("reps"),
                    "primary_muscles": list((full.get("primary_muscles") or {}).keys()),
                    "cues": list(full.get("cues") or []),
                    "rest_s": full.get("default_rest_s", 90),
                }
            )
        enriched_days.append({**day, "exercises": ex_rows})

    merged["structure"] = {**merged.get("structure", {}), "days": enriched_days}
    return merged


@programs_router.post("/{program_id}/apply")
async def apply_program(program_id: str):
    """Stub: a real implementation would seed schedule_entries for the user
    using the program's day layout. For now confirm the request and surface
    the next step to the UI."""
    from fastapi import HTTPException

    from musclebuilder.seeds.load import load_json

    base_items = load_json("programs.json")
    base = next((p for p in base_items if p.get("id") == program_id), None)
    if not base:
        raise HTTPException(404, "Program not found")
    return {
        "ok": True,
        "program_id": program_id,
        "note": "Program applied. Open Schedule to confirm day assignments.",
    }


exercises_router = APIRouter(prefix="/exercises", tags=["exercises"])


@exercises_router.get("")
async def list_exercises():
    from musclebuilder.seeds.load import load_json
    return load_json("exercises.json")


nutrition_router = APIRouter(prefix="/nutrition", tags=["nutrition"])


@nutrition_router.post("/photo")
async def analyze_food_photo(file: UploadFile):
    adapter = GroqVisionAdapter()
    data = await file.read()
    return await adapter.analyze_food(data, file.content_type or "image/jpeg")


ops_router = APIRouter(prefix="/ops", tags=["ops"])


@ops_router.get("/healthz")
async def healthz():
    return {"status": "ok"}


@ops_router.get("/metrics")
async def metrics():
    from prometheus_client import generate_latest, CONTENT_TYPE_LATEST
    from fastapi.responses import Response
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
