import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_db, get_valid_camp, require_coord

router = APIRouter(
    prefix="/camps/{camp_id}/calendars",
    tags=["calendars"],
    dependencies=[Depends(get_valid_camp)],
)


@router.get("/", response_model=List[schemas.CalendarResponse])
def list_calendars(camp_id: int, db: Session = Depends(get_db)):
    return db.query(models.Calendar).filter(models.Calendar.camp_id == camp_id).all()


@router.post(
    "/",
    response_model=schemas.CalendarResponse,
    dependencies=[Depends(require_coord)],
)
def create_calendar(
    camp_id: int, calendar: schemas.CalendarCreate, db: Session = Depends(get_db)
):
    if calendar.day_start_time >= calendar.day_end_time:
        raise HTTPException(
            status_code=400, detail="Calendar end time must be after start time"
        )
    db_calendar = models.Calendar(
        camp_id=camp_id,
        name=calendar.name,
        day_start_time=calendar.day_start_time,
        day_end_time=calendar.day_end_time,
    )
    db.add(db_calendar)
    db.commit()
    db.refresh(db_calendar)
    return db_calendar


@router.get("/{calendar_id}", response_model=schemas.CalendarResponse)
def get_calendar(camp_id: int, calendar_id: int, db: Session = Depends(get_db)):
    calendar = (
        db.query(models.Calendar)
        .filter(models.Calendar.camp_id == camp_id, models.Calendar.id == calendar_id)
        .first()
    )
    if calendar is None:
        raise HTTPException(status_code=404, detail="Calendar not found")
    return calendar


@router.put(
    "/{calendar_id}",
    response_model=schemas.CalendarResponse,
    dependencies=[Depends(require_coord)],
)
def update_calendar(
    camp_id: int,
    calendar_id: int,
    payload: schemas.CalendarUpdate,
    db: Session = Depends(get_db),
):
    calendar = (
        db.query(models.Calendar)
        .filter(models.Calendar.camp_id == camp_id, models.Calendar.id == calendar_id)
        .first()
    )
    if calendar is None:
        raise HTTPException(status_code=404, detail="Calendar not found")
    if payload.name is not None:
        calendar.name = payload.name
    next_start = payload.day_start_time or calendar.day_start_time
    next_end = payload.day_end_time or calendar.day_end_time
    if next_start >= next_end:
        raise HTTPException(
            status_code=400, detail="Calendar end time must be after start time"
        )
    if payload.day_start_time is not None:
        calendar.day_start_time = payload.day_start_time
    if payload.day_end_time is not None:
        calendar.day_end_time = payload.day_end_time
    if payload.special_days is not None:
        calendar.special_days_json = json.dumps(payload.special_days)
    db.commit()
    db.refresh(calendar)
    return calendar


@router.delete("/{calendar_id}", dependencies=[Depends(require_coord)])
def delete_calendar(camp_id: int, calendar_id: int, db: Session = Depends(get_db)):
    calendar = (
        db.query(models.Calendar)
        .filter(models.Calendar.camp_id == camp_id, models.Calendar.id == calendar_id)
        .first()
    )
    if calendar is None:
        raise HTTPException(status_code=404, detail="Calendar not found")

    block_ids = [
        bid
        for (bid,) in db.query(models.TimeBlock.id)
        .filter(models.TimeBlock.calendar_id == calendar_id)
        .all()
    ]
    if block_ids:
        db.query(models.BlockAssignment).filter(
            models.BlockAssignment.time_block_id.in_(block_ids)
        ).delete(synchronize_session=False)
        db.query(models.Resource).filter(
            models.Resource.time_block_id.in_(block_ids)
        ).delete(synchronize_session=False)
        db.query(models.LeaderOverride).filter(
            models.LeaderOverride.time_block_id.in_(block_ids)
        ).delete(synchronize_session=False)
        db.query(models.PointEvent).filter(
            models.PointEvent.time_block_id.in_(block_ids)
        ).update({models.PointEvent.time_block_id: None}, synchronize_session=False)
        db.query(models.TimeBlock).filter(
            models.TimeBlock.id.in_(block_ids)
        ).delete(synchronize_session=False)

    db.delete(calendar)
    db.commit()
    return {"message": "Calendar deleted"}
