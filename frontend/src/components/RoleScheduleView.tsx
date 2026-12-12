import { useState } from "react";
import type { BlockAssignment, CampClass, Station, TimeBlock } from "../types";

interface Props {
  mode: "class" | "station";
  initialTargetId?: string | null;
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
      <p>
        Add at least one {mode === "class" ? "class" : "station"} on the camp page to use this view.
      </p>
    );
  }
  if (blocks.length === 0) {
    return <p>No time blocks yet.</p>;
  }

  const stationById = new Map(stations.map((s) => [s.id, s.name]));
  const classById = new Map(classes.map((c) => [c.id, c.name]));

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
          if (mode === "class") {
            const match = assignments.find(
              (a) => a.time_block_id === block.id && a.class_id === activeId,
            );
            const location = match
              ? stationById.get(match.station_id) ?? `Station #${match.station_id}`
              : "Whole camp / Unassigned";

            return (
              <li key={block.id} style={{ marginBottom: "0.75rem" }}>
                <strong>{block.title}</strong> ({formatRange(block.starts_at, block.ends_at)}) —{" "}
                <span>{location}</span>
              </li>
            );
          }

          const arriving = assignments
            .filter((a) => a.time_block_id === block.id && a.station_id === activeId)
            .map((a) => classById.get(a.class_id) ?? `Class #${a.class_id}`);

          return (
            <li key={block.id} style={{ marginBottom: "0.75rem" }}>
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
