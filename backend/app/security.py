import base64
import hashlib
import hmac
import json
import os
import time
from dotenv import load_dotenv

load_dotenv()

SESSION_COOKIE_NAME = "camp_it_auth"
SESSION_TTL_SECONDS = 7 * 24 * 60 * 60


def _get_signing_secret() -> str:
    return (
        os.getenv("SESSION_SECRET")
        or os.getenv("GOOGLE_CLIENT_SECRET")
        or "local-dev-insecure-secret"
    )


def create_session_token(leader_id: int, email: str) -> str:
    payload = json.dumps(
        {
            "leader_id": leader_id,
            "email": email,
            "exp": int(time.time()) + SESSION_TTL_SECONDS,
        }
    ).encode("utf-8")
    b64 = base64.urlsafe_b64encode(payload).decode("ascii")
    sig = hmac.new(
        _get_signing_secret().encode("utf-8"),
        b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    return f"{b64}.{sig}"


def verify_session_token(token: str | None) -> dict | None:
    if not token:
        return None
    parts = token.split(".", 1)
    if len(parts) != 2:
        return None
    b64, sig = parts
    expected = hmac.new(
        _get_signing_secret().encode("utf-8"),
        b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        data = json.loads(base64.urlsafe_b64decode(b64.encode("ascii")).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        leader_id = data.get("leader_id")
        if not isinstance(leader_id, int):
            return None
        return {"leader_id": leader_id, "email": data.get("email", "")}
    except Exception:
        return None
