from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_db, get_valid_calendar, require_coord

router = APIRouter(
    prefix="/camps/{camp_id}/calendars/{calendar_id}/overrides",
    tags=["leader_overrides"],
    dependencies=[Depends(get_valid_calendar)],
)


def _serialize(
    override: models.LeaderOverride,
    leader: models.Leader,
    station: models.Station | None,
) -> schemas.LeaderOverrideResponse:
    return schemas.LeaderOverrideResponse(
        time_block_id=override.time_block_id,
        leader_id=override.leader_id,
        leader_name=leader.full_name,
        station_id=override.station_id,
        station_name=station.name if station else None,
        note=override.note,
    )


@router.get("/", response_model=List[schemas.LeaderOverrideResponse])
def list_overrides(calendar_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(models.LeaderOverride, models.Leader, models.Station)
        .join(models.TimeBlock, models.LeaderOverride.time_block_id == models.TimeBlock.id)
        .join(models.Leader, models.LeaderOverride.leader_id == models.Leader.id)
        .outerjoin(models.Station, models.LeaderOverride.station_id == models.Station.id)
        .filter(models.TimeBlock.calendar_id == calendar_id)
        .all()
    )
    return [_serialize(ov, leader, station) for ov, leader, station in rows]


@router.put(
    "/{block_id}/leaders/{leader_id}",
    response_model=schemas.LeaderOverrideResponse,
    dependencies=[Depends(require_coord)],
)
def upsert_override(
    camp_id: int,
    calendar_id: int,
    block_id: int,
    leader_id: int,
    payload: schemas.LeaderOverrideUpsert,
    db: Session = Depends(get_db),
):
    block = (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.id == block_id, models.TimeBlock.calendar_id == calendar_id)
        .first()
    )
    if block is None:
        raise HTTPException(status_code=404, detail="Time block not found")

    member_row = (
        db.query(models.CampMembership, models.Leader)
        .join(models.Leader, models.CampMembership.leader_id == models.Leader.id)
        .filter(
            models.CampMembership.camp_id == camp_id,
            models.CampMembership.leader_id == leader_id,
        )
        .first()
    )
    if member_row is None:
        raise HTTPException(status_code=404, detail="Leader not found in camp roster")
    _, leader = member_row

    station = None
    if payload.station_id is not None:
        station = (
            db.query(models.Station)
            .filter(models.Station.id == payload.station_id, models.Station.camp_id == camp_id)
            .first()
        )
        if station is None:
            raise HTTPException(status_code=404, detail="Station not found in this camp")

    override = (
        db.query(models.LeaderOverride)
        .filter(
            models.LeaderOverride.time_block_id == block_id,
            models.LeaderOverride.leader_id == leader_id,
        )
        .first()
    )
    clean_note = payload.note.strip() if payload.note and payload.note.strip() else None
    if override is None:
        override = models.LeaderOverride(
            time_block_id=block_id,
            leader_id=leader_id,
            station_id=payload.station_id,
            note=clean_note,
        )
        db.add(override)
    else:
        override.station_id = payload.station_id
        override.note = clean_note

    db.commit()
    db.refresh(override)
    return _serialize(override, leader, station)


@router.delete(
    "/{block_id}/leaders/{leader_id}",
    dependencies=[Depends(require_coord)],
)
def delete_override(
    calendar_id: int,
    block_id: int,
    leader_id: int,
    db: Session = Depends(get_db),
):
    block = (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.id == block_id, models.TimeBlock.calendar_id == calendar_id)
        .first()
    )
    if block is None:
        raise HTTPException(status_code=404, detail="Time block not found")

    override = (
        db.query(models.LeaderOverride)
        .filter(
            models.LeaderOverride.time_block_id == block_id,
            models.LeaderOverride.leader_id == leader_id,
        )
        .first()
    )
    if override is None:
        raise HTTPException(status_code=404, detail="Override not found")

    db.delete(override)
    db.commit()
    return {"message": "Override deleted"}
