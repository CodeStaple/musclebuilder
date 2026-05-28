from __future__ import annotations

from datetime import datetime
from typing import Any


def build_chat_messages(
    user_message: str,
    history: list[dict],
    context: dict[str, Any],
) -> list[dict]:
    system = f"""You are MuscleBuilder AI, an expert hypertrophy coach.
User context:
- Heatmap: {context.get('heatmap', {})}
- Week plan: {context.get('week_plan', 'none')}
- Macros (7d avg): {context.get('macros_7d', {})}
- Goal: {context.get('goal', 'hypertrophy')}
- Gym equipment: {context.get('equipment', [])}
- Recent PRs: {context.get('prs', [])}

Help the user plan workouts, log food, understand muscle recovery, and optimize training volume.
Use tools when you need to read or write data. Always confirm before mutating state."""

    messages = [{"role": "system", "content": system}]
    for msg in history[-12:]:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": user_message})
    return messages


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "get_heatmap",
            "description": "Get current or predicted muscle heatmap",
            "parameters": {
                "type": "object",
                "properties": {"view": {"type": "string", "enum": ["current", "predicted"]}},
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_week_plan",
            "description": "Get the user's weekly schedule",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "lookup_exercise",
            "description": "Find exercises by name or muscle",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "muscle": {"type": "string"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "log_workout",
            "description": "Log a workout session (requires user confirm)",
            "parameters": {
                "type": "object",
                "properties": {
                    "exercise_id": {"type": "string"},
                    "sets": {"type": "array", "items": {"type": "object"}},
                },
                "required": ["exercise_id", "sets"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_recovery_tip",
            "description": "Get recovery science tip for a muscle group",
            "parameters": {
                "type": "object",
                "properties": {"muscle_group": {"type": "string"}},
                "required": ["muscle_group"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_today_log",
            "description": "Get today's workout sets and meals logged so far",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "log_food",
            "description": "Log food by id and grams",
            "parameters": {
                "type": "object",
                "properties": {
                    "food_id": {"type": "string"},
                    "grams": {"type": "number"},
                },
                "required": ["food_id", "grams"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "suggest_day_workout",
            "description": "Suggest today's workout based on heatmap and history (no AI)",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "suggest_next_set",
            "description": "Suggest next set weight/reps for an exercise",
            "parameters": {
                "type": "object",
                "properties": {"exercise_id": {"type": "string"}},
                "required": ["exercise_id"],
            },
        },
    },
]
