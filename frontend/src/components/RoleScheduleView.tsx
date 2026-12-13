import { useState } from "react";
import type { BlockAssignment, CampClass, Station, TimeBlock } from "../types";

interface Props {
  mode: "class" | "station";
  initialTargetId?: string | null;
  nowMs?: number;
  blocks: TimeBlock[];
  classes: CampClass[];
  stations: Station[];
  assignments: BlockAssignment[];
}

function formatRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt).toLocaleString([], {
    dateStyle: "short",
    timeStyle: "short",
  });
  const end = new Date(endsAt).toLocaleTimeString([], {
    timeStyle: "short",
  });
  return `${start} – ${end}`;
}

export function RoleScheduleView({
  mode,
  initialTargetId,
  nowMs,
  blocks,
  classes,
  stations,
  assignments,
}: Props) {
  const [selectedId, setSelectedId] = useState<string>(initialTargetId ?? "");

  const options = mode === "class" ? classes : stations;
  const activeId =
    selectedId && options.some((o) => String(o.id) === selectedId)
      ? Number(selectedId)
      : options[0]?.id ?? null;

  if (options.length === 0) {
    return (
      <p className="muted">
        Add at least one {mode === "class" ? "class" : "station"} on the camp page to use this view.
      </p>
    );
  }
  if (blocks.length === 0) {
    return <p className="muted">No time blocks yet.</p>;
  }

  const stationById = new Map(stations.map((s) => [s.id, s.name]));
  const classById = new Map(classes.map((c) => [c.id, c.name]));
  const nextUpcomingId =
    nowMs !== undefined
      ? blocks.find((b) => new Date(b.starts_at).getTime() > nowMs)?.id ?? null
      : null;

  return (
    <section style={{ marginTop: "1.5rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginBottom: "1rem" }}>
        <label htmlFor="role-view-select">
          <strong>{mode === "class" ? "Class:" : "Station:"}</strong>
        </label>
        <select
          id="role-view-select"
          value={activeId ?? ""}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {options.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.name}
            </option>
          ))}
        </select>
      </div>

      <ul>
        {blocks.map((block) => {
          const isCurrent =
            nowMs !== undefined &&
            new Date(block.starts_at).getTime() <= nowMs &&
            nowMs < new Date(block.ends_at).getTime();
          const isNext = !isCurrent && block.id === nextUpcomingId;
          const rowStyle = isCurrent
            ? {
                marginBottom: "0.75rem",
                padding: "10px 12px",
                background: "var(--accent-subtle)",
                border: "1px solid var(--accent)",
                borderRadius: "var(--radius-md)",
              }
            : { marginBottom: "0.75rem" };

          if (mode === "class") {
            const match = assignments.find(
              (a) => a.time_block_id === block.id && a.class_id === activeId,
            );
            const location = match
              ? stationById.get(match.station_id) ?? `Station #${match.station_id}`
              : "Whole camp / Unassigned";

            return (
              <li key={block.id} style={rowStyle}>
                {isCurrent && (
                  <span className="meta-tag accent" style={{ marginRight: "8px" }}>
                    Currently
                  </span>
                )}
                {isNext && (
                  <span className="meta-tag" style={{ marginRight: "8px" }}>
                    Up Next
                  </span>
                )}
                <strong>{block.title}</strong> ({formatRange(block.starts_at, block.ends_at)}) —{" "}
                <span>{location}</span>
              </li>
            );
          }

          const arriving = assignments
            .filter((a) => a.time_block_id === block.id && a.station_id === activeId)
            .map((a) => classById.get(a.class_id) ?? `Class #${a.class_id}`);

          return (
            <li key={block.id} style={rowStyle}>
              {isCurrent && (
                <span className="meta-tag accent" style={{ marginRight: "8px" }}>
                  Currently
                </span>
              )}
              {isNext && (
                <span className="meta-tag" style={{ marginRight: "8px" }}>
                  Up Next
                </span>
              )}
              <strong>{block.title}</strong> ({formatRange(block.starts_at, block.ends_at)}) —{" "}
              {arriving.length === 0 ? (
                <span className="muted">No classes scheduled</span>
              ) : (
                <span>
                  {arriving.join(", ")}
                  {arriving.length > 1 && (
                    <span style={{ color: "var(--warning)", marginLeft: "8px" }}>
                      (Overlap: {arriving.length} classes)
                    </span>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
