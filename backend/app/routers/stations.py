from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from typing import List
from app import models, schemas
from app.dependencies import get_db, get_valid_camp

router = APIRouter(
    prefix="/camps/{camp_id}/stations",
    tags=["stations"],
    dependencies=[Depends(get_valid_camp)],
)


@router.get("/", response_model=List[schemas.StationResponse])
def list_stations(camp_id: int, db: Session = Depends(get_db)):
    return db.query(models.Station).filter(models.Station.camp_id == camp_id).all()


@router.post("/", response_model=schemas.StationResponse)
def create_station(
    camp_id: int, station: schemas.StationCreate, db: Session = Depends(get_db)
):
    db_station = models.Station(camp_id=camp_id, name=station.name)
    db.add(db_station)
    db.flush()
    db.add(
        models.Team(
            camp_id=camp_id,
            name=db_station.name,
            class_id=None,
            station_id=db_station.id,
        )
    )
    db.commit()
    db.refresh(db_station)
    return db_station


@router.get("/{station_id}", response_model=schemas.StationResponse)
def get_station(camp_id: int, station_id: int, db: Session = Depends(get_db)):
    station = (
        db.query(models.Station)
        .filter(models.Station.id == station_id)
        .filter(models.Station.camp_id == camp_id)
        .first()
    )
    if station is None:
        raise HTTPException(status_code=404, detail="Station not found")
    return station


@router.put("/{station_id}", response_model=schemas.StationResponse)
def update_station(
    camp_id: int,
    station_id: int,
    station_update: schemas.StationUpdate,
    db: Session = Depends(get_db),
):
    station = (
        db.query(models.Station)
        .filter(models.Station.id == station_id)
        .filter(models.Station.camp_id == camp_id)
        .first()
    )
    if station is None:
        raise HTTPException(status_code=404, detail="Station not found")
    for field, value in station_update.model_dump(exclude_unset=True).items():
        setattr(station, field, value)
    db.commit()
    db.refresh(station)
    return station


@router.delete("/{station_id}")
def delete_station(camp_id: int, station_id: int, db: Session = Depends(get_db)):
    station = (
        db.query(models.Station)
        .filter(models.Station.id == station_id)
        .filter(models.Station.camp_id == camp_id)
        .first()
    )
    if station is None:
        raise HTTPException(status_code=404, detail="Station not found")
    try:
        db.query(models.BlockAssignment).filter(
            models.BlockAssignment.station_id == station_id
        ).delete()
        db.query(models.LeaderOverride).filter(
            models.LeaderOverride.station_id == station_id
        ).update({models.LeaderOverride.station_id: None})
        db.delete(station)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Cannot delete station while teams still reference it",
        )
    return {"message": "Station deleted"}
