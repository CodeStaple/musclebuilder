#!/usr/bin/env python3
"""One-off generator for catalog seed JSON files."""
from __future__ import annotations

import json
from pathlib import Path

SEEDS = Path(__file__).resolve().parents[1] / "src" / "musclebuilder" / "seeds"


def write(name: str, data: object) -> None:
    path = SEEDS / name
    path.write_text(json.dumps(data, indent=2) + "\n")
    print(f"wrote {path} ({len(data) if isinstance(data, list) else 'obj'})")


def foods() -> list[dict]:
    items = [
        ("egg_whole", "Whole egg", 78, 6, 0.6, 5.3, "protein"),
        ("egg_white", "Egg whites", 52, 11, 0.7, 0.2, "protein"),
        ("chicken_breast", "Chicken breast", 165, 31, 0, 3.6, "protein"),
        ("turkey_breast", "Turkey breast", 135, 30, 0, 1, "protein"),
        ("salmon", "Salmon fillet", 208, 20, 0, 13, "protein"),
        ("tuna_canned", "Canned tuna", 116, 26, 0, 1, "protein"),
        ("ground_beef_lean", "Lean ground beef", 250, 26, 0, 15, "protein"),
        ("whey_isolate", "Whey protein isolate", 120, 27, 2, 1, "protein"),
        ("greek_yogurt", "Greek yogurt 0%", 59, 10, 3.6, 0.4, "protein"),
        ("cottage_cheese", "Cottage cheese", 98, 11, 3.4, 4.3, "protein"),
        ("tofu_firm", "Firm tofu", 144, 15, 3, 8, "protein"),
        ("lentils_cooked", "Cooked lentils", 116, 9, 20, 0.4, "protein"),
        ("oats_rolled", "Rolled oats", 389, 17, 66, 7, "carb"),
        ("white_rice", "White rice cooked", 130, 2.7, 28, 0.3, "carb"),
        ("brown_rice", "Brown rice cooked", 112, 2.6, 24, 0.9, "carb"),
        ("sweet_potato", "Sweet potato", 86, 1.6, 20, 0.1, "carb"),
        ("potato", "Potato", 77, 2, 17, 0.1, "carb"),
        ("pasta_cooked", "Pasta cooked", 131, 5, 25, 1.1, "carb"),
        ("bread_whole", "Whole wheat bread", 247, 13, 41, 3.4, "carb"),
        ("banana", "Banana", 89, 1.1, 23, 0.3, "fruit"),
        ("apple", "Apple", 52, 0.3, 14, 0.2, "fruit"),
        ("berries_mixed", "Mixed berries", 57, 0.7, 14, 0.3, "fruit"),
        ("orange", "Orange", 47, 0.9, 12, 0.1, "fruit"),
        ("avocado", "Avocado", 160, 2, 9, 15, "fat"),
        ("olive_oil", "Olive oil", 884, 0, 0, 100, "fat"),
        ("peanut_butter", "Peanut butter", 588, 25, 20, 50, "fat"),
        ("almonds", "Almonds", 579, 21, 22, 50, "fat"),
        ("walnuts", "Walnuts", 654, 15, 14, 65, "fat"),
        ("cheddar", "Cheddar cheese", 403, 25, 1.3, 33, "fat"),
        ("mozzarella", "Mozzarella", 280, 28, 3, 17, "fat"),
        ("broccoli", "Broccoli", 34, 2.8, 7, 0.4, "veg"),
        ("spinach", "Spinach", 23, 2.9, 3.6, 0.4, "veg"),
        ("mixed_salad", "Mixed salad", 15, 1.4, 2.9, 0.2, "veg"),
        ("protein_bar", "Protein bar", 400, 30, 35, 12, "snack"),
        ("rice_cakes", "Rice cakes", 387, 8, 82, 2.8, "snack"),
        ("honey", "Honey", 304, 0.3, 82, 0, "snack"),
        ("dark_chocolate", "Dark chocolate 85%", 598, 7.8, 46, 43, "snack"),
        ("milk_whole", "Whole milk", 61, 3.2, 4.8, 3.3, "protein"),
        ("milk_skim", "Skim milk", 34, 3.4, 5, 0.1, "protein"),
        ("casein", "Casein protein", 360, 78, 6, 2, "protein"),
        ("quinoa", "Quinoa cooked", 120, 4.4, 21, 1.9, "carb"),
        ("bagel", "Bagel", 250, 10, 48, 1.5, "carb"),
        ("granola", "Granola", 471, 10, 64, 20, "snack"),
        ("beef_jerky", "Beef jerky", 410, 33, 11, 26, "protein"),
        ("hummus", "Hummus", 166, 8, 14, 10, "snack"),
        ("edamame", "Edamame", 121, 12, 9, 5, "protein"),
        ("shrimp", "Shrimp", 99, 24, 0.2, 0.3, "protein"),
        ("pork_tenderloin", "Pork tenderloin", 143, 26, 0, 3.5, "protein"),
        ("cod", "Cod", 82, 18, 0, 0.7, "protein"),
        ("coconut_oil", "Coconut oil", 862, 0, 0, 100, "fat"),
    ]
    return [
        {
            "id": i,
            "name": n,
            "serving_g": 100,
            "kcal": k,
            "protein_g": p,
            "carbs_g": c,
            "fat_g": f,
            "category": cat,
        }
        for i, n, k, p, c, f, cat in items
    ]


