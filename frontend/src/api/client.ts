import { getCampSession } from "../session";
import type {
  AiApplyStructureResponse,
  AiImageImportResponse,
  AiImportedGroup,
  AiRosterPlanResponse,
  AiStatusResponse,
  Camp,
  CampCreate,
  CampUpdate,
  Leader,
  LeaderCreate,
  Calendar,
  CalendarCreate,
  CalendarUpdate,
  TimeBlock,
  TimeBlockCreate,
  TimeBlockUpdate,
  CampClass,
  CampClassCreate,
  CampClassUpdate,
  Station,
  StationCreate,
  StationUpdate,
  Team,
  TeamCreate,
  TeamUpdate,
  Resource,
  ResourceCreate,
  ResourceUpdate,
  BlockAssignment,
  CampMembership,
  CampMembershipCreate,
  CampMembershipUpdate,
  PointEvent,
  PointEventCreate,
  LeaderboardEntry,
  CampJoinRequest,
  CampJoinResponse,
  Task,
  TaskCreate,
  TaskUpdate,
  DriveSyncResponse,
  LeaderOverride,
  LeaderOverrideUpsert,
} from "../types";

export const API_BASE =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:8000" : "/api");

export async function apiFetch<T>(
    path: string,
    options?: RequestInit,
): Promise<T> {
    const session = getCampSession();
    const actorHeaders: Record<string, string> = session
        ? { "X-Actor-Leader-Id": String(session.leader_id) }
        : {};
    const res = await fetch(`${API_BASE}${path}`, {
        credentials: "include",
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...actorHeaders,
            ...options?.headers,
        },
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(error.detail ?? "Request failed");
    }

    return res.json() as Promise<T>;
}

// Camps
export function listCamps(): Promise<Camp[]> {
  return apiFetch<Camp[]>("/camps/");
}

export function createCamp(data: CampCreate): Promise<Camp> {
  return apiFetch<Camp>("/camps/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getCamp(campId: number): Promise<Camp> {
  return apiFetch<Camp>(`/camps/${campId}`);
}

export function updateCamp(campId: number, data: CampUpdate): Promise<Camp> {
  return apiFetch<Camp>(`/camps/${campId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteCamp(campId: number): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/camps/${campId}`, {
    method: "DELETE",
  });
}

export function listTrashedCamps(): Promise<Camp[]> {
  return apiFetch<Camp[]>("/camps/trash");
}

export function restoreCamp(campId: number): Promise<Camp> {
  return apiFetch<Camp>(`/camps/${campId}/restore`, {
    method: "POST",
  });
}

export function permanentlyDeleteCamp(campId: number): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/camps/${campId}/permanent`, {
    method: "DELETE",
  });
}

export function cloneCamp(campId: number, data: CampCreate): Promise<Camp> {
  return apiFetch<Camp>(`/camps/${campId}/clone`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function joinCamp(data: CampJoinRequest): Promise<CampJoinResponse> {
  return apiFetch<CampJoinResponse>("/camps/join", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

// Leaders
export function listLeaders(): Promise<Leader[]> {
  return apiFetch<Leader[]>("/leaders/");
}

export function createLeader(data: LeaderCreate): Promise<Leader> {
  return apiFetch<Leader>("/leaders/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

// Calendars
export function listCalendars(campId: number): Promise<Calendar[]> {
  return apiFetch<Calendar[]>(`/camps/${campId}/calendars/`);
}

export function getCalendar(
  campId: number,
  calendarId: number,
): Promise<Calendar> {
  return apiFetch<Calendar>(`/camps/${campId}/calendars/${calendarId}`);
}

export function createCalendar(
  campId: number,
  data: CalendarCreate,
): Promise<Calendar> {
  return apiFetch<Calendar>(`/camps/${campId}/calendars/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateCalendar(
  campId: number,
  calendarId: number,
  data: CalendarUpdate,
): Promise<Calendar> {
  return apiFetch<Calendar>(`/camps/${campId}/calendars/${calendarId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteCalendar(
  campId: number,
  calendarId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/camps/${campId}/calendars/${calendarId}`,
    { method: "DELETE" },
  );
}

// Time Blocks
export function listTimeBlocks(
  campId: number,
  calendarId: number,
): Promise<TimeBlock[]> {
  return apiFetch<TimeBlock[]>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/`,
  );
}

export function createTimeBlock(
  campId: number,
  calendarId: number,
  data: TimeBlockCreate,
): Promise<TimeBlock> {
  return apiFetch<TimeBlock>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/`,
    {
      method: "POST",
      body: JSON.stringify(data),
    },
  );
}

export function updateTimeBlock(
  campId: number,
  calendarId: number,
  blockId: number,
  data: TimeBlockUpdate,
): Promise<TimeBlock> {
  return apiFetch<TimeBlock>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
  );
}

