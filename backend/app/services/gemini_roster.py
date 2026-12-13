import json
import os
import urllib.error
import urllib.request
from typing import Any

DEFAULT_GEMINI_MODEL = "gemini-3.8-flash"


class GeminiConfigError(RuntimeError):
    pass


class GeminiRequestError(RuntimeError):
    pass


def get_gemini_model() -> str:
    return (os.getenv("GEMINI_MODEL") or DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL


def is_gemini_configured() -> bool:
    return bool((os.getenv("GEMINI_API_KEY") or "").strip())


def plan_roster_with_gemini(
    raw_text: str,
    instructions: str | None,
    teams: list[dict[str, Any]],
) -> dict[str, Any]:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise GeminiConfigError(
            "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to backend/.env locally or Vercel Environment Variables in production."
        )

    model = get_gemini_model()
    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        f"?key={api_key}"
    )

    team_lines = [
        f"- id={t['id']}, name=\"{t['name']}\", type={t['kind']}, current_leaders={t['current_count']}"
        for t in teams
    ]
    teams_block = "\n".join(team_lines) if team_lines else "(No teams created yet; set team_id to null.)"

    system_prompt = (
        "You are a camp staffing coordinator assistant. Parse the provided raw roster text "
        "(which may contain names, roles, preferences, emails, or notes) into a clean list of "
        "camp leaders and assign each leader to one of the available teams.\n"
        "Rules:\n"
        "1. Split leaders as evenly as possible across the available teams, accounting for current_leaders.\n"
        "2. Respect explicit role mentions (coord, csj, leader). Default role to 'leader' if unspecified.\n"
        "3. Respect explicit team/station/class preferences when mentioned, while keeping overall team sizes balanced.\n"
        "4. Only use team_id values from the provided team list, or null if no teams exist.\n"
        "5. Keep full_name clean (strip emails, bullet symbols, numbering, and parenthetical notes).\n"
        "6. Provide a concise 4-10 word reason per assignment."
    )

    user_prompt = (
        f"Available teams:\n{teams_block}\n\n"
        f"Coordinator instructions:\n{instructions.strip() if instructions and instructions.strip() else 'Split leaders evenly across teams.'}\n\n"
        f"Raw roster input:\n{raw_text.strip()}"
    )

    body = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "thinkingConfig": {"thinkingLevel": "LOW"},
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "summary": {"type": "STRING"},
                    "assignments": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "full_name": {"type": "STRING"},
                                "role": {
                                    "type": "STRING",
                                    "enum": ["leader", "csj", "coord"],
                                },
                                "team_id": {"type": "INTEGER", "nullable": True},
                                "reason": {"type": "STRING"},
                            },
                            "required": ["full_name", "role", "reason"],
                        },
                    },
                },
                "required": ["summary", "assignments"],
            },
        },
    }

    req = urllib.request.Request(
        endpoint,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=55) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = ""
        try:
            err_body = json.loads(exc.read().decode("utf-8"))
            detail = err_body.get("error", {}).get("message", "")
        except Exception:
            detail = exc.reason or ""
        raise GeminiRequestError(
            f"Gemini API error ({exc.code}): {detail or 'request failed'}"
        ) from exc
    except Exception as exc:
        raise GeminiRequestError(f"Failed to contact Gemini API: {exc}") from exc

    try:
        text = payload["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
    except Exception as exc:
        raise GeminiRequestError("Gemini API returned an unexpected response format.") from exc

    valid_team_ids = {t["id"] for t in teams}
    cleaned_assignments: list[dict[str, Any]] = []
    for item in parsed.get("assignments", []):
        name = str(item.get("full_name", "")).strip()[:120]
        if not name:
            continue
        role = item.get("role", "leader")
        if role not in ("leader", "csj", "coord"):
            role = "leader"
        raw_tid = item.get("team_id")
        team_id = raw_tid if isinstance(raw_tid, int) and raw_tid in valid_team_ids else None
        reason = str(item.get("reason", "")).strip()[:200]
        cleaned_assignments.append(
            {
                "full_name": name,
                "role": role,
                "team_id": team_id,
                "reason": reason,
            }
        )

    return {
        "summary": str(parsed.get("summary", "")).strip()[:300]
        or f"Planned {len(cleaned_assignments)} leader assignments.",
        "assignments": cleaned_assignments,
    }
