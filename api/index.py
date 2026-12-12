import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from alembic.script import ScriptDirectory  # noqa: E402
from sqlalchemy import text  # noqa: E402
from app import bootstrap_db  # noqa: E402
from app.database import engine  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402

_schema_ready = False


def _ensure_schema() -> None:
    global _schema_ready
    if _schema_ready:
        return

    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    expected_head = ScriptDirectory.from_config(cfg).get_current_head()

    with engine.connect() as conn:
        camp_table = conn.execute(text("SELECT to_regclass('public.camp')")).scalar()
        version_table = conn.execute(text("SELECT to_regclass('public.alembic_version')")).scalar()
        current_rev = (
            conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
            if version_table is not None
            else None
        )

    if camp_table is None:
        bootstrap_db.main()

    if current_rev != expected_head:
        command.upgrade(cfg, "head")

    _schema_ready = True


async def app(scope, receive, send):
    if scope["type"] == "http":
        _ensure_schema()
        path = scope.get("path", "")
        if path == "/api" or path == "/api/":
            scope = {**scope, "path": "/"}
        elif path.startswith("/api/"):
            scope = {**scope, "path": path[4:]}
    await fastapi_app(scope, receive, send)
