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


@router.get("/trash", response_model=List[schemas.CampResponse])
def list_trashed_camps(db: Session = Depends(get_db)):
    return (
        db.query(models.Camp)
        .filter(models.Camp.deleted_at.is_not(None))
        .order_by(models.Camp.deleted_at.desc())
        .all()
    )

@router.post("/", response_model=schemas.CampResponse)
def create_camps(
    camp: schemas.CampCreate,
    actor_leader_id: int | None = Depends(get_actor_leader_id),
    db: Session = Depends(get_db),
):
    db_camp = models.Camp(
        name=camp.name,
        join_code=camp.join_code,
        start_date=camp.start_date,
        end_date=camp.end_date,
        include_weekends=camp.include_weekends,
    )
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

@router.post("/{camp_id}/clone", response_model=schemas.CampResponse)
def clone_camp_structure(
    camp_id: int,
    payload: schemas.CampCloneRequest,
    actor_leader_id: int | None = Depends(get_actor_leader_id),
    db: Session = Depends(get_db),
):
    source = (
        db.query(models.Camp)
        .filter(models.Camp.id == camp_id, models.Camp.deleted_at.is_(None))
        .first()
    )
    if source is None:
        raise HTTPException(status_code=404, detail="Source camp not found")

    new_camp = models.Camp(
        name=payload.name,
        join_code=payload.join_code,
        start_date=payload.start_date,
        end_date=payload.end_date,
        include_weekends=payload.include_weekends,
    )
    try:
        db.add(new_camp)
        db.flush()

        for cal in db.query(models.Calendar).filter(models.Calendar.camp_id == source.id).all():
            db.add(models.Calendar(camp_id=new_camp.id, name=cal.name))

        class_map: dict[int, int] = {}
        for cls in db.query(models.CampClass).filter(models.CampClass.camp_id == source.id).all():
            cloned_cls = models.CampClass(camp_id=new_camp.id, name=cls.name)
            db.add(cloned_cls)
            db.flush()
            class_map[cls.id] = cloned_cls.id

        station_map: dict[int, int] = {}
        for st in db.query(models.Station).filter(models.Station.camp_id == source.id).all():
            cloned_st = models.Station(camp_id=new_camp.id, name=st.name)
            db.add(cloned_st)
            db.flush()
            station_map[st.id] = cloned_st.id

        for team in db.query(models.Team).filter(models.Team.camp_id == source.id).all():
            db.add(
                models.Team(
                    camp_id=new_camp.id,
                    name=team.name,
                    class_id=class_map.get(team.class_id) if team.class_id else None,
                    station_id=station_map.get(team.station_id) if team.station_id else None,
                )
            )

        if actor_leader_id is not None:
            leader_exists = (
                db.query(models.Leader.id)
                .filter(models.Leader.id == actor_leader_id)
                .first()
            )
            if leader_exists is not None:
                db.add(
                    models.CampMembership(
                        camp_id=new_camp.id,
                        leader_id=actor_leader_id,
                        role="coord",
                        team_id=None,
                    )
                )

        db.commit()
        db.refresh(new_camp)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Camp join code already exists or invalid dates",
        )
    return new_camp


@router.post("/{camp_id}/restore", response_model=schemas.CampResponse)
def restore_camp(camp_id: int, db: Session = Depends(get_db)):
    camp = (
        db.query(models.Camp)
        .filter(models.Camp.id == camp_id, models.Camp.deleted_at.is_not(None))
        .first()
    )
    if camp is None:
        raise HTTPException(status_code=404, detail="Trashed camp not found")
    camp.deleted_at = None
    db.commit()
    db.refresh(camp)
    return camp


@router.delete("/{camp_id}/permanent")
def permanently_delete_camp(camp_id: int, db: Session = Depends(get_db)):
    camp = (
        db.query(models.Camp)
        .filter(models.Camp.id == camp_id, models.Camp.deleted_at.is_not(None))
        .first()
    )
    if camp is None:
        raise HTTPException(status_code=404, detail="Trashed camp not found")

    calendar_ids = [
        row[0]
        for row in db.query(models.Calendar.id).filter(models.Calendar.camp_id == camp_id).all()
    ]
    class_ids = [
        row[0]
        for row in db.query(models.CampClass.id).filter(models.CampClass.camp_id == camp_id).all()
    ]
    time_block_ids = (
        [
            row[0]
            for row in db.query(models.TimeBlock.id)
            .filter(models.TimeBlock.calendar_id.in_(calendar_ids))
            .all()
        ]
        if calendar_ids
        else []
    )

    db.query(models.Task).filter(models.Task.camp_id == camp_id).delete(synchronize_session=False)
    if time_block_ids:
        db.query(models.LeaderOverride).filter(
            models.LeaderOverride.time_block_id.in_(time_block_ids)
        ).delete(synchronize_session=False)
        db.query(models.Resource).filter(
            models.Resource.time_block_id.in_(time_block_ids)
        ).delete(synchronize_session=False)
        db.query(models.BlockAssignment).filter(
            models.BlockAssignment.time_block_id.in_(time_block_ids)
        ).delete(synchronize_session=False)
        db.query(models.PointEvent).filter(
            models.PointEvent.time_block_id.in_(time_block_ids)
        ).delete(synchronize_session=False)
    if class_ids:
        db.query(models.PointEvent).filter(models.PointEvent.class_id.in_(class_ids)).delete(
            synchronize_session=False
        )
        db.query(models.BlockAssignment).filter(
            models.BlockAssignment.class_id.in_(class_ids)
        ).delete(synchronize_session=False)
    if calendar_ids:
        db.query(models.TimeBlock).filter(models.TimeBlock.calendar_id.in_(calendar_ids)).delete(
            synchronize_session=False
        )
        db.query(models.Calendar).filter(models.Calendar.camp_id == camp_id).delete(
            synchronize_session=False
        )

    db.query(models.CampMembership).filter(models.CampMembership.camp_id == camp_id).delete(
        synchronize_session=False
    )
    db.query(models.Team).filter(models.Team.camp_id == camp_id).delete(synchronize_session=False)
    db.query(models.CampClass).filter(models.CampClass.camp_id == camp_id).delete(
        synchronize_session=False
    )
    db.query(models.Station).filter(models.Station.camp_id == camp_id).delete(
        synchronize_session=False
    )

    db.delete(camp)
    db.commit()
    return {"message": "Camp permanently deleted"}


@router.delete("/{camp_id}")
def delete_camps(camp_id: int, db: Session = Depends(get_db)):
    camp = db.query(models.Camp).filter(models.Camp.id == camp_id).filter(models.Camp.deleted_at == None).first()
    if camp is None:
        raise HTTPException(status_code = 404, detail = "Camp not found")
    camp.deleted_at = datetime.now()
    db.commit()
    return {"message" : "Camp moved to trash"}