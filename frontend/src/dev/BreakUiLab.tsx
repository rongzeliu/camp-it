import { useState } from "react";
import { CampNav } from "../components/CampNav";
import { ClassesSection } from "../components/ClassesSection";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DateRangeField } from "../components/DateRangeField";
import { InteractiveScheduleGrid } from "../components/InteractiveScheduleGrid";
import { RotationMatrix } from "../components/RotationMatrix";
import { StationsSection } from "../components/StationsSection";
import { TeamsSection } from "../components/TeamsSection";
import { formatDateRange } from "../dates";
import type {
  BlockAssignment,
  CampClass,
  LeaderboardEntry,
  Station,
  Team,
  TimeBlock,
} from "../types";

type FixtureMode = "demo" | "worst" | "empty" | "one" | "huge";

interface FixtureSet {
  campName: string;
  joinCode: string;
  dateRange: string;
  driveFolderId: string | null;
  classes: CampClass[];
  stations: Station[];
  teams: Team[];
  blocks: TimeBlock[];
  assignments: BlockAssignment[];
  leaderboard: LeaderboardEntry[];
}

const numFmt = new Intl.NumberFormat();

function buildFixture(mode: FixtureMode): FixtureSet {
  if (mode === "empty") {
    return {
      campName: "Empty Camp",
      joinCode: "EMPTY",
      dateRange: formatDateRange("2026-07-01", "2026-07-05"),
      driveFolderId: null,
      classes: [],
      stations: [],
      teams: [],
      blocks: [],
      assignments: [],
      leaderboard: [],
    };
  }

  if (mode === "one") {
    return {
      campName: "Solo Retreat",
      joinCode: "ONE1",
      dateRange: formatDateRange("2026-07-10", "2026-07-10"),
      driveFolderId: "1SingleFolderId",
      classes: [{ id: 1, camp_id: 1, name: "A" }],
      stations: [{ id: 1, camp_id: 1, name: "Craft" }],
      teams: [{ id: 1, camp_id: 1, name: "Team 1", class_id: 1, station_id: null }],
      blocks: [
        {
          id: 1,
          calendar_id: 1,
          title: "Opening Circle",
          starts_at: "2026-07-10T09:00:00",
          ends_at: "2026-07-10T09:45:00",
          description: null,
          responsible_leader_id: null,
        },
      ],
      assignments: [{ time_block_id: 1, class_id: 1, station_id: 1 }],
      leaderboard: [
        {
          class_id: 1,
          class_name: "A",
          total_points: 1,
          breakdown: [{ label: "Opening Circle", points: 1 }],
        },
      ],
    };
  }

  if (mode === "huge") {
    const classes: CampClass[] = Array.from({ length: 24 }, (_, i) => ({
      id: i + 1,
      camp_id: 1,
      name: `Cabin ${i + 1} — ${["Eagles", "Bears", "Otters", "Foxes"][i % 4]}`,
    }));
    const stations: Station[] = Array.from({ length: 12 }, (_, i) => ({
      id: i + 1,
      camp_id: 1,
      name: `Station ${i + 1}: ${["Archery", "Canoeing", "Crafts", "Campfire Cooking"][i % 4]}`,
    }));
    const teams: Team[] = Array.from({ length: 16 }, (_, i) => ({
      id: i + 1,
      camp_id: 1,
      name: `Leader Crew ${i + 1}`,
      class_id: i % 2 === 0 ? (i % 12) + 1 : null,
      station_id: i % 2 === 1 ? (i % 12) + 1 : null,
    }));
    const blocks: TimeBlock[] = Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      calendar_id: 1,
      title: `Rotation Block ${i + 1}`,
      starts_at: `2026-07-10T${String(8 + i).padStart(2, "0")}:00:00`,
      ends_at: `2026-07-10T${String(9 + i).padStart(2, "0")}:00:00`,
      description: null,
      responsible_leader_id: 1,
    }));
    const assignments: BlockAssignment[] = blocks.flatMap((b, bi) =>
      classes.slice(0, 8).map((c, ci) => ({
        time_block_id: b.id,
        class_id: c.id,
        station_id: stations[(bi + ci) % stations.length].id,
      })),
    );
    const leaderboard: LeaderboardEntry[] = classes.map((c, i) => ({
      class_id: c.id,
      class_name: c.name,
      total_points: (25 - i) * 45,
      breakdown: [
        { label: "Archery", points: (25 - i) * 20 },
        { label: "Crafts", points: (25 - i) * 15 },
        { label: "Campfire", points: (25 - i) * 10 },
      ],
    }));

    return {
      campName: "Mega Summer Jamboree 2026",
      joinCode: "MEGA2026",
      dateRange: formatDateRange("2026-07-01", "2026-08-31"),
      driveFolderId: "1MegaCampDriveFolder2026",
      classes,
      stations,
      teams,
      blocks,
      assignments,
      leaderboard,
    };
  }

  if (mode === "worst") {
    return {
      campName:
        "Interregional Leadership & Wilderness Stewardship Symposium — Northwind Valley Expedition 2026",
      joinCode: "SUPERLONGUNBREAKABLEJOINCODE2026NORTHWINDVALLEY",
      dateRange: formatDateRange("2026-07-01", "2026-08-15"),
      driveFolderId:
        "1aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789_extremely_long_unbreakable_drive_folder_identifier_xyz",
      classes: [
        {
          id: 1,
          camp_id: 1,
          name: "Aleksandra Wiśniewska-Kowalczyk Senior Wilderness Cohort (Group 12-B)",
        },
        { id: 2, camp_id: 1, name: "Jo" },
        {
          id: 3,
          camp_id: 1,
          name: "bartholomew.fitzgerald@northwind-industries-holdings.example.com",
        },
      ],
      stations: [
        {
          id: 1,
          camp_id: 1,
          name: "Environmental Science, Watershed Restoration & Kayaking Pavilion (North Pier)",
        },
        { id: 2, camp_id: 1, name: "X" },
      ],
      teams: [
        {
          id: 1,
          camp_id: 1,
          name: "Operations-And-Emergency-Preparedness-Coordinating-Committee",
          class_id: 1,
          station_id: null,
        },
        { id: 2, camp_id: 1, name: "Q", class_id: null, station_id: 1 },
        {
          id: 3,
          camp_id: 1,
          name: "General-Audio-Visual-And-Stage-Production-Crew",
          class_id: null,
          station_id: null,
        },
      ],
      blocks: [
        {
          id: 1,
          calendar_id: 1,
          title:
            "Morning All-Camp Assembly, Announcements, Safety Briefing & Song Practice (Main Amphitheater)",
          starts_at: "2026-07-10T08:30:00",
          ends_at: "2026-07-10T09:15:00",
          description: "All cabins gather at North Amphitheater.",
          responsible_leader_id: 1,
        },
        {
          id: 2,
          calendar_id: 1,
          title: "Short",
          starts_at: "2026-07-10T09:15:00",
          ends_at: "2026-07-10T09:30:00",
          description: null,
          responsible_leader_id: null,
        },
        {
          id: 3,
          calendar_id: 1,
          title: "https://camp-it.onrender.com/very/long/unbreakable/resource/schedule/reference/block-3",
          starts_at: "2026-07-10T09:30:00",
          ends_at: "2026-07-10T11:00:00",
          description: null,
          responsible_leader_id: 2,
        },
      ],
      assignments: [
        { time_block_id: 1, class_id: 1, station_id: 1 },
        { time_block_id: 1, class_id: 2, station_id: 1 }, // intentional overlap!
        { time_block_id: 3, class_id: 3, station_id: 2 },
      ],
      leaderboard: [
        {
          class_id: 1,
          class_name: "Aleksandra Wiśniewska-Kowalczyk Senior Wilderness Cohort (Group 12-B)",
          total_points: 1284500,
          breakdown: [
            { label: "Environmental Science & Watershed Restoration", points: 784500 },
            { label: "Campfire Skit Championship", points: 500000 },
          ],
        },
        {
          class_id: 2,
          class_name: "Jo",
          total_points: 1,
          breakdown: [{ label: "Environmental Science & Watershed Restoration", points: 1 }],
        },
        {
          class_id: 3,
          class_name: "bartholomew.fitzgerald@northwind-industries-holdings.example.com",
          total_points: 0,
          breakdown: [],
        },
      ],
    };
  }

  // Default: demo
  return {
    campName: "Pinecone Summer Camp 2026",
    joinCode: "PINE26",
    dateRange: formatDateRange("2026-07-12", "2026-07-18"),
    driveFolderId: "1PineconeCamp2026",
    classes: [
      { id: 1, camp_id: 1, name: "Eagles (Grade 3)" },
      { id: 2, camp_id: 1, name: "Otters (Grade 4)" },
    ],
    stations: [
      { id: 1, camp_id: 1, name: "Archery" },
      { id: 2, camp_id: 1, name: "Crafts" },
    ],
    teams: [
      { id: 1, camp_id: 1, name: "Eagles Leaders", class_id: 1, station_id: null },
      { id: 2, camp_id: 1, name: "Crafts Crew", class_id: null, station_id: 2 },
    ],
    blocks: [
      {
        id: 1,
        calendar_id: 1,
        title: "Morning Rotation 1",
        starts_at: "2026-07-12T09:00:00",
        ends_at: "2026-07-12T10:00:00",
        description: null,
        responsible_leader_id: 1,
      },
      {
        id: 2,
        calendar_id: 1,
        title: "Morning Rotation 2",
        starts_at: "2026-07-12T10:15:00",
        ends_at: "2026-07-12T11:15:00",
        description: null,
        responsible_leader_id: 2,
      },
    ],
    assignments: [
      { time_block_id: 1, class_id: 1, station_id: 1 },
      { time_block_id: 1, class_id: 2, station_id: 2 },
      { time_block_id: 2, class_id: 1, station_id: 2 },
      { time_block_id: 2, class_id: 2, station_id: 1 },
    ],
    leaderboard: [
      {
        class_id: 1,
        class_name: "Eagles (Grade 3)",
        total_points: 120,
        breakdown: [
          { label: "Archery", points: 70 },
          { label: "Crafts", points: 50 },
        ],
      },
      {
        class_id: 2,
        class_name: "Otters (Grade 4)",
        total_points: 95,
        breakdown: [
          { label: "Archery", points: 45 },
          { label: "Crafts", points: 50 },
        ],
      },
    ],
  };
}