def meal_templates() -> list[dict]:
    return [
        {
            "id": "high_protein_breakfast",
            "name": "High-protein breakfast",
            "kcal": 520,
            "protein_g": 48,
            "carbs_g": 35,
            "fat_g": 18,
            "foods": [{"food_id": "egg_whole", "grams": 150}, {"food_id": "oats_rolled", "grams": 60}, {"food_id": "banana", "grams": 120}],
        },
        {
            "id": "cut_lunch",
            "name": "Cut lunch bowl",
            "kcal": 450,
            "protein_g": 45,
            "carbs_g": 40,
            "fat_g": 12,
            "foods": [{"food_id": "chicken_breast", "grams": 180}, {"food_id": "brown_rice", "grams": 150}, {"food_id": "broccoli", "grams": 150}],
        },
        {
            "id": "pre_workout_snack",
            "name": "Pre-workout snack",
            "kcal": 280,
            "protein_g": 25,
            "carbs_g": 35,
            "fat_g": 5,
            "foods": [{"food_id": "greek_yogurt", "grams": 200}, {"food_id": "banana", "grams": 100}],
        },
        {
            "id": "post_workout_shake",
            "name": "Post-workout shake",
            "kcal": 380,
            "protein_g": 40,
            "carbs_g": 45,
            "fat_g": 4,
            "foods": [{"food_id": "whey_isolate", "grams": 35}, {"food_id": "banana", "grams": 120}, {"food_id": "milk_skim", "grams": 250}],
        },
        {
            "id": "bulk_dinner",
            "name": "Bulk dinner",
            "kcal": 750,
            "protein_g": 50,
            "carbs_g": 80,
            "fat_g": 22,
            "foods": [{"food_id": "ground_beef_lean", "grams": 200}, {"food_id": "white_rice", "grams": 250}, {"food_id": "avocado", "grams": 80}],
        },
        {
            "id": "mediterranean_lunch",
            "name": "Mediterranean lunch",
            "kcal": 520,
            "protein_g": 38,
            "carbs_g": 45,
            "fat_g": 20,
            "foods": [{"food_id": "salmon", "grams": 150}, {"food_id": "quinoa", "grams": 150}, {"food_id": "mixed_salad", "grams": 100}],
        },
        {
            "id": "vegetarian_bowl",
            "name": "Vegetarian protein bowl",
            "kcal": 480,
            "protein_g": 32,
            "carbs_g": 55,
            "fat_g": 14,
            "foods": [{"food_id": "tofu_firm", "grams": 200}, {"food_id": "lentils_cooked", "grams": 150}, {"food_id": "spinach", "grams": 100}],
        },
        {
            "id": "overnight_oats",
            "name": "Overnight oats",
            "kcal": 420,
            "protein_g": 28,
            "carbs_g": 55,
            "fat_g": 12,
            "foods": [{"food_id": "oats_rolled", "grams": 80}, {"food_id": "greek_yogurt", "grams": 150}, {"food_id": "berries_mixed", "grams": 100}],
        },
        {
            "id": "tuna_salad",
            "name": "Tuna salad wrap",
            "kcal": 390,
            "protein_g": 42,
            "carbs_g": 30,
            "fat_g": 10,
            "foods": [{"food_id": "tuna_canned", "grams": 150}, {"food_id": "bread_whole", "grams": 80}, {"food_id": "mixed_salad", "grams": 80}],
        },
        {
            "id": "steak_and_potato",
            "name": "Steak & potato",
            "kcal": 680,
            "protein_g": 48,
            "carbs_g": 55,
            "fat_g": 28,
            "foods": [{"food_id": "ground_beef_lean", "grams": 180}, {"food_id": "sweet_potato", "grams": 250}],
        },
        {
            "id": "light_dinner",
            "name": "Light dinner",
            "kcal": 320,
            "protein_g": 40,
            "carbs_g": 15,
            "fat_g": 10,
            "foods": [{"food_id": "cod", "grams": 200}, {"food_id": "broccoli", "grams": 200}],
        },
        {
            "id": "snack_plate",
            "name": "Snack plate",
            "kcal": 350,
            "protein_g": 20,
            "carbs_g": 25,
            "fat_g": 20,
            "foods": [{"food_id": "cottage_cheese", "grams": 150}, {"food_id": "almonds", "grams": 30}, {"food_id": "apple", "grams": 150}],
        },
        {
            "id": "pasta_meal",
            "name": "Chicken pasta",
            "kcal": 620,
            "protein_g": 45,
            "carbs_g": 75,
            "fat_g": 14,
            "foods": [{"food_id": "chicken_breast", "grams": 160}, {"food_id": "pasta_cooked", "grams": 250}],
        },
        {
            "id": "rice_bowl",
            "name": "Rice & eggs bowl",
            "kcal": 550,
            "protein_g": 28,
            "carbs_g": 70,
            "fat_g": 16,
            "foods": [{"food_id": "white_rice", "grams": 200}, {"food_id": "egg_whole", "grams": 150}],
        },
        {
            "id": "casein_before_bed",
            "name": "Casein before bed",
            "kcal": 280,
            "protein_g": 35,
            "carbs_g": 15,
            "fat_g": 8,
            "foods": [{"food_id": "casein", "grams": 40}, {"food_id": "peanut_butter", "grams": 15}],
        },
        {
            "id": "jerky_carbs",
            "name": "Jerky + carbs",
            "kcal": 400,
            "protein_g": 35,
            "carbs_g": 45,
            "fat_g": 8,
            "foods": [{"food_id": "beef_jerky", "grams": 60}, {"food_id": "rice_cakes", "grams": 40}],
        },
        {
            "id": "shrimp_stirfry",
            "name": "Shrimp stir-fry",
            "kcal": 420,
            "protein_g": 38,
            "carbs_g": 40,
            "fat_g": 10,
            "foods": [{"food_id": "shrimp", "grams": 180}, {"food_id": "white_rice", "grams": 150}, {"food_id": "broccoli", "grams": 120}],
        },
        {
            "id": "turkey_meal_prep",
            "name": "Turkey meal prep",
            "kcal": 500,
            "protein_g": 48,
            "carbs_g": 45,
            "fat_g": 12,
            "foods": [{"food_id": "turkey_breast", "grams": 200}, {"food_id": "sweet_potato", "grams": 180}],
        },
        {
            "id": "protein_oats",
            "name": "Protein oats",
            "kcal": 450,
            "protein_g": 35,
            "carbs_g": 50,
            "fat_g": 10,
            "foods": [{"food_id": "oats_rolled", "grams": 70}, {"food_id": "whey_isolate", "grams": 30}, {"food_id": "milk_skim", "grams": 200}],
        },
        {
            "id": "hummus_plate",
            "name": "Hummus & veg plate",
            "kcal": 380,
            "protein_g": 18,
            "carbs_g": 40,
            "fat_g": 18,
            "foods": [{"food_id": "hummus", "grams": 120}, {"food_id": "bread_whole", "grams": 60}, {"food_id": "mixed_salad", "grams": 150}],
        },
    ]


