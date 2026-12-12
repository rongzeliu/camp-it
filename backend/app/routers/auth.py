import base64
import hashlib
import hmac
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from app import models
from app.dependencies import get_actor_leader_id, get_db
from app.security import SESSION_COOKIE_NAME, SESSION_TTL_SECONDS, create_session_token

load_dotenv()

router = APIRouter(prefix="/auth", tags=["auth"])

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
OAUTH_SCOPES = "openid email profile https://www.googleapis.com/auth/drive.file"

def _sign_state(return_to: str, secret: str) -> str:
    payload = json.dumps({"return_to": return_to, "exp": int(time.time()) + 600}).encode("utf-8")
    b64 = base64.urlsafe_b64encode(payload).decode("ascii")
    sig = hmac.new(secret.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_state(state: str, secret: str) -> str | None:
    parts = state.split(".", 1)
    if len(parts) != 2:
        return None
    b64, sig = parts
    expected = hmac.new(secret.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        data = json.loads(base64.urlsafe_b64decode(b64.encode("ascii")).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        return_to = data.get("return_to", "/")
        return return_to if isinstance(return_to, str) and return_to.startswith("/") else "/"
    except Exception:
        return None


def _get_oauth_config() -> tuple[str, str, str, str]:
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    client_secret = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
    vercel_host = (
        os.getenv("VERCEL_PROJECT_PRODUCTION_URL") or os.getenv("VERCEL_URL") or ""
    ).strip().rstrip("/")
    vercel_url = f"https://{vercel_host}" if vercel_host else ""
    default_frontend = vercel_url or "http://localhost:5173"
    default_redirect = (
        f"{vercel_url}/api/auth/google/callback"
        if vercel_url
        else "http://localhost:8000/auth/google/callback"
    )
    redirect_uri = (os.getenv("GOOGLE_REDIRECT_URI") or default_redirect).strip()
    frontend_url = (os.getenv("FRONTEND_URL") or default_frontend).strip().rstrip("/")
    return client_id, client_secret, redirect_uri, frontend_url


@router.get("/google/status")
def google_oauth_status():
    client_id, client_secret, redirect_uri, _ = _get_oauth_config()
    return {
        "configured": bool(client_id and client_secret),
        "redirect_uri": redirect_uri,
    }


@router.get("/google/login")
def google_login(return_to: str = Query(default="/")):
    client_id, client_secret, redirect_uri, _ = _get_oauth_config()
    if not client_id or not client_secret:
        raise HTTPException(status_code=503, detail="Google OAuth is not configured")

    safe_return = return_to if return_to.startswith("/") else "/"
    state = _sign_state(safe_return, client_secret)

    params = urllib.parse.urlencode(
        {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": OAUTH_SCOPES,
            "access_type": "offline",
            "prompt": "consent",
            "state": state,
        }
    )
    return RedirectResponse(url=f"{GOOGLE_AUTH_URL}?{params}")


@router.get("/google/callback")
def google_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
):
    client_id, client_secret, redirect_uri, frontend_url = _get_oauth_config()
    if error:
        return RedirectResponse(
            url=f"{frontend_url}/auth/callback?error={urllib.parse.quote(error)}"
        )
    if not code or not state:
        return RedirectResponse(url=f"{frontend_url}/")

    return_to = _verify_state(state, client_secret)
    if return_to is None:
        raise HTTPException(status_code=400, detail="Invalid or expired OAuth state")

    token_body = urllib.parse.urlencode(
        {
            "code": code,
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        }
    ).encode("utf-8")

    try:
        token_req = urllib.request.Request(
            GOOGLE_TOKEN_URL,
            data=token_body,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with urllib.request.urlopen(token_req, timeout=10) as res:
            tokens = json.loads(res.read().decode("utf-8"))

        access_token = tokens["access_token"]
        refresh_token = tokens.get("refresh_token")

        userinfo_req = urllib.request.Request(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        with urllib.request.urlopen(userinfo_req, timeout=10) as res:
            userinfo = json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="ignore")
        raise HTTPException(status_code=502, detail=f"Google OAuth exchange failed: {detail}")

    google_sub = userinfo["sub"]
    email = userinfo["email"]
    full_name = userinfo.get("name") or email.split("@")[0]

    account = (
        db.query(models.Account)
        .filter(
            (models.Account.google_sub == google_sub) | (models.Account.email == email)
        )
        .first()
    )
    if account is None:
        leader = models.Leader(full_name=full_name)
        db.add(leader)
        db.flush()
        account = models.Account(
            leader_id=leader.id,
            google_sub=google_sub,
            email=email,
            google_access_token=access_token,
            google_refresh_token=refresh_token,
        )
        db.add(account)
    else:
        account.google_access_token = access_token
        if refresh_token:
            account.google_refresh_token = refresh_token
        leader = db.query(models.Leader).filter(models.Leader.id == account.leader_id).first()

    db.commit()

    params = urllib.parse.urlencode(
        {
            "leader_id": str(account.leader_id),
            "name": leader.full_name if leader else full_name,
            "email": account.email,
            "return_to": return_to,
        }
    )
    response = RedirectResponse(url=f"{frontend_url}/auth/callback?{params}")
    cookie_token = create_session_token(account.leader_id, account.email)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=cookie_token,
        httponly=True,
        samesite="lax",
        secure=frontend_url.startswith("https://"),
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )
    return response


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"message": "Signed out"}


@router.get("/accounts/me")
def get_my_google_account(
    actor_leader_id: int | None = Depends(get_actor_leader_id),
    db: Session = Depends(get_db),
):
    if actor_leader_id is None:
        return {"connected": False, "email": None}
    account = (
        db.query(models.Account)
        .filter(models.Account.leader_id == actor_leader_id)
        .first()
    )
    if account is None or not account.google_access_token:
        return {"connected": False, "email": None}
    return {"connected": True, "email": account.email, "leader_id": account.leader_id}
