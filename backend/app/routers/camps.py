from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from datetime import datetime
from app import models, schemas
from app.dependencies import get_actor_leader_id, get_db
from typing import List

router = APIRouter(prefix="/camps", tags=["camps"])

@router.get("/", response_model=List[schemas.CampResponse])
def list_camps(db : Session = Depends(get_db)):
    return db.query(models.Camp).filter(models.Camp.deleted_at == None).all()

@router.post("/", response_model=schemas.CampResponse)
def create_camps(
    camp: schemas.CampCreate,
    actor_leader_id: int | None = Depends(get_actor_leader_id),
    db: Session = Depends(get_db),
):
    db_camp = models.Camp(name = camp.name, join_code = camp.join_code, start_date = camp.start_date, end_date = camp.end_date)
    db.add(db_camp)
    db.flush()
    if actor_leader_id is not None:
        leader_exists = (
            db.query(models.Leader.id)
            .filter(models.Leader.id == actor_leader_id)
            .first()
        )
        if leader_exists is not None:
            db.add(
                models.CampMembership(
                    camp_id=db_camp.id,
                    leader_id=actor_leader_id,
                    role="coord",
                    team_id=None,
                )
            )
    db.commit()
    db.refresh(db_camp)
    return db_camp

@router.post("/join", response_model=schemas.CampJoinResponse)
def join_camp(payload: schemas.CampJoinRequest, db: Session = Depends(get_db)):
    camp = (
        db.query(models.Camp)
        .filter(
            models.Camp.deleted_at.is_(None),
            func.lower(models.Camp.join_code) == payload.join_code.lower(),
        )
        .first()
    )
    if camp is None:
        raise HTTPException(status_code=404, detail="Invalid camp join code")

    query = (
        db.query(models.CampMembership, models.Leader, models.Team)
        .join(models.Leader, models.CampMembership.leader_id == models.Leader.id)
        .outerjoin(models.Team, models.CampMembership.team_id == models.Team.id)
        .filter(
            models.CampMembership.camp_id == camp.id,
            func.lower(models.Leader.full_name) == payload.full_name.lower(),
        )
    )
    if payload.team_name and payload.team_name.strip():
        query = query.filter(
            func.lower(models.Team.name) == payload.team_name.strip().lower()
        )

    matches = query.all()
    if len(matches) == 0:
        raise HTTPException(
            status_code=404,
            detail="No matching leader found in this camp roster (check name/team)",
        )
    if len(matches) > 1:
        raise HTTPException(
            status_code=409,
            detail="Multiple leaders share that name — please enter your team name",
        )

    membership, leader, team = matches[0]
    first_calendar = (
        db.query(models.Calendar)
        .filter(models.Calendar.camp_id == camp.id)
        .order_by(models.Calendar.id.asc())
        .first()
    )

    return schemas.CampJoinResponse(
        camp_id=camp.id,
        camp_name=camp.name,
        leader_id=leader.id,
        leader_name=leader.full_name,
        role=membership.role,
        team_id=team.id if team else None,
        team_name=team.name if team else None,
        class_id=team.class_id if team else None,
        station_id=team.station_id if team else None,
        default_calendar_id=first_calendar.id if first_calendar else None,
    )


@router.get("/{camp_id}", response_model=schemas.CampResponse)
def get_camp(camp_id: int, db : Session = Depends(get_db)):
    camp = db.query(models.Camp).filter(models.Camp.id == camp_id).filter(models.Camp.deleted_at == None).first()
    if camp is None:
        raise HTTPException(status_code = 404, detail = "Camp not found")
    return camp

@router.put("/{camp_id}", response_model=schemas.CampResponse)
def put_camps(camp_id: int, camp_update: schemas.CampUpdate, db: Session = Depends(get_db)):
    camp = db.query(models.Camp).filter(models.Camp.id == camp_id).filter(models.Camp.deleted_at == None).first()
    if camp is None:
        raise HTTPException(status_code = 404, detail = "Camp not found")
    update_data = camp_update.model_dump(exclude_unset = True)
    for field, value in update_data.items():
        setattr(camp, field, value)
    try:
        db.commit()
        db.refresh(camp)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code = 409, detail = "Camp with join code that already exists")
    return camp

@router.delete("/{camp_id}")
def delete_camps(camp_id: int, db: Session = Depends(get_db)):
    camp = db.query(models.Camp).filter(models.Camp.id == camp_id).filter(models.Camp.deleted_at == None).first()
    if camp is None:
        raise HTTPException(status_code = 404, detail = "Camp not found")
    camp.deleted_at = datetime.now()
    db.commit()
    return {"message" : "Camp moved to trash"}