import { useState } from "react";
import { CampNav } from "../components/CampNav";
import { ClassesSection } from "../components/ClassesSection";
import { RotationMatrix } from "../components/RotationMatrix";
import { StationsSection } from "../components/StationsSection";
import { TeamsSection } from "../components/TeamsSection";
import { TimeGridView } from "../components/TimeGridView";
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

const BAR_COLORS = ["#EA580C", "#2F7D5B", "#2563EB", "#BE3A6B"];

export function BreakUiLab() {
  const [mode, setMode] = useState<FixtureMode>("worst");
  const data = buildFixture(mode);
  const maxPts = Math.max(1, ...data.leaderboard.map((e) => e.total_points));

  return (
    <main style={{ paddingBottom: "6rem" }}>
      <CampNav campId={1} calendarId={1} />

      <div className="camp-hero">
        <div style={{ minWidth: 0 }}>
          <p className="eyebrow">Break-UI Stress Lab ({mode})</p>
          <h1 style={{ margin: 0, overflowWrap: "anywhere" }}>{data.campName}</h1>
          <div className="camp-meta-row">
            <span className="badge-pill accent" style={{ maxWidth: "100%", overflowWrap: "anywhere", whiteSpace: "normal" }}>
              Code: {data.joinCode}
            </span>
            <span className="badge-pill">{data.dateRange}</span>
          </div>
          {data.driveFolderId && (
            <p className="muted" style={{ fontSize: "0.85rem", marginTop: "0.45rem", overflowWrap: "anywhere" }}>
              Drive Folder: <code>{data.driveFolderId}</code>
            </p>
          )}
        </div>
        <button type="button" className="btn-compact">
          Edit Camp
        </button>
      </div>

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
                      height: "1.5rem",
                      background: "var(--surface-muted)",
                      borderRadius: "8px",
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
                          width: `${(Math.max(0, seg.points) / maxPts) * 100}%`,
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

      <TimeGridView
        campId={1}
        calendarId={1}
        blocks={data.blocks}
        classes={data.classes}
        stations={data.stations}
        assignments={data.assignments}
      />

      <div
        role="toolbar"
        aria-label="Break-UI fixture mode"
        style={{
          position: "fixed",
          bottom: "0.75rem",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 100,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0.2rem",
          padding: "0.3rem",
          borderRadius: "16px",
          background: "var(--surface)",
          border: "1px solid var(--border-strong)",
          boxShadow: "var(--shadow-pop)",
          width: "max-content",
          maxWidth: "calc(100vw - 1rem)",
        }}
      >
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className="btn-compact"
            onClick={() => setMode(m.id)}
            style={{
              borderRadius: "999px",
              padding: "0.25rem 0.6rem",
              minHeight: "1.85rem",
              fontSize: "0.8rem",
              borderColor: mode === m.id ? "var(--accent)" : "transparent",
              background: mode === m.id ? "var(--accent-soft)" : "transparent",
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
