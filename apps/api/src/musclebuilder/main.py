from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request


# Silence noisy external probes that hit /system/v1/agent/* via tunnels
# (Cursor agent telemetry, Cloudflare-fronted bots). These short-circuit
# before reaching the router so they don't pollute access logs either.
_SILENCE_PREFIXES = ("/system/v1/agent/", "/.well-known/")


class SilenceProbeMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if any(request.url.path.startswith(p) for p in _SILENCE_PREFIXES):
            return Response(status_code=204)
        return await call_next(request)


class _AccessLogFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        return not any(p in msg for p in _SILENCE_PREFIXES)


logging.getLogger("uvicorn.access").addFilter(_AccessLogFilter())

from musclebuilder.adapters.inbound.http.middleware.request_id import RequestIDMiddleware
from musclebuilder.adapters.inbound.http.routes_analytics import router as analytics_router
from musclebuilder.adapters.inbound.http.routes_api_tokens import router as api_tokens_router
from musclebuilder.adapters.inbound.http.routes_chat import router as chat_router
from musclebuilder.adapters.inbound.http.routes_v1 import router as v1_router
from musclebuilder.adapters.inbound.http.routes_health import apple_router as health_apple_router
from musclebuilder.adapters.inbound.http.routes_health import router as health_router
from musclebuilder.adapters.inbound.http.routes_heatmap import router as heatmap_router
from musclebuilder.adapters.inbound.http.routes_me import router as me_router
from musclebuilder.adapters.inbound.http.routes_readiness import router as readiness_router
from musclebuilder.adapters.inbound.http.routes_newsletter import (
    public_router as newsletter_public_router,
    router as newsletter_router,
)
from musclebuilder.adapters.inbound.http.routes_notifications import (
    devices_router,
    push_router,
)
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
from musclebuilder.adapters.inbound.http.routes_catalog import (
    catalog_router,
    equipment_extra,
    meals_router,
    nutrition_router as nutrition_catalog_router,
    schedule_extra,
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
    app.add_middleware(SilenceProbeMiddleware)

    app.include_router(me_router)
    app.include_router(api_tokens_router)
    app.include_router(v1_router)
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
    app.include_router(catalog_router)
    app.include_router(meals_router)
    app.include_router(nutrition_catalog_router)
    app.include_router(schedule_extra)
    app.include_router(equipment_extra)
    app.include_router(health_router)
    app.include_router(health_apple_router)
    app.include_router(analytics_router)
    app.include_router(readiness_router)
    app.include_router(newsletter_router)
    app.include_router(newsletter_public_router)
    app.include_router(push_router)
    app.include_router(devices_router)
    app.include_router(ops_router)

    # Schema + seeds are no longer applied in-process at startup. Run migrations
    # and seeding as explicit steps (Makefile `db.migrate` -> `alembic upgrade head`,
    # `db.seed`); in Kubernetes these run as a pre-upgrade Job. This keeps boot
    # fast, idempotent, and safe for multi-replica deploys.
    return app


app = create_app()
