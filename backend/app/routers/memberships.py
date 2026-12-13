from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_db, get_valid_camp
from app.services.gemini_roster import (
    GeminiConfigError,
    GeminiRequestError,
    get_gemini_model,
    is_gemini_configured,
    plan_roster_with_gemini,
)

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


@router.get("/ai-status", response_model=schemas.AiStatusResponse)
def get_ai_roster_status():
    return schemas.AiStatusResponse(
        configured=is_gemini_configured(),
        model=get_gemini_model(),
    )


@router.post("/ai-plan", response_model=schemas.AiRosterPlanResponse)
def ai_plan_roster(
    camp_id: int,
    payload: schemas.AiRosterPlanRequest,
    db: Session = Depends(get_db),
):
    teams = db.query(models.Team).filter(models.Team.camp_id == camp_id).all()
    memberships = (
        db.query(models.CampMembership)
        .filter(models.CampMembership.camp_id == camp_id)
        .all()
    )
    counts: dict[int, int] = {}
    for m in memberships:
        if m.team_id is not None:
            counts[m.team_id] = counts.get(m.team_id, 0) + 1

    team_context = [
        {
            "id": t.id,
            "name": t.name,
            "kind": (
                "class"
                if t.class_id is not None
                else "station"
                if t.station_id is not None
                else "general"
            ),
            "current_count": counts.get(t.id, 0),
        }
        for t in teams
    ]

    try:
        result = plan_roster_with_gemini(
            raw_text=payload.raw_text,
            instructions=payload.instructions,
            teams=team_context,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except GeminiRequestError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return schemas.AiRosterPlanResponse(**result)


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
