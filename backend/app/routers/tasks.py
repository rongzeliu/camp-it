from typing import List
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_db, get_valid_camp


def require_csj_or_coord(
    camp_id: int,
    x_actor_leader_id: int | None = Header(default=None),
    db: Session = Depends(get_db),
) -> None:
    if x_actor_leader_id is None:
        return
    membership = (
        db.query(models.CampMembership)
        .filter(
            models.CampMembership.camp_id == camp_id,
            models.CampMembership.leader_id == x_actor_leader_id,
        )
        .first()
    )
    if membership is None or membership.role not in ("csj", "coord"):
        raise HTTPException(
            status_code=403,
            detail="Tasks are restricted to CSJs and Coords",
        )


router = APIRouter(
    prefix="/camps/{camp_id}/tasks",
    tags=["tasks"],
    dependencies=[Depends(get_valid_camp), Depends(require_csj_or_coord)],
)


def _serialize_task(
    task: models.Task,
    leader: models.Leader | None,
    block: models.TimeBlock | None,
) -> schemas.TaskResponse:
    return schemas.TaskResponse(
        id=task.id,
        camp_id=task.camp_id,
        title=task.title,
        description=task.description,
        status=task.status,
        due_date=task.due_date,
        assignee_leader_id=task.assignee_leader_id,
        assignee_name=leader.full_name if leader else None,
        time_block_id=task.time_block_id,
        time_block_title=block.title if block else None,
        created_at=task.created_at,
    )


def _validate_links(
    camp_id: int,
    assignee_leader_id: int | None,
    time_block_id: int | None,
    db: Session,
) -> tuple[models.Leader | None, models.TimeBlock | None]:
    leader = None
    if assignee_leader_id is not None:
        row = (
            db.query(models.CampMembership, models.Leader)
            .join(models.Leader, models.CampMembership.leader_id == models.Leader.id)
            .filter(
                models.CampMembership.camp_id == camp_id,
                models.CampMembership.leader_id == assignee_leader_id,
            )
            .first()
        )
        if row is None:
            raise HTTPException(status_code=404, detail="Assignee not found in camp roster")
        leader = row[1]

    block = None
    if time_block_id is not None:
        block = (
            db.query(models.TimeBlock)
            .join(models.Calendar, models.TimeBlock.calendar_id == models.Calendar.id)
            .filter(
                models.TimeBlock.id == time_block_id,
                models.Calendar.camp_id == camp_id,
            )
            .first()
        )
        if block is None:
            raise HTTPException(status_code=404, detail="Time block not found in this camp")

    return leader, block


@router.get("/", response_model=List[schemas.TaskResponse])
def list_tasks(camp_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(models.Task, models.Leader, models.TimeBlock)
        .outerjoin(models.Leader, models.Task.assignee_leader_id == models.Leader.id)
        .outerjoin(models.TimeBlock, models.Task.time_block_id == models.TimeBlock.id)
        .filter(models.Task.camp_id == camp_id)
        .order_by(models.Task.due_date.asc().nullslast(), models.Task.id.desc())
        .all()
    )
    return [_serialize_task(task, leader, block) for task, leader, block in rows]


@router.post("/", response_model=schemas.TaskResponse)
def create_task(
    camp_id: int,
    payload: schemas.TaskCreate,
    db: Session = Depends(get_db),
):
    leader, block = _validate_links(
        camp_id, payload.assignee_leader_id, payload.time_block_id, db
    )
    task = models.Task(
        camp_id=camp_id,
        title=payload.title,
        description=payload.description,
        status=payload.status,
        due_date=payload.due_date,
        assignee_leader_id=payload.assignee_leader_id,
        time_block_id=payload.time_block_id,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return _serialize_task(task, leader, block)


@router.put("/{task_id}", response_model=schemas.TaskResponse)
def update_task(
    camp_id: int,
    task_id: int,
    payload: schemas.TaskUpdate,
    db: Session = Depends(get_db),
):
    task = (
        db.query(models.Task)
        .filter(models.Task.id == task_id, models.Task.camp_id == camp_id)
        .first()
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    fields = payload.model_fields_set
    if "title" in fields and payload.title is not None:
        task.title = payload.title
    if "description" in fields:
        task.description = payload.description
    if "status" in fields and payload.status is not None:
        task.status = payload.status
    if "due_date" in fields:
        task.due_date = payload.due_date
    if "assignee_leader_id" in fields:
        task.assignee_leader_id = payload.assignee_leader_id
    if "time_block_id" in fields:
        task.time_block_id = payload.time_block_id

    leader, block = _validate_links(
        camp_id, task.assignee_leader_id, task.time_block_id, db
    )
    db.commit()
    db.refresh(task)
    return _serialize_task(task, leader, block)


@router.delete("/{task_id}")
def delete_task(camp_id: int, task_id: int, db: Session = Depends(get_db)):
    task = (
        db.query(models.Task)
        .filter(models.Task.id == task_id, models.Task.camp_id == camp_id)
        .first()
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"message": "Task deleted"}
