"""Anthropic-backed suggestions with strict validation and deterministic fallbacks."""
import json
import os
import re
from anthropic import Anthropic

from .prompts import FORECAST_SYSTEM_PROMPT, PLAN_SYSTEM_PROMPT

DEFAULT_PLAN = [
    {"name": "Feeding", "share_percent": 40, "release_rule": "daily"},
    {"name": "Transport", "share_percent": 25, "release_rule": "daily"},
    {"name": "Data & Airtime", "share_percent": 15, "release_rule": "lump"},
    {"name": "Books", "share_percent": 10, "release_rule": "lump"},
    {"name": "Miscellaneous", "share_percent": 10, "release_rule": "daily"},
]


def _extract_json(text):
    cleaned = text.strip()
    cleaned = re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$", "", cleaned, flags=re.IGNORECASE)
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("The assistant did not return a JSON object.")
    return json.loads(cleaned[start:end + 1])


def _ask_anthropic(system_prompt, user_payload, max_tokens=450):
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        return None
    client = Anthropic(api_key=api_key, timeout=12.0, max_retries=0)
    response = client.messages.create(
        model=os.getenv("ANTHROPIC_MODEL") or "claude-sonnet-4-20250514",
        max_tokens=max_tokens,
        system=system_prompt,
        messages=[{"role": "user", "content": json.dumps(user_payload, ensure_ascii=False)}],
    )
    return "".join(block.text for block in response.content if getattr(block, "type", None) == "text")


def _validate_plan(payload):
    if not isinstance(payload, dict) or not isinstance(payload.get("envelopes"), list):
        raise ValueError("Invalid plan structure.")
    items = payload["envelopes"]
    if not 3 <= len(items) <= 7:
        raise ValueError("A plan must contain between three and seven envelopes.")
    clean, names = [], set()
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("Invalid envelope.")
        raw_name = item.get("name")
        if not isinstance(raw_name, str):
            raise ValueError("Envelope names must be text.")
        name = raw_name.strip()
        share = item.get("share_percent")
        rule = item.get("release_rule")
        if not name or len(name) > 60 or name.lower() in names:
            raise ValueError("Envelope names must be present, unique and at most 60 characters.")
        if not isinstance(share, int) or isinstance(share, bool) or not 0 <= share <= 100:
            raise ValueError("Envelope shares must be whole percentages.")
        if rule not in ("daily", "lump"):
            raise ValueError("Envelope release rule must be daily or lump.")
        names.add(name.lower())
        clean.append({"name": name, "share_percent": share, "release_rule": rule})
    if sum(item["share_percent"] for item in clean) != 100:
        raise ValueError("Envelope shares must total exactly 100 percent.")
    return clean


def suggest_plan(description):
    try:
        raw = _ask_anthropic(PLAN_SYSTEM_PROMPT, {"student_situation": description})
        if not raw:
            raise RuntimeError("Anthropic API is not configured.")
        result = _validate_plan(_extract_json(raw))
        return {"provider": "anthropic", "fallback_used": False, "envelopes": result, "total_share_percent": 100}
    except Exception:
        return {"provider": "fallback", "fallback_used": True, "envelopes": DEFAULT_PLAN, "total_share_percent": 100}


def forecast_wording(forecast_data):
    first = forecast_data.get("first_to_run_out")
    fallback = {
        "message": (
            f"{first['name']} may run low in about {first['estimated_days_until_empty']} days at your recent pace."
            if first else "Your plan is in place. A few recorded spends will make this forecast more useful."
        ),
        "suggestion": (
            f"Check whether you can move a little from a less-used envelope into {first['name']}."
            if first else "Record your everyday spending so your forecast can learn from your actual routine."
        ),
    }
    try:
        raw = _ask_anthropic(FORECAST_SYSTEM_PROMPT, {"forecast": forecast_data}, max_tokens=180)
        if not raw:
            raise RuntimeError("Anthropic API is not configured.")
        result = _extract_json(raw)
        message, suggestion = result.get("message"), result.get("suggestion")
        if not isinstance(message, str) or not 8 <= len(message) <= 240:
            raise ValueError("Invalid forecast message.")
        if not isinstance(suggestion, str) or not 8 <= len(suggestion) <= 240:
            raise ValueError("Invalid forecast suggestion.")
        return {"provider": "anthropic", "fallback_used": False, "message": message, "suggestion": suggestion}
    except Exception:
        return {"provider": "fallback", "fallback_used": True, **fallback}
