from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app import models, schemas
from app.dependencies import get_db, get_valid_time_block

router = APIRouter(
    prefix="/camps/{camp_id}/calendars/{calendar_id}/time_blocks/{block_id}/resources",
    tags=["resources"],
    dependencies=[Depends(get_valid_time_block)],
)


@router.get("/", response_model=List[schemas.ResourceResponse])
def list_resources(block_id: int, db: Session = Depends(get_db)):
    return (
        db.query(models.Resource)
        .filter(models.Resource.time_block_id == block_id)
        .all()
    )


@router.post("/", response_model=schemas.ResourceResponse)
def create_resource(
    block_id: int, resource: schemas.ResourceCreate, db: Session = Depends(get_db)
):
    db_resource = models.Resource(
        time_block_id=block_id,
        kind=resource.kind,
        label=resource.label,
        url=resource.url,
    )
    db.add(db_resource)
    db.commit()
    db.refresh(db_resource)
    return db_resource


@router.put("/{resource_id}", response_model=schemas.ResourceResponse)
def update_resource(
    block_id: int,
    resource_id: int,
    resource_update: schemas.ResourceUpdate,
    db: Session = Depends(get_db),
):
    resource = (
        db.query(models.Resource)
        .filter(models.Resource.id == resource_id)
        .filter(models.Resource.time_block_id == block_id)
        .first()
    )
    if resource is None:
        raise HTTPException(status_code=404, detail="Resource not found")
    for field, value in resource_update.model_dump(exclude_unset=True).items():
        setattr(resource, field, value)
    db.commit()
    db.refresh(resource)
    return resource


@router.delete("/{resource_id}")
def delete_resource(block_id: int, resource_id: int, db: Session = Depends(get_db)):
    resource = (
        db.query(models.Resource)
        .filter(models.Resource.id == resource_id)
        .filter(models.Resource.time_block_id == block_id)
        .first()
    )
    if resource is None:
        raise HTTPException(status_code=404, detail="Resource not found")
    db.delete(resource)
    db.commit()
    return {"message": "Resource deleted"}
