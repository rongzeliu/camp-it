import os
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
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

vercel_host = (
    os.getenv("VERCEL_PROJECT_PRODUCTION_URL") or os.getenv("VERCEL_URL") or ""
).strip().rstrip("/")
default_origin = f"https://{vercel_host}" if vercel_host else "http://localhost:5173"
raw_origins = os.getenv("CORS_ORIGINS") or default_origin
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


@app.get("/")
def read_root():
    return {"status": "ok"}
