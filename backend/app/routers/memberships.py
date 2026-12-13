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
    parse_camp_structure_from_image,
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


@router.post("/ai-import-image", response_model=schemas.AiImageImportResponse)
def ai_import_structure_image(
    payload: schemas.AiImageImportRequest,
):
    if len(payload.image_base64) > 10_000_000:
        raise HTTPException(status_code=413, detail="Image is too large (max ~7 MB).")
    try:
        result = parse_camp_structure_from_image(
            image_base64=payload.image_base64,
            mime_type=payload.mime_type,
            instructions=payload.instructions,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except GeminiRequestError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return schemas.AiImageImportResponse(**result)


@router.post("/ai-apply-structure", response_model=schemas.AiApplyStructureResponse)
def ai_apply_camp_structure(
    camp_id: int,
    payload: schemas.AiApplyStructureRequest,
    db: Session = Depends(get_db),
):
    existing_classes = {
        c.name.strip().lower(): c
        for c in db.query(models.CampClass).filter(models.CampClass.camp_id == camp_id).all()
    }
    existing_stations = {
        s.name.strip().lower(): s
        for s in db.query(models.Station).filter(models.Station.camp_id == camp_id).all()
    }
    existing_teams = db.query(models.Team).filter(models.Team.camp_id == camp_id).all()
    team_by_class_id = {t.class_id: t for t in existing_teams if t.class_id is not None}
    team_by_station_id = {t.station_id: t for t in existing_teams if t.station_id is not None}
    team_by_name = {t.name.strip().lower(): t for t in existing_teams}

    classes_created = 0
    stations_created = 0
    teams_created = 0
    leaders_added = 0

    for group in payload.groups:
        g_name = group.name.strip()[:120]
        if not g_name:
            continue
        key = g_name.lower()
        target_team: models.Team | None = None

        if group.kind == "class":
            cls = existing_classes.get(key)
            if cls is None:
                cls = models.CampClass(camp_id=camp_id, name=g_name)
                db.add(cls)
                db.flush()
                existing_classes[key] = cls
                classes_created += 1
            target_team = team_by_class_id.get(cls.id)
            if target_team is None:
                target_team = models.Team(
                    camp_id=camp_id, name=g_name, class_id=cls.id, station_id=None
                )
                db.add(target_team)
                db.flush()
                team_by_class_id[cls.id] = target_team
                team_by_name[key] = target_team
                teams_created += 1
        elif group.kind == "station":
            st = existing_stations.get(key)
            if st is None:
                st = models.Station(camp_id=camp_id, name=g_name)
                db.add(st)
                db.flush()
                existing_stations[key] = st
                stations_created += 1
            target_team = team_by_station_id.get(st.id)
            if target_team is None:
                target_team = models.Team(
                    camp_id=camp_id, name=g_name, class_id=None, station_id=st.id
                )
                db.add(target_team)
                db.flush()
                team_by_station_id[st.id] = target_team
                team_by_name[key] = target_team
                teams_created += 1
        else:
            target_team = team_by_name.get(key)
            if target_team is None:
                target_team = models.Team(
                    camp_id=camp_id, name=g_name, class_id=None, station_id=None
                )
                db.add(target_team)
                db.flush()
                team_by_name[key] = target_team
                teams_created += 1

        for item in group.leaders:
            full_name = item.full_name.strip()[:120]
            if not full_name:
                continue
            leader = models.Leader(full_name=full_name)
            db.add(leader)
            db.flush()
            membership = models.CampMembership(
                camp_id=camp_id,
                leader_id=leader.id,
                role=item.role,
                team_id=target_team.id if target_team else None,
            )
            db.add(membership)
            leaders_added += 1

    db.commit()
    return schemas.AiApplyStructureResponse(
        classes_created=classes_created,
        stations_created=stations_created,
        teams_created=teams_created,
        leaders_added=leaders_added,
    )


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
