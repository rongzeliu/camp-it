from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List
from app import models, schemas
from app.dependencies import get_db, get_valid_camp

router = APIRouter(
    prefix="/camps/{camp_id}/classes",
    tags=["classes"],
    dependencies=[Depends(get_valid_camp)],
)


@router.get("/", response_model=List[schemas.CampClassResponse])
def list_classes(camp_id: int, db: Session = Depends(get_db)):
    return db.query(models.CampClass).filter(models.CampClass.camp_id == camp_id).all()


@router.post("/", response_model=schemas.CampClassResponse)
def create_class(
    camp_id: int, camp_class: schemas.CampClassCreate, db: Session = Depends(get_db)
):
    db_class = models.CampClass(camp_id=camp_id, name=camp_class.name)
    db.add(db_class)
    db.flush()
    db.add(
        models.Team(
            camp_id=camp_id,
            name=db_class.name,
            class_id=db_class.id,
            station_id=None,
        )
    )
    db.commit()
    db.refresh(db_class)
    return db_class


@router.get("/{class_id}", response_model=schemas.CampClassResponse)
def get_class(camp_id: int, class_id: int, db: Session = Depends(get_db)):
    camp_class = (
        db.query(models.CampClass)
        .filter(models.CampClass.id == class_id)
        .filter(models.CampClass.camp_id == camp_id)
        .first()
    )
    if camp_class is None:
        raise HTTPException(status_code=404, detail="Class not found")
    return camp_class


@router.put("/{class_id}", response_model=schemas.CampClassResponse)
def update_class(
    camp_id: int,
    class_id: int,
    class_update: schemas.CampClassUpdate,
    db: Session = Depends(get_db),
):
    camp_class = (
        db.query(models.CampClass)
        .filter(models.CampClass.id == class_id)
        .filter(models.CampClass.camp_id == camp_id)
        .first()
    )
    if camp_class is None:
        raise HTTPException(status_code=404, detail="Class not found")
    for field, value in class_update.model_dump(exclude_unset=True).items():
        setattr(camp_class, field, value)
    db.commit()
    db.refresh(camp_class)
    return camp_class


@router.delete("/{class_id}")
def delete_class(camp_id: int, class_id: int, db: Session = Depends(get_db)):
    camp_class = (
        db.query(models.CampClass)
        .filter(models.CampClass.id == class_id)
        .filter(models.CampClass.camp_id == camp_id)
        .first()
    )
    if camp_class is None:
        raise HTTPException(status_code=404, detail="Class not found")
    try:
        db.query(models.BlockAssignment).filter(
            models.BlockAssignment.class_id == class_id
        ).delete()
        db.delete(camp_class)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Cannot delete class while teams or point events still reference it",
        )
    return {"message": "Class deleted"}
