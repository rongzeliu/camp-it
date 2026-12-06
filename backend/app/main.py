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

app = FastAPI(title="camp-it")
app.include_router(camps.router)
app.include_router(leaders.router)
app.include_router(calendars.router)
app.include_router(time_blocks.router)
app.include_router(camp_classes.router)
app.include_router(stations.router)
app.include_router(teams.router)
app.include_router(resources.router)

@app.get("/")
def read_root():
    return {"status": "ok"}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
