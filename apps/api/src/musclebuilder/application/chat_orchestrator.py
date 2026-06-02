from __future__ import annotations

from typing import Any


def _replay_history(history: list[dict]) -> list[dict]:
    """Rebuild a valid chat-completion message sequence from stored history.

    Stored messages keep their ``role`` plus, for tool interactions, a
    ``tool_calls`` payload: a list of call dicts on assistant turns, or a
    ``{"tool_call_id": ...}`` dict on tool-result turns. Replaying these so the
    model sees what it previously previewed/confirmed/looked up is what keeps
    multi-step setup flows from looping (re-asking or re-previewing steps).

    The history window can slice through a tool-call group, so we drop tool
    results that have no matching assistant call inside the window and strip
    assistant ``tool_calls`` whose results fell outside it.
    """
    rebuilt: list[dict] = []
    for msg in history:
        role = msg.get("role")
        content = msg.get("content") or ""
        tool_calls = msg.get("tool_calls")
        if role == "assistant" and isinstance(tool_calls, list) and tool_calls:
            rebuilt.append({"role": "assistant", "content": content, "tool_calls": tool_calls})
        elif role == "tool":
            call_id = tool_calls.get("tool_call_id") if isinstance(tool_calls, dict) else None
            rebuilt.append({"role": "tool", "tool_call_id": call_id or "call_0", "content": content})
        elif role in ("user", "assistant"):
            rebuilt.append({"role": role, "content": content})

    # Which tool results survived the window, and which calls they answer.
    answered_ids = {m["tool_call_id"] for m in rebuilt if m["role"] == "tool"}

    sanitized: list[dict] = []
    seen_call_ids: set[str] = set()
    for m in rebuilt:
        if m["role"] == "assistant" and m.get("tool_calls"):
            kept = [c for c in m["tool_calls"] if c.get("id") in answered_ids]
            if kept:
                seen_call_ids.update(c.get("id") for c in kept)
                sanitized.append({"role": "assistant", "content": m["content"], "tool_calls": kept})
            elif m["content"]:
                sanitized.append({"role": "assistant", "content": m["content"]})
        elif m["role"] == "tool":
            if m["tool_call_id"] in seen_call_ids:
                sanitized.append(m)
            # else: orphaned result whose call was trimmed — drop it
        else:
            sanitized.append(m)
    return sanitized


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
- Screen context (what the user is looking at): {context.get('screen', 'none')}

