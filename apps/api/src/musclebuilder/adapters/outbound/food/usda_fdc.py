from __future__ import annotations

import httpx

from musclebuilder.config import settings
from musclebuilder.domain.nutrition import FoodItem


class USDAFDCClient:
    BASE = "https://api.nal.usda.gov/fdc/v1"

    async def search(self, query: str, limit: int = 20) -> list[FoodItem]:
        if not settings.usda_fdc_api_key:
            return [
                FoodItem(id="chicken_breast", name="Chicken Breast (grilled)", kcal_per_100g=165, protein_g=31, carbs_g=0, fat_g=3.6),
                FoodItem(id="brown_rice", name="Brown Rice (cooked)", kcal_per_100g=112, protein_g=2.6, carbs_g=24, fat_g=0.9),
                FoodItem(id="greek_yogurt", name="Greek Yogurt (plain)", kcal_per_100g=59, protein_g=10, carbs_g=3.6, fat_g=0.4),
            ]
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{self.BASE}/foods/search",
                params={"api_key": settings.usda_fdc_api_key, "query": query, "pageSize": limit},
            )
            r.raise_for_status()
            data = r.json()
        items = []
        for food in data.get("foods", []):
            nutrients = {n["nutrientName"]: n["value"] for n in food.get("foodNutrients", [])}
            items.append(
                FoodItem(
                    id=str(food["fdcId"]),
                    fdc_id=food["fdcId"],
                    name=food.get("description", "Unknown"),
                    kcal_per_100g=nutrients.get("Energy", 0),
                    protein_g=nutrients.get("Protein", 0),
                    carbs_g=nutrients.get("Carbohydrate, by difference", 0),
                    fat_g=nutrients.get("Total lipid (fat)", 0),
                )
            )
        return items

    async def get(self, fdc_id: int) -> FoodItem | None:
        results = await self.search(str(fdc_id), 1)
        return results[0] if results else None
