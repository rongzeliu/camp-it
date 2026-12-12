import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app as fastapi_app  # noqa: E402


async def app(scope, receive, send):
    if scope["type"] == "http":
        path = scope.get("path", "")
        if path == "/api" or path == "/api/":
            scope = {**scope, "path": "/"}
        elif path.startswith("/api/"):
            scope = {**scope, "path": path[4:]}
    await fastapi_app(scope, receive, send)