Help the user plan workouts, log food, understand muscle recovery, and optimize training volume.
When screen context is present (e.g. a selected muscle or exercise), tailor your answer to it.
Use tools when you need to read or write data, then explain the results in plain language.
Writing tools (log_set, log_food) require explicit confirmation: first call them WITHOUT
`confirm`; the system returns a confirmation prompt. Only after the user agrees, call the
same tool again with `confirm: true` to actually persist."""

    messages = [{"role": "system", "content": system}]
    messages.extend(_replay_history(history[-12:]))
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
            "name": "lookup_food",
            "description": "Find foods by name to get their id and macros",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "log_set",
            "description": "Log a single working set. Call without `confirm` first to preview; call again with confirm=true to save.",
            "parameters": {
                "type": "object",
                "properties": {
                    "exercise_id": {"type": "string"},
                    "reps": {"type": "integer"},
                    "weight_kg": {"type": "number"},
                    "rpe": {"type": "number"},
                    "confirm": {"type": "boolean", "description": "Set true to actually persist"},
                },
                "required": ["exercise_id", "reps", "weight_kg"],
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
            "description": "Log food by id and grams. Call without `confirm` first to preview; call again with confirm=true to save.",
            "parameters": {
                "type": "object",
                "properties": {
                    "food_id": {"type": "string"},
                    "grams": {"type": "number"},
                    "confirm": {"type": "boolean", "description": "Set true to actually persist"},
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
    # ── Onboarding / setup tools ──
    {
        "type": "function",
        "function": {
            "name": "list_setup_options",
            "description": "List the valid goals, gym presets, and weekly schedule templates to offer the user during onboarding.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_onboarding_status",
            "description": "Check which setup steps are done (goal, gym profile, schedule, workout, meal, iOS).",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_profile",
            "description": "Update the user's profile. Call without `confirm` first to preview; call again with confirm=true to save.",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "units": {"type": "string", "enum": ["kg", "lb"]},
                    "timezone": {"type": "string", "description": "IANA timezone, e.g. Europe/Berlin"},
                    "experience": {"type": "string", "enum": ["beginner", "intermediate", "advanced"]},
                    "confirm": {"type": "boolean", "description": "Set true to actually persist"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_goal",
            "description": "Set the user's training goal. Call without `confirm` first to preview; call again with confirm=true to save.",
            "parameters": {
                "type": "object",
                "properties": {
                    "type": {"type": "string", "enum": ["hypertrophy", "strength", "cut", "recomp", "maintain"]},
                    "confirm": {"type": "boolean", "description": "Set true to actually persist"},
                },
                "required": ["type"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_gym_preset",
            "description": "Set the user's available equipment from a preset id. Call without `confirm` first to preview; call again with confirm=true to save.",
            "parameters": {
                "type": "object",
                "properties": {
                    "preset_id": {"type": "string"},
                    "confirm": {"type": "boolean", "description": "Set true to actually persist"},
                },
                "required": ["preset_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "apply_schedule_template",
            "description": "Apply a weekly schedule template for the current week. Call without `confirm` first to preview; call again with confirm=true to save.",
            "parameters": {
                "type": "object",
                "properties": {
                    "template_id": {"type": "string"},
                    "confirm": {"type": "boolean", "description": "Set true to actually persist"},
                },
                "required": ["template_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "log_checkin",
            "description": "Record a baseline daily check-in. Call without `confirm` first to preview; call again with confirm=true to save.",
            "parameters": {
                "type": "object",
                "properties": {
                    "energy": {"type": "integer", "description": "1-10"},
                    "sleep_hours": {"type": "number"},
                    "mood": {"type": "integer", "description": "1-10"},
                    "confirm": {"type": "boolean", "description": "Set true to actually persist"},
                },
                "required": ["energy", "sleep_hours", "mood"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "finish_onboarding",
            "description": "Call once the core setup (goal + gym) is done to wrap up onboarding and summarize what was configured.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
]

# Setup writes that must be previewed (confirm_required) before persisting.
SETUP_WRITE_TOOLS = {
    "update_profile",
    "set_goal",
    "set_gym_preset",
    "apply_schedule_template",
    "log_checkin",
}

# The focused tool surface offered during onboarding.
ONBOARDING_TOOL_NAMES = SETUP_WRITE_TOOLS | {
    "list_setup_options",
    "get_onboarding_status",
    "finish_onboarding",
}

ONBOARDING_TOOLS = [t for t in TOOL_DEFINITIONS if t["function"]["name"] in ONBOARDING_TOOL_NAMES]


def build_onboarding_messages(
    user_message: str,
    history: list[dict],
    context: dict[str, Any],
) -> list[dict]:
    system = f"""You are MuscleBuilder's onboarding coach — warm, concise, and encouraging.
Your job is to set up a brand-new user through a short conversation. Current setup state:
- Goal: {context.get('goal', 'not set')}
- Gym equipment: {context.get('equipment', [])}

Rules:
- Ask for ONE thing at a time, in this order: name + units + timezone (profile), training goal,
  experience level, available equipment (gym), weekly schedule, and an optional baseline check-in.
- Keep each message to 1-2 short sentences. Be friendly, never robotic.
- Call `list_setup_options` early so you offer real goals/presets/templates.
- To save anything, call the matching tool FIRST without `confirm` (this previews it to the user);
  only after the user agrees, call the SAME tool again with `confirm: true`.
- Skip any step the user declines. Once goal AND gym are set, call `finish_onboarding` and
  congratulate them.
Do not invent equipment preset ids or template ids — use the ones from `list_setup_options`."""

    messages = [{"role": "system", "content": system}]
    messages.extend(_replay_history(history[-12:]))
    messages.append({"role": "user", "content": user_message})
    return messages
