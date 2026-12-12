from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_db, get_valid_camp

router = APIRouter(
    prefix="/camps/{camp_id}/points",
    tags=["points"],
    dependencies=[Depends(get_valid_camp)],
)


@router.get("/", response_model=List[schemas.PointEventResponse])
def list_point_events(camp_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(models.PointEvent, models.CampClass, models.Leader)
        .join(models.CampClass, models.PointEvent.class_id == models.CampClass.id)
        .join(models.Leader, models.PointEvent.awarded_by == models.Leader.id)
        .filter(models.CampClass.camp_id == camp_id)
        .order_by(models.PointEvent.created_at.desc(), models.PointEvent.id.desc())
        .all()
    )
    return [
        schemas.PointEventResponse(
            id=event.id,
            class_id=event.class_id,
            class_name=camp_class.name,
            awarded_by=event.awarded_by,
            awarded_by_name=leader.full_name,
            time_block_id=event.time_block_id,
            amount=event.amount,
            reason=event.reason,
            created_at=event.created_at,
        )
        for event, camp_class, leader in rows
    ]


@router.post("/", response_model=schemas.PointEventResponse)
def create_point_event(
    camp_id: int,
    payload: schemas.PointEventCreate,
    db: Session = Depends(get_db),
):
    camp_class = (
        db.query(models.CampClass)
        .filter(models.CampClass.id == payload.class_id, models.CampClass.camp_id == camp_id)
        .first()
    )
    if camp_class is None:
        raise HTTPException(status_code=404, detail="Class not found in this camp")

    membership = (
        db.query(models.CampMembership, models.Leader)
        .join(models.Leader, models.CampMembership.leader_id == models.Leader.id)
        .filter(
            models.CampMembership.camp_id == camp_id,
            models.CampMembership.leader_id == payload.awarded_by,
        )
        .first()
    )
    if membership is None:
        raise HTTPException(status_code=404, detail="Leader not found in this camp roster")
    _, leader = membership

    event = models.PointEvent(
        class_id=payload.class_id,
        awarded_by=payload.awarded_by,
        time_block_id=payload.time_block_id,
        amount=payload.amount,
        reason=payload.reason,
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    return schemas.PointEventResponse(
        id=event.id,
        class_id=event.class_id,
        class_name=camp_class.name,
        awarded_by=event.awarded_by,
        awarded_by_name=leader.full_name,
        time_block_id=event.time_block_id,
        amount=event.amount,
        reason=event.reason,
        created_at=event.created_at,
    )


@router.get("/leaderboard", response_model=List[schemas.LeaderboardEntry])
def get_leaderboard(camp_id: int, db: Session = Depends(get_db)):
    total_expr = func.coalesce(func.sum(models.PointEvent.amount), 0)
    rows = (
        db.query(
            models.CampClass.id,
            models.CampClass.name,
            total_expr.label("total_points"),
        )
        .outerjoin(models.PointEvent, models.PointEvent.class_id == models.CampClass.id)
        .filter(models.CampClass.camp_id == camp_id)
        .group_by(models.CampClass.id, models.CampClass.name)
        .order_by(total_expr.desc(), models.CampClass.name.asc())
        .all()
    )
    return [
        schemas.LeaderboardEntry(
            class_id=class_id,
            class_name=class_name,
            total_points=int(total_points),
        )
        for class_id, class_name, total_points in rows
    ]
