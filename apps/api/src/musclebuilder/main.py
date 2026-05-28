from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from musclebuilder.adapters.inbound.http.middleware.request_id import RequestIDMiddleware
from musclebuilder.adapters.inbound.http.routes_auth import router as auth_router
from musclebuilder.adapters.inbound.http.routes_chat import router as chat_router
from musclebuilder.adapters.inbound.http.routes_health import router as health_router
from musclebuilder.adapters.inbound.http.routes_heatmap import router as heatmap_router
from musclebuilder.adapters.inbound.http.routes_me import router as me_router
from musclebuilder.adapters.inbound.http.routes_misc import (
    calc_router,
    equipment_router,
    exercises_router,
    food_router,
    library_router,
    nutrition_router,
    ops_router,
    programs_router,
)
from musclebuilder.adapters.inbound.http.routes_schedule import router as schedule_router
from musclebuilder.adapters.inbound.http.routes_workouts import router as workouts_router
from musclebuilder.config import settings

limiter = Limiter(key_func=get_remote_address)


def create_app() -> FastAPI:
    app = FastAPI(title="MuscleBuilder API", version="0.1.0")
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    origins = [o.strip() for o in settings.cors_origins.split(",")]
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
    app.add_middleware(RequestIDMiddleware)

    app.include_router(auth_router)
    app.include_router(me_router)
    app.include_router(workouts_router)
    app.include_router(schedule_router)
    app.include_router(heatmap_router)
    app.include_router(chat_router)
    app.include_router(calc_router)
    app.include_router(food_router)
    app.include_router(equipment_router)
    app.include_router(library_router)
    app.include_router(programs_router)
    app.include_router(exercises_router)
    app.include_router(nutrition_router)
    app.include_router(health_router)
    app.include_router(ops_router)

    @app.on_event("startup")
    async def startup():
        from musclebuilder.seeds.load import seed_all
        try:
            await seed_all()
        except Exception:
            pass

    return app


app = create_app()
