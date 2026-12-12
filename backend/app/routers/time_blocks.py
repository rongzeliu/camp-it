from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from app import models, schemas
from app.dependencies import get_db, get_valid_calendar, require_coord, require_csj_or_coord
from typing import List

router = APIRouter(prefix="/camps/{camp_id}/calendars/{calendar_id}/time_blocks", tags=["time_blocks"], dependencies=[Depends(get_valid_calendar)])

@router.get("/", response_model=List[schemas.TimeBlockResponse])
def list_time_blocks(calendar_id: int, db: Session = Depends(get_db)):
    return db.query(models.TimeBlock).filter(models.TimeBlock.calendar_id == calendar_id).all()

@router.post(
    "/",
    response_model=schemas.TimeBlockResponse,
    dependencies=[Depends(require_coord)],
)
def create_time_blocks(calendar_id: int, time_block: schemas.TimeBlockCreate, db: Session = Depends(get_db)):
    db_time_block = models.TimeBlock(calendar_id = calendar_id, 
                                    title = time_block.title,
                                    starts_at = time_block.starts_at,
                                    ends_at = time_block.ends_at,
                                    responsible_leader_id = time_block.responsible_leader_id,
                                    description = time_block.description
)
    try:
        db.add(db_time_block)
        db.commit()
        db.refresh(db_time_block)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code = 400, detail = "Bad Request")
    return db_time_block

@router.post(
    "/shift",
    response_model=List[schemas.TimeBlockResponse],
    dependencies=[Depends(require_coord)],
)
def shift_time_blocks(
    calendar_id: int,
    payload: schemas.TimeBlockShift,
    db: Session = Depends(get_db),
):
    delta = timedelta(minutes=payload.delta_minutes)
    query = db.query(models.TimeBlock).filter(
        models.TimeBlock.calendar_id == calendar_id,
        models.TimeBlock.starts_at >= payload.from_starts_at,
    )
    if payload.until_at is not None:
        query = query.filter(models.TimeBlock.starts_at <= payload.until_at)
    blocks = query.all()
    for block in blocks:
        block.starts_at = block.starts_at + delta
        block.ends_at = block.ends_at + delta
    db.commit()
    return (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.calendar_id == calendar_id)
        .order_by(models.TimeBlock.starts_at.asc())
        .all()
    )


@router.get("/{block_id}", response_model=schemas.TimeBlockResponse)
def get_time_block(block_id: int, calendar_id: int, db: Session = Depends(get_db)):
    time_block = db.query(models.TimeBlock).filter(models.TimeBlock.id == block_id).filter(models.TimeBlock.calendar_id == calendar_id).first()
    if time_block is None:
        raise HTTPException(status_code=404, detail="Time block not found")
    return time_block

@router.put(
    "/{block_id}",
    response_model=schemas.TimeBlockResponse,
    dependencies=[Depends(require_coord)],
)
def put_time_blocks(block_id: int, calendar_id: int, time_block_update: schemas.TimeBlockUpdate, db: Session = Depends(get_db)):
    time_block = db.query(models.TimeBlock).filter(models.TimeBlock.id == block_id).filter(models.TimeBlock.calendar_id == calendar_id).first()
    if time_block is None:
        raise HTTPException(status_code = 404, detail = "Time block not found")
    update_data = time_block_update.model_dump(exclude_unset = True)
    for field, value in update_data.items():
        setattr(time_block, field, value)
    try:
        db.commit()
        db.refresh(time_block)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code = 400, detail = "Bad Request")
    return time_block


@router.put(
    "/{block_id}/responsible",
    response_model=schemas.TimeBlockResponse,
    dependencies=[Depends(require_csj_or_coord)],
)
def set_responsible_leader(
    camp_id: int,
    calendar_id: int,
    block_id: int,
    payload: schemas.ResponsibleLeaderUpdate,
    db: Session = Depends(get_db),
):
    time_block = (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.id == block_id, models.TimeBlock.calendar_id == calendar_id)
        .first()
    )
    if time_block is None:
        raise HTTPException(status_code=404, detail="Time block not found")

    if payload.responsible_leader_id is not None:
        member = (
            db.query(models.CampMembership)
            .filter(
                models.CampMembership.camp_id == camp_id,
                models.CampMembership.leader_id == payload.responsible_leader_id,
            )
            .first()
        )
        if member is None:
            raise HTTPException(status_code=404, detail="Leader not found in camp roster")

    time_block.responsible_leader_id = payload.responsible_leader_id
    db.commit()
    db.refresh(time_block)
    return time_block


@router.delete("/{block_id}", dependencies=[Depends(require_coord)])
def delete_time_block(block_id: int, calendar_id: int, db: Session = Depends(get_db)):
    time_block = (
        db.query(models.TimeBlock)
        .filter(models.TimeBlock.id == block_id)
        .filter(models.TimeBlock.calendar_id == calendar_id)
        .first()
    )
    if time_block is None:
        raise HTTPException(status_code=404, detail="Time block not found")
    db.query(models.BlockAssignment).filter(
        models.BlockAssignment.time_block_id == block_id
    ).delete()
    db.query(models.Resource).filter(models.Resource.time_block_id == block_id).delete()
    db.query(models.LeaderOverride).filter(
        models.LeaderOverride.time_block_id == block_id
    ).delete()
    db.delete(time_block)
    db.commit()
    return {"message": "Time block deleted"}