export function deleteTimeBlock(
  campId: number,
  calendarId: number,
  blockId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}`,
    { method: "DELETE" },
  );
}

export function shiftTimeBlocks(
  campId: number,
  calendarId: number,
  fromStartsAt: string,
  deltaMinutes: number,
  untilAt?: string,
): Promise<TimeBlock[]> {
  return apiFetch<TimeBlock[]>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/shift`,
    {
      method: "POST",
      body: JSON.stringify({
        from_starts_at: fromStartsAt,
        delta_minutes: deltaMinutes,
        until_at: untilAt ?? null,
      }),
    },
  );
}

// Camp Classes
export function listClasses(campId: number): Promise<CampClass[]> {
  return apiFetch<CampClass[]>(`/camps/${campId}/classes/`);
}

export function createClass(
  campId: number,
  data: CampClassCreate,
): Promise<CampClass> {
  return apiFetch<CampClass>(`/camps/${campId}/classes/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateClass(
  campId: number,
  classId: number,
  data: CampClassUpdate,
): Promise<CampClass> {
  return apiFetch<CampClass>(`/camps/${campId}/classes/${classId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteClass(
  campId: number,
  classId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/camps/${campId}/classes/${classId}`, {
    method: "DELETE",
  });
}

// Stations
export function listStations(campId: number): Promise<Station[]> {
  return apiFetch<Station[]>(`/camps/${campId}/stations/`);
}

export function createStation(
  campId: number,
  data: StationCreate,
): Promise<Station> {
  return apiFetch<Station>(`/camps/${campId}/stations/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateStation(
  campId: number,
  stationId: number,
  data: StationUpdate,
): Promise<Station> {
  return apiFetch<Station>(`/camps/${campId}/stations/${stationId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteStation(
  campId: number,
  stationId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/camps/${campId}/stations/${stationId}`,
    { method: "DELETE" },
  );
}

// Teams
export function listTeams(campId: number): Promise<Team[]> {
  return apiFetch<Team[]>(`/camps/${campId}/teams/`);
}

export function createTeam(campId: number, data: TeamCreate): Promise<Team> {
  return apiFetch<Team>(`/camps/${campId}/teams/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateTeam(
  campId: number,
  teamId: number,
  data: TeamUpdate,
): Promise<Team> {
  return apiFetch<Team>(`/camps/${campId}/teams/${teamId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteTeam(
  campId: number,
  teamId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/camps/${campId}/teams/${teamId}`, {
    method: "DELETE",
  });
}

// Resources
export function listResources(
  campId: number,
  calendarId: number,
  blockId: number,
): Promise<Resource[]> {
  return apiFetch<Resource[]>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}/resources/`,
  );
}

export function createResource(
  campId: number,
  calendarId: number,
  blockId: number,
  data: ResourceCreate,
): Promise<Resource> {
  return apiFetch<Resource>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}/resources/`,
    {
      method: "POST",
      body: JSON.stringify(data),
    },
  );
}

export function updateResource(
  campId: number,
  calendarId: number,
  blockId: number,
  resourceId: number,
  data: ResourceUpdate,
): Promise<Resource> {
  return apiFetch<Resource>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}/resources/${resourceId}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
  );
}

export function deleteResource(
  campId: number,
  calendarId: number,
  blockId: number,
  resourceId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}/resources/${resourceId}`,
    { method: "DELETE" },
  );
}

// Block Assignments (Station Rotation)
export function listBlockAssignments(
  campId: number,
  calendarId: number,
): Promise<BlockAssignment[]> {
  return apiFetch<BlockAssignment[]>(
    `/camps/${campId}/calendars/${calendarId}/assignments/`,
  );
}

export function upsertBlockAssignment(
  campId: number,
  calendarId: number,
  blockId: number,
  classId: number,
  stationId: number,
): Promise<BlockAssignment> {
  return apiFetch<BlockAssignment>(
    `/camps/${campId}/calendars/${calendarId}/assignments/${blockId}/classes/${classId}`,
    {
      method: "PUT",
      body: JSON.stringify({ station_id: stationId }),
    },
  );
}

export function deleteBlockAssignment(
  campId: number,
  calendarId: number,
  blockId: number,
  classId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/camps/${campId}/calendars/${calendarId}/assignments/${blockId}/classes/${classId}`,
    { method: "DELETE" },
  );
}

// Camp Memberships (Roster)
export function listMemberships(campId: number): Promise<CampMembership[]> {
  return apiFetch<CampMembership[]>(`/camps/${campId}/memberships/`);
}

export function createMembership(
  campId: number,
  data: CampMembershipCreate,
): Promise<CampMembership> {
  return apiFetch<CampMembership>(`/camps/${campId}/memberships/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateMembership(
  campId: number,
  leaderId: number,
  data: CampMembershipUpdate,
): Promise<CampMembership> {
  return apiFetch<CampMembership>(`/camps/${campId}/memberships/${leaderId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteMembership(
  campId: number,
  leaderId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/camps/${campId}/memberships/${leaderId}`,
    { method: "DELETE" },
  );
}

export function getAiRosterStatus(campId: number): Promise<AiStatusResponse> {
  return apiFetch<AiStatusResponse>(`/camps/${campId}/memberships/ai-status`);
}

export function aiPlanRoster(
  campId: number,
  data: { raw_text: string; instructions?: string | null },
): Promise<AiRosterPlanResponse> {
  return apiFetch<AiRosterPlanResponse>(`/camps/${campId}/memberships/ai-plan`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function aiImportStructureImage(
  campId: number,
  data: {
    image_base64: string;
    mime_type: "image/png" | "image/jpeg" | "image/webp";
    instructions?: string | null;
  },
): Promise<AiImageImportResponse> {
  return apiFetch<AiImageImportResponse>(`/camps/${campId}/memberships/ai-import-image`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function aiApplyCampStructure(
  campId: number,
  groups: AiImportedGroup[],
): Promise<AiApplyStructureResponse> {
  return apiFetch<AiApplyStructureResponse>(`/camps/${campId}/memberships/ai-apply-structure`, {
    method: "POST",
    body: JSON.stringify({ groups }),
  });
}

// Points & Leaderboard
export function listPointEvents(campId: number): Promise<PointEvent[]> {
  return apiFetch<PointEvent[]>(`/camps/${campId}/points/`);
}

export function createPointEvent(
  campId: number,
  data: PointEventCreate,
): Promise<PointEvent> {
  return apiFetch<PointEvent>(`/camps/${campId}/points/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getLeaderboard(campId: number): Promise<LeaderboardEntry[]> {
  return apiFetch<LeaderboardEntry[]>(`/camps/${campId}/points/leaderboard`);
}

// Tasks (CSJ & Coord only)
export function listTasks(campId: number): Promise<Task[]> {
  return apiFetch<Task[]>(`/camps/${campId}/tasks/`);
}

export function createTask(campId: number, data: TaskCreate): Promise<Task> {
  return apiFetch<Task>(`/camps/${campId}/tasks/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateTask(
  campId: number,
  taskId: number,
  data: TaskUpdate,
): Promise<Task> {
  return apiFetch<Task>(`/camps/${campId}/tasks/${taskId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteTask(
  campId: number,
  taskId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/camps/${campId}/tasks/${taskId}`, {
    method: "DELETE",
  });
}

// Google Drive Sync
export function setCampDriveFolder(
  campId: number,
  driveFolder: string | null,
): Promise<Camp> {
  return apiFetch<Camp>(`/camps/${campId}/drive-folder`, {
    method: "PUT",
    body: JSON.stringify({ drive_folder: driveFolder }),
  });
}

export function syncResourceToDrive(
  campId: number,
  calendarId: number,
  blockId: number,
  resourceId: number,
): Promise<DriveSyncResponse> {
  return apiFetch<DriveSyncResponse>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}/resources/${resourceId}/sync-drive`,
    { method: "POST" },
  );
}

// Auth
export function logoutSession(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/logout", { method: "POST" });
}

// Responsible Leader
export function setResponsibleLeader(
  campId: number,
  calendarId: number,
  blockId: number,
  responsibleLeaderId: number | null,
): Promise<TimeBlock> {
  return apiFetch<TimeBlock>(
    `/camps/${campId}/calendars/${calendarId}/time_blocks/${blockId}/responsible`,
    {
      method: "PUT",
      body: JSON.stringify({ responsible_leader_id: responsibleLeaderId }),
    },
  );
}

// Leader Overrides
export function listOverrides(
  campId: number,
  calendarId: number,
): Promise<LeaderOverride[]> {
  return apiFetch<LeaderOverride[]>(
    `/camps/${campId}/calendars/${calendarId}/overrides/`,
  );
}

export function upsertOverride(
  campId: number,
  calendarId: number,
  blockId: number,
  leaderId: number,
  data: LeaderOverrideUpsert,
): Promise<LeaderOverride> {
  return apiFetch<LeaderOverride>(
    `/camps/${campId}/calendars/${calendarId}/overrides/${blockId}/leaders/${leaderId}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
  );
}

export function deleteOverride(
  campId: number,
  calendarId: number,
  blockId: number,
  leaderId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/camps/${campId}/calendars/${calendarId}/overrides/${blockId}/leaders/${leaderId}`,
    { method: "DELETE" },
  );
}