from __future__ import annotations

from fastapi import APIRouter, Depends, UploadFile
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


library_router = APIRouter(prefix="/library", tags=["library"])


@library_router.get("/recovery")
async def recovery_facts():
    from musclebuilder.seeds.load import load_json
    return load_json("recovery_facts.json")


@library_router.get("/tricks")
async def tricks():
    from musclebuilder.seeds.load import load_json
    return load_json("tricks.json")


programs_router = APIRouter(prefix="/programs", tags=["programs"])


@programs_router.get("")
async def list_programs():
    from musclebuilder.seeds.load import load_json
    return load_json("programs.json")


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
