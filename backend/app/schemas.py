from pydantic import BaseModel, field_validator
from datetime import date, datetime
from typing import Literal

# Camp 
class CampResponse(BaseModel):
    id: int 
    name: str 
    join_code: str
    start_date: date
    end_date: date
    include_weekends: bool = True
    drive_folder_id: str | None = None
    
    model_config = {"from_attributes": True}
    
class CampCreate(BaseModel):
    name: str
    join_code: str
    start_date: date
    end_date: date
    include_weekends: bool = True
    
    @field_validator("name", "join_code")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class CampCloneRequest(CampCreate):
    pass

class CampUpdate(BaseModel):
    name: str | None = None
    join_code: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    include_weekends: bool | None = None
    
    @field_validator("name", "join_code")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v
    

# Leader
class LeaderResponse(BaseModel):
    id: int 
    full_name: str
    
    model_config = {"from_attributes": True}
    
class LeaderCreate(BaseModel):
    full_name: str
    
    @field_validator("full_name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() 
    

# Calendar
def _validate_hhmm(value: str) -> str:
    parts = value.strip().split(":")
    if len(parts) != 2 or not (parts[0].isdigit() and parts[1].isdigit()):
        raise ValueError("time must be in HH:MM format")
    h, m = int(parts[0]), int(parts[1])
    if not (0 <= h <= 23 and 0 <= m <= 59):
        raise ValueError("time out of range")
    return f"{h:02d}:{m:02d}"


class CalendarResponse(BaseModel):
    id: int 
    camp_id: int
    name: str
    day_start_time: str = "08:30"
    day_end_time: str = "16:30"
    
    model_config = {"from_attributes": True}
    
class CalendarCreate(BaseModel):
    name: str
    day_start_time: str = "08:30"
    day_end_time: str = "16:30"
    
    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()

    @field_validator("day_start_time", "day_end_time")
    @classmethod
    def valid_time(cls, v):
        return _validate_hhmm(v)


class CalendarUpdate(BaseModel):
    name: str | None = None
    day_start_time: str | None = None
    day_end_time: str | None = None

    @field_validator("day_start_time", "day_end_time")
    @classmethod
    def valid_optional_time(cls, v):
        if v is None:
            return None
        return _validate_hhmm(v)

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v
    

# Time Block
class TimeBlockResponse(BaseModel):
    id: int
    calendar_id: int 
    title: str 
    starts_at: datetime
    ends_at: datetime
    responsible_leader_id: int | None = None
    description: str | None = None 
    
    model_config = {"from_attributes": True}
    
class TimeBlockCreate(BaseModel):
    title: str 
    starts_at: datetime
    ends_at: datetime
    responsible_leader_id: int | None = None
    description: str | None = None 
    
    @field_validator("title")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()

class TimeBlockUpdate(BaseModel):
    title: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    responsible_leader_id: int | None = None
    description: str | None = None
    
    @field_validator("title")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v


class TimeBlockShift(BaseModel):
    from_starts_at: datetime
    until_at: datetime | None = None
    delta_minutes: int

    @field_validator("delta_minutes")
    @classmethod
    def must_be_nonzero(cls, v):
        if v == 0:
            raise ValueError("delta_minutes must be non-zero")
        return v


# Camp Class
class CampClassResponse(BaseModel):
    id: int
    camp_id: int
    name: str

    model_config = {"from_attributes": True}


class CampClassCreate(BaseModel):
    name: str

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class CampClassUpdate(BaseModel):
    name: str | None = None

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v


# Station
class StationResponse(BaseModel):
    id: int
    camp_id: int
    name: str

    model_config = {"from_attributes": True}


class StationCreate(BaseModel):
    name: str

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class StationUpdate(BaseModel):
    name: str | None = None

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v


# Team
class TeamResponse(BaseModel):
    id: int
    camp_id: int
    name: str
    class_id: int | None = None
    station_id: int | None = None

    model_config = {"from_attributes": True}


class TeamCreate(BaseModel):
    name: str
    class_id: int | None = None
    station_id: int | None = None

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class TeamUpdate(BaseModel):
    name: str | None = None
    class_id: int | None = None
    station_id: int | None = None

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v


# Resource
class ResourceResponse(BaseModel):
    id: int
    time_block_id: int
    kind: Literal["slides", "materials"]
    label: str
    url: str

    model_config = {"from_attributes": True}


class ResourceCreate(BaseModel):
    kind: Literal["slides", "materials"]
    label: str
    url: str

    @field_validator("label", "url")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class ResourceUpdate(BaseModel):
    kind: Literal["slides", "materials"] | None = None
    label: str | None = None
    url: str | None = None

    @field_validator("label", "url")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v


# Block Assignment (Station Rotation)
class BlockAssignmentResponse(BaseModel):
    time_block_id: int
    class_id: int
    station_id: int

    model_config = {"from_attributes": True}


class BlockAssignmentUpsert(BaseModel):
    station_id: int


# Camp Membership (Roster)
MembershipRole = Literal["leader", "csj", "coord"]


class CampMembershipResponse(BaseModel):
    camp_id: int
    leader_id: int
    leader_name: str
    role: MembershipRole
    team_id: int | None = None


class CampMembershipCreate(BaseModel):
    full_name: str
    role: MembershipRole = "leader"
    team_id: int | None = None

    @field_validator("full_name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class CampMembershipUpdate(BaseModel):
    role: MembershipRole | None = None
    team_id: int | None = None


# Points & Leaderboard
class PointEventResponse(BaseModel):
    id: int
    class_id: int
    class_name: str
    awarded_by: int
    awarded_by_name: str
    time_block_id: int | None = None
    amount: int
    reason: str
    created_at: datetime


class PointEventCreate(BaseModel):
    class_id: int
    awarded_by: int
    amount: int
    reason: str
    time_block_id: int | None = None

    @field_validator("amount")
    @classmethod
    def must_be_nonzero(cls, v):
        if v == 0:
            raise ValueError("amount must be non-zero")
        return v

    @field_validator("reason")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class LeaderboardSegment(BaseModel):
    label: str
    points: int


class LeaderboardEntry(BaseModel):
    class_id: int
    class_name: str
    total_points: int
    breakdown: list[LeaderboardSegment] = []


# Join Camp
class CampJoinRequest(BaseModel):
    join_code: str
    full_name: str
    team_name: str | None = None

    @field_validator("join_code", "full_name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class CampJoinResponse(BaseModel):
    camp_id: int
    camp_name: str
    leader_id: int
    leader_name: str
    role: MembershipRole
    team_id: int | None = None
    team_name: str | None = None
    class_id: int | None = None
    station_id: int | None = None
    default_calendar_id: int | None = None


# Task (CSJ & Coord only)
TaskStatus = Literal["todo", "in_progress", "done"]


class TaskResponse(BaseModel):
    id: int
    camp_id: int
    title: str
    description: str | None = None
    status: TaskStatus
    due_date: date | None = None
    assignee_leader_id: int | None = None
    assignee_name: str | None = None
    time_block_id: int | None = None
    time_block_title: str | None = None
    created_at: datetime


class TaskCreate(BaseModel):
    title: str
    description: str | None = None
    status: TaskStatus = "todo"
    due_date: date | None = None
    assignee_leader_id: int | None = None
    time_block_id: int | None = None

    @field_validator("title")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    status: TaskStatus | None = None
    due_date: date | None = None
    assignee_leader_id: int | None = None
    time_block_id: int | None = None

    @field_validator("title")
    @classmethod
    def must_not_be_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError("field must not be empty")
        return v.strip() if v else v


# Google Drive Sync
class CampDriveFolderUpdate(BaseModel):
    drive_folder: str | None = None


class DriveSyncResponse(BaseModel):
    synced: bool
    folder_path: str
    drive_file_id: str
    drive_file_url: str


# Responsible Leader & One-Off Leader Overrides
class ResponsibleLeaderUpdate(BaseModel):
    responsible_leader_id: int | None = None


class LeaderOverrideResponse(BaseModel):
    time_block_id: int
    leader_id: int
    leader_name: str
    station_id: int | None = None
    station_name: str | None = None
    note: str | None = None


class LeaderOverrideUpsert(BaseModel):
    station_id: int | None = None
    note: str | None = None
