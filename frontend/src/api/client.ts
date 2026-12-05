import type {
  Camp,
  CampCreate,
  CampUpdate,
  Leader,
  LeaderCreate,
  Calendar,
  CalendarCreate,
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
} from "../types";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export async function apiFetch<T>(
    path: string,
    options?: RequestInit,
): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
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

export function createCalendar(
  campId: number,
  data: CalendarCreate,
): Promise<Calendar> {
  return apiFetch<Calendar>(`/camps/${campId}/calendars/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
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