const MODES: { id: FixtureMode; label: string }[] = [
  { id: "demo", label: "Demo" },
  { id: "worst", label: "Worst case" },
  { id: "empty", label: "Empty" },
  { id: "one", label: "One" },
  { id: "huge", label: "Huge" },
];

const BAR_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-5)"];

export function BreakUiLab() {
  const [mode, setMode] = useState<FixtureMode>("worst");
  const [startDate, setStartDate] = useState("2026-07-10");
  const [endDate, setEndDate] = useState("2026-07-14");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const data = buildFixture(mode);
  const maxPts = Math.max(1, ...data.leaderboard.map((e) => e.total_points));
  const schedStart = mode === "huge" ? "2026-07-10" : "2026-07-10";
  const schedEnd = mode === "huge" ? "2026-07-16" : mode === "one" ? "2026-07-10" : "2026-07-12";

  return (
    <main style={{ paddingBottom: "6rem" }}>
      <CampNav campId={1} calendarId={1} />

      <div className="camp-hero">
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, overflowWrap: "anywhere" }}>{data.campName}</h1>
          <div className="camp-meta-row">
            <code>{data.joinCode}</code>
            <span>{data.dateRange}</span>
          </div>
          {data.driveFolderId && (
            <p className="muted" style={{ fontSize: "0.85rem", marginTop: "0.45rem", overflowWrap: "anywhere" }}>
              Drive Folder: <code>{data.driveFolderId}</code>
            </p>
          )}
        </div>
        <div className="row-actions">
          <button type="button" className="btn-compact" onClick={() => setConfirmOpen(true)}>
            Test Confirm Modal
          </button>
          <button type="button" className="btn-compact">
            Edit Camp
          </button>
        </div>
      </div>

      <section>
        <h2>Date Range Picker Stress Test</h2>
        <div style={{ maxWidth: "420px" }}>
          <DateRangeField
            startDate={startDate}
            endDate={endDate}
            align="left"
            onChange={(s, e) => {
              setStartDate(s);
              setEndDate(e);
            }}
          />
        </div>
      </section>

      <div className="camp-setup-grid">
        <ClassesSection
          campId={1}
          classes={data.classes}
          onCreated={() => {}}
          onUpdated={() => {}}
          onDeleted={() => {}}
        />
        <StationsSection
          campId={1}
          stations={data.stations}
          onCreated={() => {}}
          onUpdated={() => {}}
          onDeleted={() => {}}
        />
        <TeamsSection
          campId={1}
          classes={data.classes}
          stations={data.stations}
          teams={data.teams}
          onCreated={() => {}}
          onDeleted={() => {}}
        />

        <section>
          <h2>Leaderboard Preview</h2>
          {data.leaderboard.length === 0 ? (
            <p className="muted">No classes yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {data.leaderboard.map((entry, idx) => (
                <div key={entry.class_id}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      gap: "0.75rem",
                      flexWrap: "wrap",
                      marginBottom: "0.3rem",
                    }}
                  >
                    <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                      <strong>#{idx + 1}</strong> {entry.class_name}
                    </span>
                    <strong style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                      {numFmt.format(entry.total_points)}{" "}
                      {Math.abs(entry.total_points) === 1 ? "pt" : "pts"}
                    </strong>
                  </div>
                  <div
                    style={{
                      width: "100%",
                      height: "24px",
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-sm)",
                      overflow: "hidden",
                      display: "flex",
                    }}
                  >
                    {(entry.breakdown.length > 0
                      ? entry.breakdown
                      : [{ label: "Total", points: entry.total_points }]
                    ).map((seg, si) => (
                      <div
                        key={seg.label}
                        style={{
                          width: `${(Math.max(0, seg.points) / maxPts) * 80}%`,
                          height: "100%",
                          backgroundColor: BAR_COLORS[si % BAR_COLORS.length],
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <RotationMatrix
        campId={1}
        calendarId={1}
        blocks={data.blocks}
        classes={data.classes}
        stations={data.stations}
        assignments={data.assignments}
        onUpsert={() => {}}
        onDelete={() => {}}
      />

      <InteractiveScheduleGrid
        campId={1}
        calendarId={1}
        campStartDate={schedStart}
        campEndDate={schedEnd}
        includeWeekends={true}
        dayStartTime="08:30"
        dayEndTime="16:30"
        blocks={data.blocks}
        classes={data.classes}
        stations={data.stations}
        memberships={[]}
        assignments={data.assignments}
        canEdit={true}
        canAssignResponsible={true}
        actorLeaderId={null}
        onCreateBlock={async (d) => ({
          id: Date.now(),
          calendar_id: 1,
          title: d.title,
          starts_at: d.starts_at,
          ends_at: d.ends_at,
          description: d.description,
          responsible_leader_id: null,
        })}
        onUpdateBlock={async (id, d) => ({
          id,
          calendar_id: 1,
          title: d.title ?? "Updated",
          starts_at: d.starts_at ?? "2026-07-10T09:00:00",
          ends_at: d.ends_at ?? "2026-07-10T10:00:00",
          description: d.description ?? null,
          responsible_leader_id: null,
        })}
        onDeleteBlock={async () => {}}
        onSetResponsible={async () => {}}
        onCopyDay={async () => 0}
      />

      <ConfirmDialog
        open={confirmOpen}
        title={`Permanently delete "${data.campName}"?`}
        description="This removes the camp and all of its schedules, rosters, points, and tasks. This cannot be undone."
        confirmLabel="Delete immediately"
        destructive
        onConfirm={() => setConfirmOpen(false)}
        onCancel={() => setConfirmOpen(false)}
      />

      <div
        role="toolbar"
        aria-label="Break-UI fixture mode"
        style={{
          position: "fixed",
          bottom: "0.75rem",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 45,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0.2rem",
          padding: "4px",
          borderRadius: "var(--radius-lg)",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-overlay)",
          width: "max-content",
          maxWidth: "calc(100vw - 16px)",
        }}
      >
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className="btn-compact"
            onClick={() => setMode(m.id)}
            style={{
              borderRadius: "var(--radius-md)",
              padding: "4px 10px",
              minHeight: "28px",
              fontSize: "0.8rem",
              borderColor: mode === m.id ? "var(--accent)" : "transparent",
              background: mode === m.id ? "var(--accent-subtle)" : "transparent",
              color: mode === m.id ? "var(--accent)" : "var(--text-muted)",
              whiteSpace: "nowrap",
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
    </main>
  );
}
