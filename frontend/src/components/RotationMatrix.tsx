import { useState } from "react";
import { deleteBlockAssignment, upsertBlockAssignment } from "../api/client";
import type { BlockAssignment, CampClass, Station, TimeBlock } from "../types";

interface Props {
  campId: number;
  calendarId: number;
  blocks: TimeBlock[];
  classes: CampClass[];
  stations: Station[];
  assignments: BlockAssignment[];
  onUpsert: (assignment: BlockAssignment) => void;
  onDelete: (blockId: number, classId: number) => void;
}

export function RotationMatrix({
  campId,
  calendarId,
  blocks,
  classes,
  stations,
  assignments,
  onUpsert,
  onDelete,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [overriddenRows, setOverriddenRows] = useState<Record<number, string>>({});

  if (blocks.length === 0) {
    return <p>Add at least one time block to build the station rotation matrix.</p>;
  }
  if (classes.length === 0 || stations.length === 0) {
    return (
      <p>
        Add at least one class and one station on the camp page before assigning rotations.
      </p>
    );
  }

  const stationById = new Map(stations.map((s) => [s.id, s.name]));
  const assignmentMap = new Map(
    assignments.map((a) => [`${a.time_block_id}:${a.class_id}`, a.station_id]),
  );

  async function handleChange(blockId: number, classId: number, rawStationId: string) {
    setError(null);
    try {
      if (rawStationId === "") {
        await deleteBlockAssignment(campId, calendarId, blockId, classId);
        onDelete(blockId, classId);
      } else {
        const saved = await upsertBlockAssignment(
          campId,
          calendarId,
          blockId,
          classId,
          Number(rawStationId),
        );
        onUpsert(saved);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update assignment");
    }
  }

  return (
    <section style={{ marginTop: "1.5rem" }}>
      <h2>Station Rotation Matrix</h2>
      {error && <p style={{ color: "red" }}>{error}</p>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "0.5rem", borderBottom: "2px solid #ccc" }}>
                Time Block
              </th>
              {classes.map((cls) => (
                <th
                  key={cls.id}
                  style={{ textAlign: "left", padding: "0.5rem", borderBottom: "2px solid #ccc" }}
                >
                  {cls.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {blocks.map((block) => {
              const stationCounts = new Map<number, number>();
              for (const cls of classes) {
                const stId = assignmentMap.get(`${block.id}:${cls.id}`);
                if (stId !== undefined) {
                  stationCounts.set(stId, (stationCounts.get(stId) ?? 0) + 1);
                }
              }
              const overlaps = [...stationCounts.entries()]
                .filter(([, count]) => count > 1)
                .map(([stId, count]) => `${stationById.get(stId) ?? `#${stId}`} (${count})`);
              const overlapKey = overlaps.join("|");
              const isOverridden = overlapKey !== "" && overriddenRows[block.id] === overlapKey;

              return (
                <tr key={block.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td style={{ padding: "0.5rem", verticalAlign: "top" }}>
                    <strong>{block.title}</strong>
                    <div style={{ fontSize: "0.85em", color: "#555" }}>
                      {new Date(block.starts_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      –{" "}
                      {new Date(block.ends_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    {overlaps.length > 0 && !isOverridden && (
                      <div
                        style={{
                          fontSize: "0.85em",
                          color: "#9a6700",
                          marginTop: "0.25rem",
                          display: "flex",
                          gap: "0.5rem",
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <span>⚠ Overlap: {overlaps.join(", ")}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOverriddenRows((prev) => ({ ...prev, [block.id]: overlapKey }))
                          }
                        >
                          Override
                        </button>
                      </div>
                    )}
                    {isOverridden && (
                      <div
                        style={{
                          fontSize: "0.85em",
                          color: "#666",
                          marginTop: "0.25rem",
                          display: "flex",
                          gap: "0.5rem",
                          alignItems: "center",
                        }}
                      >
                        <span>Overlap overridden</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOverriddenRows((prev) => {
                              const next = { ...prev };
                              delete next[block.id];
                              return next;
                            })
                          }
                        >
                          Undo
                        </button>
                      </div>
                    )}
                  </td>
                  {classes.map((cls) => {
                    const selectedStationId = assignmentMap.get(`${block.id}:${cls.id}`);
                    const isOverlap =
                      !isOverridden &&
                      selectedStationId !== undefined &&
                      (stationCounts.get(selectedStationId) ?? 0) > 1;

                    return (
                      <td
                        key={cls.id}
                        style={{
                          padding: "0.5rem",
                          backgroundColor: isOverlap ? "#fff3cd" : undefined,
                        }}
                      >
                        <select
                          aria-label={`${block.title} - ${cls.name}`}
                          value={selectedStationId ?? ""}
                          onChange={(e) => handleChange(block.id, cls.id, e.target.value)}
                        >
                          <option value="">—</option>
                          {stations.map((station) => (
                            <option key={station.id} value={station.id}>
                              {station.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
