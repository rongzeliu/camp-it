// Camp
export interface Camp {
  id: number;
  name: string;
  join_code: string;
  start_date: string; // ISO date string from JSON, e.g. "2027-07-01"
  end_date: string;
  include_weekends: boolean;
  drive_folder_id: string | null;
}

export interface CampCreate {
  name: string;
  join_code: string;
  start_date: string;
  end_date: string;
  include_weekends?: boolean;
}

export interface CampUpdate {
  name?: string;
  join_code?: string;
  start_date?: string;
  end_date?: string;
  include_weekends?: boolean;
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
  day_start_time: string;
  day_end_time: string;
  special_days: Record<string, string>;
}

export interface CalendarCreate {
  name: string;
  day_start_time?: string;
  day_end_time?: string;
}

export interface CalendarUpdate {
  name?: string;
  day_start_time?: string;
  day_end_time?: string;
  special_days?: Record<string, string>;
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

// Block Assignment (Station Rotation)
export interface BlockAssignment {
  time_block_id: number;
  class_id: number;
  station_id: number;
}

// Camp Membership (Roster)
export type MembershipRole = "leader" | "csj" | "coord";

export interface CampMembership {
  camp_id: number;
  leader_id: number;
  leader_name: string;
  role: MembershipRole;
  team_id: number | null;
}

export interface CampMembershipCreate {
  full_name: string;
  role: MembershipRole;
  team_id?: number | null;
}

export interface CampMembershipUpdate {
  role?: MembershipRole;
  team_id?: number | null;
}

export interface AiRosterAssignment {
  full_name: string;
  role: MembershipRole;
  team_id: number | null;
  reason: string;
}

export interface AiRosterPlanResponse {
  summary: string;
  assignments: AiRosterAssignment[];
}

export interface AiStatusResponse {
  configured: boolean;
  model: string;
}

export type AiImportedGroupKind = "class" | "station" | "general";

export interface AiImportedLeader {
  full_name: string;
  role: MembershipRole;
}

export interface AiImportedGroup {
  name: string;
  kind: AiImportedGroupKind;
  leaders: AiImportedLeader[];
}

export interface AiImageImportResponse {
  summary: string;
  groups: AiImportedGroup[];
}

export interface AiApplyStructureResponse {
  classes_created: number;
  stations_created: number;
  teams_created: number;
  leaders_added: number;
}

// Points & Leaderboard
export interface PointEvent {
  id: number;
  class_id: number;
  class_name: string;
  awarded_by: number;
  awarded_by_name: string;
  time_block_id: number | null;
  amount: number;
  reason: string;
  created_at: string;
}

export interface PointEventCreate {
  class_id: number;
  awarded_by: number;
  amount: number;
  reason: string;
  time_block_id?: number | null;
}

export interface LeaderboardSegment {
  label: string;
  points: number;
}

export interface LeaderboardEntry {
  class_id: number;
  class_name: string;
  total_points: number;
  breakdown: LeaderboardSegment[];
}

// Join Camp
export interface CampJoinRequest {
  join_code: string;
  full_name: string;
  team_name?: string | null;
}

export interface CampJoinResponse {
  camp_id: number;
  camp_name: string;
  leader_id: number;
  leader_name: string;
  role: MembershipRole;
  team_id: number | null;
  team_name: string | null;
  class_id: number | null;
  station_id: number | null;
  default_calendar_id: number | null;
  google_email?: string | null;
}

// Google Drive Sync
export interface DriveSyncResponse {
  synced: boolean;
  folder_path: string;
  drive_file_id: string;
  drive_file_url: string;
}

// Leader Overrides (one-off exceptions)
export interface LeaderOverride {
  time_block_id: number;
  leader_id: number;
  leader_name: string;
  station_id: number | null;
  station_name: string | null;
  note: string | null;
}

export interface LeaderOverrideUpsert {
  station_id?: number | null;
  note?: string | null;
}

// Task (CSJ & Coord only)
export type TaskStatus = "todo" | "in_progress" | "done";

export interface Task {
  id: number;
  camp_id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  due_date: string | null;
  assignee_leader_id: number | null;
  assignee_name: string | null;
  time_block_id: number | null;
  time_block_title: string | null;
  created_at: string;
}

export interface TaskCreate {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  due_date?: string | null;
  assignee_leader_id?: number | null;
  time_block_id?: number | null;
}

export interface TaskUpdate {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  due_date?: string | null;
  assignee_leader_id?: number | null;
  time_block_id?: number | null;
}
