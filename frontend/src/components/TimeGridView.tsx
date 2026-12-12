import { useState } from "react";
import type { BlockAssignment, CampClass, Station, TimeBlock } from "../types";
import { BlockResources } from "./BlockResources";

interface Props {
  campId: number;
  calendarId: number;
  blocks: TimeBlock[];
  classes: CampClass[];
  stations: Station[];
  assignments: BlockAssignment[];
}

const PX_PER_HOUR = 96;

function getLocalDayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatHourLabel(hour: number): string {
  const h = hour % 24;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

export function TimeGridView({
  campId,
  calendarId,
  blocks,
  classes,
  stations,
  assignments,
}: Props) {
  const [selectedBlockId, setSelectedBlockId] = useState<number | null>(null);

  if (blocks.length === 0) {
    return <p>No time blocks yet. Add blocks on the Time Blocks tab to see the time grid.</p>;
  }

  const byDay = new Map<string, TimeBlock[]>();
  let minHour = 23;
  let maxHour = 1;

  for (const block of blocks) {
    const start = new Date(block.starts_at);
    const end = new Date(block.ends_at);
    const key = getLocalDayKey(block.starts_at);
    const list = byDay.get(key) ?? [];
    list.push(block);
    byDay.set(key, list);

    minHour = Math.min(minHour, start.getHours());
    const endHour = end.getMinutes() > 0 ? end.getHours() + 1 : end.getHours();
    maxHour = Math.max(maxHour, endHour);
  }

  if (maxHour <= minHour) maxHour = minHour + 1;
  const totalHours = maxHour - minHour;
  const gridHeight = totalHours * PX_PER_HOUR;
  const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));

  const classById = new Map(classes.map((c) => [c.id, c.name]));
  const stationById = new Map(stations.map((s) => [s.id, s.name]));
  const assignmentCounts = new Map<number, number>();
  for (const a of assignments) {
    assignmentCounts.set(a.time_block_id, (assignmentCounts.get(a.time_block_id) ?? 0) + 1);
  }

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) ?? null;
  const selectedAssignments = selectedBlock
    ? assignments.filter((a) => a.time_block_id === selectedBlock.id)
    : [];

  return (
    <section style={{ textAlign: "left" }}>
      <h2>Time Grid</h2>
      <p className="muted" style={{ fontSize: "0.9rem", marginBottom: "0.75rem" }}>
        Click any block to inspect its details, rotations, and resources.
      </p>
      <div style={{ overflowX: "auto", paddingBottom: "1rem" }}>
        <div
          style={{
            display: "flex",
            minWidth: days.length > 1 ? `${days.length * 13 + 4.5}rem` : "100%",
          }}
        >
          <div style={{ width: "3.75rem", flexShrink: 0, paddingTop: "2.25rem" }}>
            <div style={{ position: "relative", height: `${gridHeight}px` }}>
              {Array.from({ length: totalHours + 1 }, (_, i) => (
                <div
                  key={minHour + i}
                  className="muted"
                  style={{
                    position: "absolute",
                    top: `${i * PX_PER_HOUR - 8}px`,
                    fontSize: "0.74rem",
                    whiteSpace: "nowrap",
                  }}
                >
                  {formatHourLabel(minHour + i)}
                </div>
              ))}
            </div>
          </div>

          {days.map(([dayKey, dayBlocks]) => {
            const label = new Date(`${dayKey}T00:00:00`).toLocaleDateString([], {
              weekday: "short",
              month: "short",
              day: "numeric",
            });

            return (
              <div
                key={dayKey}
                style={{
                  flex: 1,
                  minWidth: days.length > 1 ? "12rem" : 0,
                  borderLeft: "1px solid var(--border)",
                }}
              >
                <div
                  style={{
                    height: "2.25rem",
                    padding: "0.4rem 0.5rem",
                    fontWeight: 700,
                    fontFamily: "var(--display)",
                    color: "var(--text-h)",
                    borderBottom: "2px solid var(--border-strong)",
                    boxSizing: "border-box",
                  }}
                >
                  {label}
                </div>
                <div style={{ position: "relative", height: `${gridHeight}px` }}>
                  {Array.from({ length: totalHours }, (_, i) => (
                    <div
                      key={i}
                      style={{
                        position: "absolute",
                        top: `${i * PX_PER_HOUR}px`,
                        left: 0,
                        right: 0,
                        height: `${PX_PER_HOUR}px`,
                        borderBottom: "1px dashed var(--border)",
                        boxSizing: "border-box",
                      }}
                    />
                  ))}

                  {dayBlocks.map((block) => {
                    const start = new Date(block.starts_at);
                    const end = new Date(block.ends_at);
                    const startMin = (start.getHours() - minHour) * 60 + start.getMinutes();
                    const durationMin = Math.max(
                      15,
                      Math.round((end.getTime() - start.getTime()) / 60000),
                    );
                    const topPx = (startMin / 60) * PX_PER_HOUR;
                    const heightPx = Math.max(20, (durationMin / 60) * PX_PER_HOUR - 2);
                    const isCompact = heightPx < 40;
                    const count = assignmentCounts.get(block.id) ?? 0;
                    const isSelected = block.id === selectedBlockId;

                    return (
                      <button
                        key={block.id}
                        type="button"
                        onClick={() => setSelectedBlockId(isSelected ? null : block.id)}
                        title={`${block.title} (${start.toLocaleTimeString([], { timeStyle: "short" })} – ${end.toLocaleTimeString([], { timeStyle: "short" })})`}
                        style={{
                          position: "absolute",
                          top: `${topPx}px`,
                          left: "4px",
                          right: "4px",
                          height: `${heightPx}px`,
                          minHeight: 0,
                          backgroundColor: "var(--accent-soft)",
                          border: isSelected ? "2px solid var(--accent)" : "1px solid var(--accent)",
                          borderRadius: "8px",
                          padding: isCompact ? "0.1rem 0.4rem" : "0.25rem 0.5rem",
                          boxSizing: "border-box",
                          overflow: "hidden",
                          color: "var(--text-h)",
                          fontSize: "0.82rem",
                          textAlign: "left",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: isCompact ? "row" : "column",
                          alignItems: isCompact ? "center" : "stretch",
                          gap: isCompact ? "0.4rem" : "0.1rem",
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            lineHeight: 1.2,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            minWidth: 0,
                            flex: isCompact ? "1 1 auto" : "0 0 auto",
                          }}
                        >
                          {block.title}
                        </div>
                        <div
                          style={{
                            fontSize: "0.72rem",
                            color: "var(--text-muted)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            flexShrink: isCompact ? 0 : 1,
                          }}
                        >
                          {start.toLocaleTimeString([], { timeStyle: "short" })} –{" "}
                          {end.toLocaleTimeString([], { timeStyle: "short" })}
                          {!isCompact && count > 0 ? ` · ${count} assigned` : ""}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedBlock && (
        <div
          style={{
            marginTop: "1.5rem",
            padding: "1rem",
            border: "1px solid #ccc",
            borderRadius: "8px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>{selectedBlock.title}</h3>
            <button type="button" onClick={() => setSelectedBlockId(null)}>
              Close
            </button>
          </div>
          <p style={{ margin: "0.25rem 0", color: "#555" }}>
            {new Date(selectedBlock.starts_at).toLocaleString([], {
              dateStyle: "short",
              timeStyle: "short",
            })}{" "}
            –{" "}
            {new Date(selectedBlock.ends_at).toLocaleTimeString([], {
              timeStyle: "short",
            })}
          </p>
          {selectedBlock.description && <p style={{ margin: "0.5rem 0" }}>{selectedBlock.description}</p>}
          {selectedAssignments.length > 0 && (
            <div style={{ margin: "0.75rem 0" }}>
              <strong>Rotations:</strong>
              <ul style={{ margin: "0.25rem 0" }}>
                {selectedAssignments.map((a) => (
                  <li key={`${a.time_block_id}:${a.class_id}`}>
                    {classById.get(a.class_id) ?? `Class #${a.class_id}`} →{" "}
                    {stationById.get(a.station_id) ?? `Station #${a.station_id}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div style={{ marginTop: "0.75rem" }}>
            <strong>Resources:</strong>
            <BlockResources campId={campId} calendarId={calendarId} blockId={selectedBlock.id} />
          </div>
        </div>
      )}
    </section>
  );
}
