from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import (
    camps,
    leaders,
    calendars,
    time_blocks,
    camp_classes,
    stations,
    teams,
    resources,
)

camply = FastAPI()
camply.include_router(camps.router)
camply.include_router(leaders.router)
camply.include_router(calendars.router)
camply.include_router(time_blocks.router)
camply.include_router(camp_classes.router)
camply.include_router(stations.router)
camply.include_router(teams.router)
camply.include_router(resources.router)

@camply.get("/")
def read_root():
    return {"status": "ok"}

camply.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
