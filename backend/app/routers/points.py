from typing import List
from fastapi import APIRouter, Depends, HTTPException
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
    classes = (
        db.query(models.CampClass)
        .filter(models.CampClass.camp_id == camp_id)
        .order_by(models.CampClass.name.asc())
        .all()
    )
    if not classes:
        return []

    events = (
        db.query(
            models.PointEvent.class_id,
            models.PointEvent.amount,
            models.PointEvent.time_block_id,
            models.TimeBlock.title,
            models.Station.name,
        )
        .join(models.CampClass, models.PointEvent.class_id == models.CampClass.id)
        .outerjoin(models.TimeBlock, models.PointEvent.time_block_id == models.TimeBlock.id)
        .outerjoin(
            models.BlockAssignment,
            (models.BlockAssignment.time_block_id == models.PointEvent.time_block_id)
            & (models.BlockAssignment.class_id == models.PointEvent.class_id),
        )
        .outerjoin(models.Station, models.BlockAssignment.station_id == models.Station.id)
        .filter(models.CampClass.camp_id == camp_id)
        .all()
    )

    totals: dict[int, int] = {c.id: 0 for c in classes}
    buckets: dict[int, dict[str, int]] = {c.id: {} for c in classes}

    for class_id, amount, _block_id, block_title, station_name in events:
        totals[class_id] = totals.get(class_id, 0) + amount
        label = station_name or block_title or "General"
        buckets[class_id][label] = buckets[class_id].get(label, 0) + amount

    entries = [
        schemas.LeaderboardEntry(
            class_id=c.id,
            class_name=c.name,
            total_points=totals[c.id],
            breakdown=[
                schemas.LeaderboardSegment(label=lbl, points=pts)
                for lbl, pts in sorted(buckets[c.id].items(), key=lambda x: (-x[1], x[0]))
                if pts > 0
            ],
        )
        for c in classes
    ]
    entries.sort(key=lambda e: (-e.total_points, e.class_name.lower()))
    return entries
