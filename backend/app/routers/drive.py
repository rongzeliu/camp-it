import urllib.error
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.dependencies import get_actor_leader_id, get_db, get_valid_camp, get_valid_time_block
from app.services import google_drive

router = APIRouter(tags=["drive"])


@router.put("/camps/{camp_id}/drive-folder", response_model=schemas.CampResponse)
def set_camp_drive_folder(
    camp_id: int,
    payload: schemas.CampDriveFolderUpdate,
    camp: models.Camp = Depends(get_valid_camp),
    db: Session = Depends(get_db),
):
    camp.drive_folder_id = google_drive.extract_drive_folder_id(payload.drive_folder)
    db.commit()
    db.refresh(camp)
    return camp


@router.post(
    "/camps/{camp_id}/calendars/{calendar_id}/time_blocks/{block_id}/resources/{resource_id}/sync-drive",
    response_model=schemas.DriveSyncResponse,
)
def sync_resource_to_drive(
    camp_id: int,
    calendar_id: int,
    block_id: int,
    resource_id: int,
    actor_leader_id: int | None = Depends(get_actor_leader_id),
    camp: models.Camp = Depends(get_valid_camp),
    block: models.TimeBlock = Depends(get_valid_time_block),
    db: Session = Depends(get_db),
):
    if not camp.drive_folder_id:
        raise HTTPException(
            status_code=400,
            detail="Set a Google Drive folder on the Camp page before syncing",
        )

    if actor_leader_id is None:
        raise HTTPException(
            status_code=401,
            detail="Sign in with Google first to sync resources to Drive",
        )

    account = (
        db.query(models.Account)
        .filter(models.Account.leader_id == actor_leader_id)
        .first()
    )
    if account is None or not account.google_access_token:
        raise HTTPException(
            status_code=401,
            detail="Your current session is not connected to Google Drive — sign in with Google",
        )

    resource = (
        db.query(models.Resource)
        .filter(
            models.Resource.id == resource_id,
            models.Resource.time_block_id == block.id,
        )
        .first()
    )
    if resource is None:
        raise HTTPException(status_code=404, detail="Resource not found")

    # Compute Camp Folder / <Station or General> / Day <N>
    day_num = max(1, (block.starts_at.date() - camp.start_date).days + 1)
    day_folder_name = f"Day {day_num}"

    station_names = [
        name
        for (name,) in db.query(models.Station.name)
        .join(models.BlockAssignment, models.BlockAssignment.station_id == models.Station.id)
        .filter(models.BlockAssignment.time_block_id == block.id)
        .distinct()
        .all()
    ]
    station_folder_name = station_names[0] if len(station_names) == 1 else "General"

    def _run_sync(token: str) -> tuple[str, str]:
        station_folder_id = google_drive.ensure_subfolder(
            camp.drive_folder_id, station_folder_name, token
        )
        day_folder_id = google_drive.ensure_subfolder(
            station_folder_id, day_folder_name, token
        )
        return google_drive.upload_link_file(
            day_folder_id, resource.label, resource.kind, resource.url, token
        )

    try:
        file_id, file_url = _run_sync(account.google_access_token)
    except urllib.error.HTTPError as err:
        if err.code == 401 and account.google_refresh_token:
            new_token = google_drive.refresh_access_token(account.google_refresh_token)
            account.google_access_token = new_token
            db.commit()
            file_id, file_url = _run_sync(new_token)
        else:
            detail = err.read().decode("utf-8", errors="ignore")
            raise HTTPException(
                status_code=502, detail=f"Google Drive API error ({err.code}): {detail}"
            )

    return schemas.DriveSyncResponse(
        synced=True,
        folder_path=f"{station_folder_name} / {day_folder_name}",
        drive_file_id=file_id,
        drive_file_url=file_url,
    )
