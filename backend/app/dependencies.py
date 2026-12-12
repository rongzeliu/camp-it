from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session
from app import models
from app.database import SessionLocal


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_valid_camp(camp_id: int, db: Session = Depends(get_db)) -> models.Camp:
    camp = (
        db.query(models.Camp)
        .filter(models.Camp.id == camp_id, models.Camp.deleted_at.is_(None))
        .first()
    )
    if camp is None:
        raise HTTPException(status_code=404, detail="Camp not found")
    return camp


def get_valid_calendar(
    calendar_id: int,
    camp: models.Camp = Depends(get_valid_camp),
    db: Session = Depends(get_db),
) -> models.Calendar:
    calendar = (
        db.query(models.Calendar)
        .filter(models.Calendar.id == calendar_id)
        .filter(models.Calendar.camp_id == camp.id)
        .first()
    )
    if calendar is None:
        raise HTTPException(status_code=404, detail="Calendar not found")
    return calendar


def get_valid_time_block(
    block_id: int,
    calendar: models.Calendar = Depends(get_valid_calendar),
    db: Session = Depends(get_db),
) -> models.TimeBlock:
    time_block = (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.id == block_id)
        .filter(models.TimeBlock.calendar_id == calendar.id)
        .first()
    )
    if time_block is None:
        raise HTTPException(status_code=404, detail="Time block not found")
    return time_block


def require_coord(
    camp_id: int,
    x_actor_leader_id: int | None = Header(default=None),
    db: Session = Depends(get_db),
) -> None:
    if x_actor_leader_id is None:
        return
    membership = (
        db.query(models.CampMembership)
        .filter(
            models.CampMembership.camp_id == camp_id,
            models.CampMembership.leader_id == x_actor_leader_id,
        )
        .first()
    )
    if membership is None or membership.role != "coord":
        raise HTTPException(
            status_code=403,
            detail="Only Coords can modify schedule structure",
        )
