from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_db, get_valid_calendar

router = APIRouter(
    prefix="/camps/{camp_id}/calendars/{calendar_id}/assignments",
    tags=["block_assignments"],
    dependencies=[Depends(get_valid_calendar)],
)


@router.get("/", response_model=List[schemas.BlockAssignmentResponse])
def list_block_assignments(calendar_id: int, db: Session = Depends(get_db)):
    return (
        db.query(models.BlockAssignment)
        .join(models.TimeBlock, models.BlockAssignment.time_block_id == models.TimeBlock.id)
        .filter(models.TimeBlock.calendar_id == calendar_id)
        .all()
    )


@router.put(
    "/{block_id}/classes/{class_id}",
    response_model=schemas.BlockAssignmentResponse,
)
def upsert_block_assignment(
    camp_id: int,
    calendar_id: int,
    block_id: int,
    class_id: int,
    payload: schemas.BlockAssignmentUpsert,
    db: Session = Depends(get_db),
):
    block = (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.id == block_id, models.TimeBlock.calendar_id == calendar_id)
        .first()
    )
    if block is None:
        raise HTTPException(status_code=404, detail="Time block not found")

    camp_class = (
        db.query(models.CampClass)
        .filter(models.CampClass.id == class_id, models.CampClass.camp_id == camp_id)
        .first()
    )
    if camp_class is None:
        raise HTTPException(status_code=404, detail="Class not found in this camp")

    station = (
        db.query(models.Station)
        .filter(models.Station.id == payload.station_id, models.Station.camp_id == camp_id)
        .first()
    )
    if station is None:
        raise HTTPException(status_code=404, detail="Station not found in this camp")

    assignment = (
        db.query(models.BlockAssignment)
        .filter(
            models.BlockAssignment.time_block_id == block_id,
            models.BlockAssignment.class_id == class_id,
        )
        .first()
    )
    if assignment is None:
        assignment = models.BlockAssignment(
            time_block_id=block_id,
            class_id=class_id,
            station_id=payload.station_id,
        )
        db.add(assignment)
    else:
        assignment.station_id = payload.station_id

    db.commit()
    db.refresh(assignment)
    return assignment


@router.delete("/{block_id}/classes/{class_id}")
def delete_block_assignment(
    calendar_id: int,
    block_id: int,
    class_id: int,
    db: Session = Depends(get_db),
):
    block = (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.id == block_id, models.TimeBlock.calendar_id == calendar_id)
        .first()
    )
    if block is None:
        raise HTTPException(status_code=404, detail="Time block not found")

    assignment = (
        db.query(models.BlockAssignment)
        .filter(
            models.BlockAssignment.time_block_id == block_id,
            models.BlockAssignment.class_id == class_id,
        )
        .first()
    )
    if assignment is None:
        raise HTTPException(status_code=404, detail="Assignment not found")

    db.delete(assignment)
    db.commit()
    return {"message": "Assignment deleted"}
