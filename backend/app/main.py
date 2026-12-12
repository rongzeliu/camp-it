import os
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.dependencies import get_db
from app.routers import (
    camps,
    leaders,
    calendars,
    time_blocks,
    camp_classes,
    stations,
    teams,
    resources,
    block_assignments,
    memberships,
    points,
    tasks,
    auth,
    drive,
    overrides,
)

app = FastAPI(title="camp-it")

raw_origins = os.getenv("CORS_ORIGINS") or os.getenv("RENDER_EXTERNAL_URL") or "http://localhost:5173"
allow_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(camps.router)
app.include_router(leaders.router)
app.include_router(calendars.router)
app.include_router(time_blocks.router)
app.include_router(camp_classes.router)
app.include_router(stations.router)
app.include_router(teams.router)
app.include_router(resources.router)
app.include_router(block_assignments.router)
app.include_router(memberships.router)
app.include_router(points.router)
app.include_router(tasks.router)
app.include_router(auth.router)
app.include_router(drive.router)
app.include_router(overrides.router)


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "database": "connected"}


dist_dir = Path(os.getenv("FRONTEND_DIST_DIR", str(Path(__file__).resolve().parents[2] / "frontend" / "dist")))
if os.getenv("SERVE_FRONTEND", "").lower() == "true" and dist_dir.is_dir():
    assets_dir = dist_dir / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.middleware("http")
    async def spa_html_fallback(request: Request, call_next):
        accept = request.headers.get("accept", "")
        path = request.url.path
        if (
            request.method == "GET"
            and not path.startswith(
                ("/assets/", "/auth/google/", "/health", "/docs", "/openapi.json", "/redoc")
            )
        ):
            if path != "/":
                candidate = (dist_dir / path.lstrip("/")).resolve()
                if candidate.is_relative_to(dist_dir.resolve()) and candidate.is_file():
                    return FileResponse(str(candidate))
            if "text/html" in accept:
                return FileResponse(str(dist_dir / "index.html"))
        return await call_next(request)
else:
    @app.get("/")
    def read_root():
        return {"status": "ok"}
