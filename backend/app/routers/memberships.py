from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_db, get_valid_camp

router = APIRouter(
    prefix="/camps/{camp_id}/memberships",
    tags=["memberships"],
    dependencies=[Depends(get_valid_camp)],
)


def _validate_team_in_camp(camp_id: int, team_id: int | None, db: Session) -> None:
    if team_id is None:
        return
    team = (
        db.query(models.Team)
        .filter(models.Team.id == team_id, models.Team.camp_id == camp_id)
        .first()
    )
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found in this camp")


@router.get("/", response_model=List[schemas.CampMembershipResponse])
def list_memberships(camp_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(models.CampMembership, models.Leader)
        .join(models.Leader, models.CampMembership.leader_id == models.Leader.id)
        .filter(models.CampMembership.camp_id == camp_id)
        .all()
    )
    return [
        schemas.CampMembershipResponse(
            camp_id=membership.camp_id,
            leader_id=membership.leader_id,
            leader_name=leader.full_name,
            role=membership.role,
            team_id=membership.team_id,
        )
        for membership, leader in rows
    ]


@router.post("/", response_model=schemas.CampMembershipResponse)
def create_membership(
    camp_id: int,
    payload: schemas.CampMembershipCreate,
    db: Session = Depends(get_db),
):
    _validate_team_in_camp(camp_id, payload.team_id, db)

    leader = models.Leader(full_name=payload.full_name)
    db.add(leader)
    db.flush()

    membership = models.CampMembership(
        camp_id=camp_id,
        leader_id=leader.id,
        role=payload.role,
        team_id=payload.team_id,
    )
    db.add(membership)
    db.commit()
    db.refresh(membership)

    return schemas.CampMembershipResponse(
        camp_id=membership.camp_id,
        leader_id=membership.leader_id,
        leader_name=leader.full_name,
        role=membership.role,
        team_id=membership.team_id,
    )


@router.put("/{leader_id}", response_model=schemas.CampMembershipResponse)
def update_membership(
    camp_id: int,
    leader_id: int,
    payload: schemas.CampMembershipUpdate,
    db: Session = Depends(get_db),
):
    row = (
        db.query(models.CampMembership, models.Leader)
        .join(models.Leader, models.CampMembership.leader_id == models.Leader.id)
        .filter(
            models.CampMembership.camp_id == camp_id,
            models.CampMembership.leader_id == leader_id,
        )
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Membership not found")

    membership, leader = row
    fields = payload.model_fields_set
    if "role" in fields and payload.role is not None:
        membership.role = payload.role
    if "team_id" in fields:
        _validate_team_in_camp(camp_id, payload.team_id, db)
        membership.team_id = payload.team_id

    db.commit()
    db.refresh(membership)

    return schemas.CampMembershipResponse(
        camp_id=membership.camp_id,
        leader_id=membership.leader_id,
        leader_name=leader.full_name,
        role=membership.role,
        team_id=membership.team_id,
    )


@router.delete("/{leader_id}")
def delete_membership(camp_id: int, leader_id: int, db: Session = Depends(get_db)):
    membership = (
        db.query(models.CampMembership)
        .filter(
            models.CampMembership.camp_id == camp_id,
            models.CampMembership.leader_id == leader_id,
        )
        .first()
    )
    if membership is None:
        raise HTTPException(status_code=404, detail="Membership not found")
    db.delete(membership)
    db.commit()
    return {"message": "Membership deleted"}
