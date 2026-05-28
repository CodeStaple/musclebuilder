import pytest
from httpx import ASGITransport, AsyncClient

from musclebuilder.main import app


@pytest.mark.asyncio
async def test_healthz():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/ops/healthz")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_calc_1rm_unauthenticated():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.post("/calc/1rm", json={"weight": 100, "reps": 5})
        assert r.status_code == 200
        assert "average" in r.json()


@pytest.mark.asyncio
async def test_food_search():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/foods/search?q=chicken")
        assert r.status_code == 200
        assert len(r.json()) > 0