def schedule_templates() -> list[dict]:
    def e(wd: int, kind: str, split: str | None, ex: list[str]) -> dict:
        return {"weekday": wd, "kind": kind, "split": split, "exercises": ex}

    return [
        {
            "id": "ppl_6",
            "name": "Push Pull Legs (6-day)",
            "days_per_week": 6,
            "description": "Classic PPL twice per week.",
            "entries": [
                e(0, "training", "push", ["barbell_bench_press", "overhead_press", "incline_dumbbell_press", "lateral_raise", "triceps_pushdown"]),
                e(1, "training", "pull", ["barbell_row", "lat_pulldown", "cable_row", "face_pull", "barbell_curl"]),
                e(2, "training", "legs", ["barbell_back_squat", "romanian_deadlift", "leg_press", "leg_curl", "standing_calf_raise"]),
                e(3, "training", "push", ["dumbbell_bench_press", "overhead_press", "cable_fly", "lateral_raise", "skull_crusher"]),
                e(4, "training", "pull", ["pull_up", "seated_cable_row", "lat_pulldown", "rear_delt_fly", "hammer_curl"]),
                e(5, "training", "legs", ["front_squat", "hip_thrust", "bulgarian_split_squat", "leg_extension", "seated_calf_raise"]),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "upper_lower_4",
            "name": "Upper / Lower (4-day)",
            "days_per_week": 4,
            "description": "Balanced 4-day split.",
            "entries": [
                e(0, "training", "upper", ["barbell_bench_press", "barbell_row", "overhead_press", "lat_pulldown", "barbell_curl"]),
                e(1, "training", "lower", ["barbell_back_squat", "romanian_deadlift", "leg_press", "leg_curl", "standing_calf_raise"]),
                e(2, "rest", None, []),
                e(3, "training", "upper", ["incline_dumbbell_press", "cable_row", "lateral_raise", "face_pull", "triceps_pushdown"]),
                e(4, "training", "lower", ["front_squat", "hip_thrust", "walking_lunge", "leg_extension", "seated_calf_raise"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "full_body_3",
            "name": "Full Body (3-day)",
            "days_per_week": 3,
            "description": "Beginner-friendly full body.",
            "entries": [
                e(0, "training", "full_body", ["barbell_back_squat", "barbell_bench_press", "barbell_row", "overhead_press"]),
                e(1, "rest", None, []),
                e(2, "training", "full_body", ["romanian_deadlift", "incline_dumbbell_press", "lat_pulldown", "lateral_raise"]),
                e(3, "rest", None, []),
                e(4, "training", "full_body", ["leg_press", "dumbbell_bench_press", "cable_row", "face_pull"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "bro_split_5",
            "name": "Bro Split (5-day)",
            "days_per_week": 5,
            "description": "One muscle group per day.",
            "entries": [
                e(0, "training", "chest", ["barbell_bench_press", "incline_dumbbell_press", "cable_fly", "machine_chest_press"]),
                e(1, "training", "back", ["barbell_row", "lat_pulldown", "seated_cable_row", "pull_up"]),
                e(2, "training", "legs", ["barbell_back_squat", "leg_press", "leg_curl", "standing_calf_raise"]),
                e(3, "training", "shoulders", ["overhead_press", "lateral_raise", "rear_delt_fly", "face_pull"]),
                e(4, "training", "arms", ["barbell_curl", "hammer_curl", "triceps_pushdown", "skull_crusher"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "push_pull_4",
            "name": "Push / Pull (4-day)",
            "days_per_week": 4,
            "description": "Upper split without dedicated arm day.",
            "entries": [
                e(0, "training", "push", ["barbell_bench_press", "overhead_press", "incline_dumbbell_press", "lateral_raise", "triceps_pushdown"]),
                e(1, "training", "pull", ["barbell_row", "lat_pulldown", "face_pull", "barbell_curl", "hammer_curl"]),
                e(2, "rest", None, []),
                e(3, "training", "push", ["dumbbell_bench_press", "machine_shoulder_press", "cable_fly", "skull_crusher"]),
                e(4, "training", "pull", ["pull_up", "cable_row", "rear_delt_fly", "preacher_curl"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "beginner_lp",
            "name": "Beginner Linear Progression",
            "days_per_week": 3,
            "description": "A/B style LP for novices.",
            "entries": [
                e(0, "training", "full_body", ["barbell_back_squat", "barbell_bench_press", "barbell_row"]),
                e(1, "rest", None, []),
                e(2, "training", "full_body", ["barbell_back_squat", "overhead_press", "deadlift"]),
                e(3, "rest", None, []),
                e(4, "training", "full_body", ["barbell_back_squat", "barbell_bench_press", "barbell_row"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "home_only",
            "name": "Home Gym Only",
            "days_per_week": 4,
            "description": "Dumbbells and bodyweight focus.",
            "entries": [
                e(0, "training", "upper", ["push_up", "dumbbell_bench_press", "dumbbell_row", "lateral_raise"]),
                e(1, "training", "lower", ["goblet_squat", "romanian_deadlift", "walking_lunge", "standing_calf_raise"]),
                e(2, "rest", None, []),
                e(3, "training", "upper", ["dips", "incline_dumbbell_press", "pull_up", "hammer_curl"]),
                e(4, "training", "lower", ["bulgarian_split_squat", "hip_thrust", "leg_curl", "seated_calf_raise"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "arnold_6",
            "name": "Arnold Split (6-day)",
            "days_per_week": 6,
            "description": "Chest/back, shoulders/arms, legs rotation.",
            "entries": [
                e(0, "training", "chest_back", ["barbell_bench_press", "barbell_row", "incline_dumbbell_press", "lat_pulldown"]),
                e(1, "training", "shoulders_arms", ["overhead_press", "lateral_raise", "barbell_curl", "triceps_pushdown"]),
                e(2, "training", "legs", ["barbell_back_squat", "romanian_deadlift", "leg_press", "standing_calf_raise"]),
                e(3, "training", "chest_back", ["dumbbell_bench_press", "cable_row", "cable_fly", "pull_up"]),
                e(4, "training", "shoulders_arms", ["machine_shoulder_press", "rear_delt_fly", "hammer_curl", "skull_crusher"]),
                e(5, "training", "legs", ["front_squat", "hip_thrust", "leg_extension", "seated_calf_raise"]),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "phul",
            "name": "PHUL (4-day)",
            "days_per_week": 4,
            "description": "Power + hypertrophy upper/lower.",
            "entries": [
                e(0, "training", "upper_power", ["barbell_bench_press", "barbell_row", "overhead_press"]),
                e(1, "training", "lower_power", ["barbell_back_squat", "romanian_deadlift"]),
                e(2, "rest", None, []),
                e(3, "training", "upper_hypertrophy", ["incline_dumbbell_press", "lat_pulldown", "lateral_raise", "barbell_curl"]),
                e(4, "training", "lower_hypertrophy", ["leg_press", "leg_curl", "walking_lunge", "standing_calf_raise"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "calisthenics",
            "name": "Calisthenics",
            "days_per_week": 4,
            "description": "Bodyweight skills and strength.",
            "entries": [
                e(0, "training", "push", ["push_up", "dips", "pike_push_up", "triceps_pushdown"]),
                e(1, "training", "pull", ["pull_up", "inverted_row", "face_pull", "barbell_curl"]),
                e(2, "rest", None, []),
                e(3, "training", "legs", ["goblet_squat", "bulgarian_split_squat", "standing_calf_raise"]),
                e(4, "training", "full_body", ["push_up", "pull_up", "walking_lunge"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "531",
            "name": "5/3/1 Style",
            "days_per_week": 4,
            "description": "Strength-biased main lifts.",
            "entries": [
                e(0, "training", "squat", ["barbell_back_squat", "leg_press", "leg_curl"]),
                e(1, "training", "bench", ["barbell_bench_press", "incline_dumbbell_press", "triceps_pushdown"]),
                e(2, "rest", None, []),
                e(3, "training", "deadlift", ["deadlift", "romanian_deadlift", "hip_thrust"]),
                e(4, "training", "press", ["overhead_press", "lateral_raise", "barbell_row"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "conjugate",
            "name": "Conjugate (4-day)",
            "days_per_week": 4,
            "description": "Max effort + dynamic effort rotation.",
            "entries": [
                e(0, "training", "max_effort_upper", ["barbell_bench_press", "barbell_row"]),
                e(1, "training", "max_effort_lower", ["barbell_back_squat", "deadlift"]),
                e(2, "rest", None, []),
                e(3, "training", "dynamic_upper", ["dumbbell_bench_press", "lat_pulldown", "face_pull"]),
                e(4, "training", "dynamic_lower", ["front_squat", "leg_press", "standing_calf_raise"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "maintenance_2",
            "name": "Maintenance (2-day)",
            "days_per_week": 2,
            "description": "Minimum effective dose.",
            "entries": [
                e(0, "training", "full_body", ["barbell_back_squat", "barbell_bench_press", "barbell_row"]),
                e(1, "rest", None, []),
                e(2, "rest", None, []),
                e(3, "training", "full_body", ["romanian_deadlift", "overhead_press", "lat_pulldown"]),
                e(4, "rest", None, []),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "athlete_5",
            "name": "Athlete Hybrid (5-day)",
            "days_per_week": 5,
            "description": "Strength + conditioning balance.",
            "entries": [
                e(0, "training", "lower", ["barbell_back_squat", "romanian_deadlift", "walking_lunge"]),
                e(1, "training", "upper", ["barbell_bench_press", "barbell_row", "overhead_press"]),
                e(2, "training", "conditioning", ["goblet_squat", "push_up", "pull_up"]),
                e(3, "training", "lower", ["front_squat", "hip_thrust", "leg_curl"]),
                e(4, "training", "upper", ["incline_dumbbell_press", "cable_row", "lateral_raise"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "glute_focus",
            "name": "Glute Focus (4-day)",
            "days_per_week": 4,
            "description": "Posterior chain emphasis.",
            "entries": [
                e(0, "training", "glutes", ["hip_thrust", "romanian_deadlift", "bulgarian_split_squat"]),
                e(1, "training", "upper", ["barbell_bench_press", "lat_pulldown", "face_pull"]),
                e(2, "rest", None, []),
                e(3, "training", "glutes", ["barbell_back_squat", "leg_press", "walking_lunge"]),
                e(4, "training", "upper", ["overhead_press", "cable_row", "lateral_raise"]),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
        {
            "id": "deload_week",
            "name": "Deload Week",
            "days_per_week": 3,
            "description": "Reduced volume recovery week.",
            "entries": [
                e(0, "training", "full_body", ["leg_press", "machine_chest_press", "lat_pulldown"]),
                e(1, "rest", None, []),
                e(2, "training", "full_body", ["goblet_squat", "dumbbell_bench_press", "cable_row"]),
                e(3, "rest", None, []),
                e(4, "rest", None, []),
                e(5, "rest", None, []),
                e(6, "rest", None, []),
            ],
        },
    ]


def equipment_presets() -> list[dict]:
    all_eq = json.loads((SEEDS / "technogym.json").read_text()) if (SEEDS / "technogym.json").exists() else []
    all_ids = [x["id"] for x in all_eq]
    return [
        {"id": "bodyweight_only", "name": "Bodyweight only", "description": "No equipment needed.", "equipment_ids": []},
        {"id": "dumbbells_bench", "name": "Dumbbells + bench", "description": "Home basics.", "equipment_ids": [i for i in all_ids if "bench" in i or "dumbbell" in i.lower()][:8]},
        {
            "id": "home_gym",
            "name": "Home gym (rack + bar + DBs)",
            "description": "Rack, barbell, dumbbells.",
            "equipment_ids": [i for i in all_ids if any(k in i for k in ("rack", "bar", "bench", "dumbbell"))][:15],
        },
        {"id": "full_commercial", "name": "Full commercial gym", "description": "All Technogym catalog.", "equipment_ids": all_ids},
        {"id": "travel_hotel", "name": "Travel / hotel", "description": "Minimal hotel gym.", "equipment_ids": [i for i in all_ids if any(k in i for k in ("cable", "dumbbell", "bench"))][:10]},
        {"id": "outdoor_calisthenics", "name": "Outdoor calisthenics", "description": "Bars and bodyweight.", "equipment_ids": []},
        {"id": "resistance_bands", "name": "Resistance bands", "description": "Bands and anchors.", "equipment_ids": []},
        {"id": "strongman", "name": "Strongman", "description": "Carries, sleds, logs.", "equipment_ids": [i for i in all_ids if "rack" in i or "platform" in i][:12]},
    ]


def exercise_meta() -> list[dict]:
    """Default sets/reps/split tags for common exercises."""
    meta = [
        ("barbell_bench_press", 4, 8, 8, 120, ("push",), ("Retract scapula", "Touch chest")),
        ("barbell_back_squat", 4, 6, 8, 180, ("legs",), ("Brace core", "Knees track toes")),
        ("deadlift", 3, 5, 8, 180, ("pull", "legs"), ("Hinge hips", "Neutral spine")),
        ("overhead_press", 4, 8, 8, 120, ("push",), ("Glutes tight",)),
        ("barbell_row", 4, 8, 8, 90, ("pull",), ("Pull to hip",)),
        ("lat_pulldown", 3, 10, 8, 90, ("pull",), ()),
        ("romanian_deadlift", 3, 10, 8, 120, ("legs", "pull"), ()),
        ("leg_press", 3, 12, 8, 90, ("legs",), ()),
        ("lateral_raise", 3, 15, 8, 60, ("push",), ()),
        ("barbell_curl", 3, 12, 8, 60, ("pull",), ()),
        ("triceps_pushdown", 3, 12, 8, 60, ("push",), ()),
    ]
    return [
        {
            "id": i,
            "default_sets": s,
            "default_reps": r,
            "default_rpe": rpe,
            "default_rest_s": rest,
            "split_tags": list(tags),
            "cues": list(cues),
        }
        for i, s, r, rpe, rest, tags, cues in meta
    ]


if __name__ == "__main__":
    write("foods.json", foods())
    write("meal_templates.json", meal_templates())
    write("schedule_templates.json", schedule_templates())
    write("equipment_presets.json", equipment_presets())
    write("exercise_catalog_meta.json", exercise_meta())
