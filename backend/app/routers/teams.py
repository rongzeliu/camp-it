from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List
from app import models, schemas
from app.dependencies import get_db, get_valid_camp

router = APIRouter(
    prefix="/camps/{camp_id}/teams",
    tags=["teams"],
    dependencies=[Depends(get_valid_camp)],
)


@router.get("/", response_model=List[schemas.TeamResponse])
def list_teams(camp_id: int, db: Session = Depends(get_db)):
    return db.query(models.Team).filter(models.Team.camp_id == camp_id).all()


@router.post("/", response_model=schemas.TeamResponse)
def create_team(camp_id: int, team: schemas.TeamCreate, db: Session = Depends(get_db)):
    db_team = models.Team(
        camp_id=camp_id,
        name=team.name,
        class_id=team.class_id,
        station_id=team.station_id,
    )
    try:
        db.add(db_team)
        db.commit()
        db.refresh(db_team)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Team must link to exactly one valid class or station",
        )
    return db_team


@router.get("/{team_id}", response_model=schemas.TeamResponse)
def get_team(camp_id: int, team_id: int, db: Session = Depends(get_db)):
    team = (
        db.query(models.Team)
        .filter(models.Team.id == team_id)
        .filter(models.Team.camp_id == camp_id)
        .first()
    )
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found")
    return team


@router.put("/{team_id}", response_model=schemas.TeamResponse)
def update_team(
    camp_id: int,
    team_id: int,
    team_update: schemas.TeamUpdate,
    db: Session = Depends(get_db),
):
    team = (
        db.query(models.Team)
        .filter(models.Team.id == team_id)
        .filter(models.Team.camp_id == camp_id)
        .first()
    )
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found")
    for field, value in team_update.model_dump(exclude_unset=True).items():
        setattr(team, field, value)
    try:
        db.commit()
        db.refresh(team)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Team must link to exactly one valid class or station",
        )
    return team


@router.delete("/{team_id}")
def delete_team(camp_id: int, team_id: int, db: Session = Depends(get_db)):
    team = (
        db.query(models.Team)
        .filter(models.Team.id == team_id)
        .filter(models.Team.camp_id == camp_id)
        .first()
    )
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found")
    db.query(models.CampMembership).filter(
        models.CampMembership.team_id == team_id
    ).update({models.CampMembership.team_id: None})
    db.delete(team)
    db.commit()
    return {"message": "Team deleted"}
