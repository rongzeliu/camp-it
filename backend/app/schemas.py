from pydantic import BaseModel, Field, field_validator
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
    name: str = Field(max_length=120)
    join_code: str = Field(max_length=64)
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
    name: str | None = Field(default=None, max_length=120)
    join_code: str | None = Field(default=None, max_length=64)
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
    full_name: str = Field(max_length=120)
    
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
    special_days: dict[str, str] = {}
    
    model_config = {"from_attributes": True}
    
class CalendarCreate(BaseModel):
    name: str = Field(max_length=120)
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
    name: str | None = Field(default=None, max_length=120)
    day_start_time: str | None = None
    day_end_time: str | None = None
    special_days: dict[str, str] | None = None

    @field_validator("special_days")
    @classmethod
    def valid_special_days(cls, v):
        if v is None:
            return None
        cleaned: dict[str, str] = {}
        for day_key, label in v.items():
            key_str = str(day_key).strip()
            try:
                date.fromisoformat(key_str)
            except ValueError as exc:
                raise ValueError(f"Invalid date key in special_days: {key_str}") from exc
            trimmed = str(label).strip()[:80]
            if trimmed:
                cleaned[key_str] = trimmed
        return cleaned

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
    title: str = Field(max_length=120)
    starts_at: datetime
    ends_at: datetime
    responsible_leader_id: int | None = None
    description: str | None = Field(default=None, max_length=4000)
    
    @field_validator("title")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()

class TimeBlockUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    responsible_leader_id: int | None = None
    description: str | None = Field(default=None, max_length=4000)
    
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
    name: str = Field(max_length=120)

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class CampClassUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=120)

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
    name: str = Field(max_length=120)

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class StationUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=120)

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
    name: str = Field(max_length=120)
    class_id: int | None = None
    station_id: int | None = None

    @field_validator("name")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class TeamUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=120)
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
    label: str = Field(max_length=120)
    url: str = Field(max_length=2048)

    @field_validator("label", "url")
    @classmethod
    def must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError("field must not be empty")
        return v.strip()


class ResourceUpdate(BaseModel):
    kind: Literal["slides", "materials"] | None = None
    label: str | None = Field(default=None, max_length=120)
    url: str | None = Field(default=None, max_length=2048)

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
    full_name: str = Field(max_length=120)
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


class AiRosterPlanRequest(BaseModel):
    raw_text: str = Field(max_length=12000)
    instructions: str | None = Field(default=None, max_length=500)

    @field_validator("raw_text")
    @classmethod
    def raw_text_not_empty(cls, v):
        if not v.strip():
            raise ValueError("raw_text must not be empty")
        return v.strip()


class AiRosterAssignment(BaseModel):
    full_name: str
    role: MembershipRole = "leader"
    team_id: int | None = None
    reason: str = ""


class AiRosterPlanResponse(BaseModel):
    summary: str
    assignments: list[AiRosterAssignment]


class AiStatusResponse(BaseModel):
    configured: bool
    model: str


class AiImageImportRequest(BaseModel):
    image_base64: str
    mime_type: Literal["image/png", "image/jpeg", "image/webp"] = "image/png"
    instructions: str | None = Field(default=None, max_length=500)


class AiImportedLeader(BaseModel):
    full_name: str = Field(max_length=120)
    role: MembershipRole = "leader"


class AiImportedGroup(BaseModel):
    name: str = Field(max_length=120)
    kind: Literal["class", "station", "general"]
    leaders: list[AiImportedLeader] = []


class AiImageImportResponse(BaseModel):
    summary: str
    groups: list[AiImportedGroup]


class AiApplyStructureRequest(BaseModel):
    groups: list[AiImportedGroup]


class AiApplyStructureResponse(BaseModel):
    classes_created: int
    stations_created: int
    teams_created: int
    leaders_added: int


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
    reason: str = Field(max_length=500)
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
    join_code: str = Field(max_length=64)
    full_name: str = Field(max_length=120)
    team_name: str | None = Field(default=None, max_length=120)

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
    title: str = Field(max_length=120)
    description: str | None = Field(default=None, max_length=500)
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
    title: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=500)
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
    note: str | None = Field(default=None, max_length=500)
