// Camp
export interface Camp {
  id: number;
  name: string;
  join_code: string;
  start_date: string; // ISO date string from JSON, e.g. "2027-07-01"
  end_date: string;
}

export interface CampCreate {
  name: string;
  join_code: string;
  start_date: string;
  end_date: string;
}

export interface CampUpdate {
  name?: string;
  join_code?: string;
  start_date?: string;
  end_date?: string;
}

// Leader
export interface Leader {
  id: number;
  full_name: string;
}

export interface LeaderCreate {
  full_name: string;
}

// Calendar
export interface Calendar {
  id: number;
  camp_id: number;
  name: string;
}

export interface CalendarCreate {
  name: string;
}

// Time Block
export interface TimeBlock {
  id: number;
  calendar_id: number;
  title: string;
  starts_at: string; // ISO datetime string from JSON
  ends_at: string;
  responsible_leader_id: number | null;
  description: string | null;
}

export interface TimeBlockCreate {
  title: string;
  starts_at: string;
  ends_at: string;
  responsible_leader_id?: number | null;
  description?: string | null;
}

export interface TimeBlockUpdate {
  title?: string;
  starts_at?: string;
  ends_at?: string;
  responsible_leader_id?: number | null;
  description?: string | null;
}

// Camp Class
export interface CampClass {
  id: number;
  camp_id: number;
  name: string;
}

export interface CampClassCreate {
  name: string;
}

export interface CampClassUpdate {
  name?: string;
}

// Station
export interface Station {
  id: number;
  camp_id: number;
  name: string;
}

export interface StationCreate {
  name: string;
}

export interface StationUpdate {
  name?: string;
}

// Team
export interface Team {
  id: number;
  camp_id: number;
  name: string;
  class_id: number | null;
  station_id: number | null;
}

export interface TeamCreate {
  name: string;
  class_id?: number | null;
  station_id?: number | null;
}

export interface TeamUpdate {
  name?: string;
  class_id?: number | null;
  station_id?: number | null;
}

// Resource
export type ResourceKind = "slides" | "materials";

export interface Resource {
  id: number;
  time_block_id: number;
  kind: ResourceKind;
  label: string;
  url: string;
}

export interface ResourceCreate {
  kind: ResourceKind;
  label: string;
  url: string;
}

export interface ResourceUpdate {
  kind?: ResourceKind;
  label?: string;
  url?: string;
}
