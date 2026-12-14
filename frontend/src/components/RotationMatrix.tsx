import { useState } from "react";
import { deleteBlockAssignment, upsertBlockAssignment } from "../api/client";
import { showToast } from "../toast";
import type { BlockAssignment, CampClass, Station, TimeBlock } from "../types";

interface Props {
  campId: number;
  calendarId: number;
  blocks: TimeBlock[];
  classes: CampClass[];
  stations: Station[];
  assignments: BlockAssignment[];
  specialDays?: Record<string, string>;
  onUpsert: (assignment: BlockAssignment) => void;
  onDelete: (blockId: number, classId: number) => void;
}

function getLocalDayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDayTab(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function RotationMatrix({
  campId,
  calendarId,
  blocks,
  classes,
  stations,
  assignments,
  specialDays = {},
  onUpsert,
  onDelete,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [overriddenRows, setOverriddenRows] = useState<Record<number, string>>({});
  const [selectedDay, setSelectedDay] = useState<string>("all");
  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<number>>(new Set());
  const [autoRotating, setAutoRotating] = useState(false);

  if (blocks.length === 0) {
    return <p className="muted">Add at least one time block to build the station rotation matrix.</p>;
  }
  if (classes.length === 0 || stations.length === 0) {
    return (
      <p className="muted">
        Add at least one class and one station on the camp page before assigning rotations.
      </p>
    );
  }

  const sortedBlocks = [...blocks].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );
  const dayKeys = Array.from(new Set(sortedBlocks.map((b) => getLocalDayKey(b.starts_at)))).sort();
  const activeDay = selectedDay !== "all" && dayKeys.includes(selectedDay) ? selectedDay : "all";
  const visibleBlocks =
    activeDay === "all"
      ? sortedBlocks
      : sortedBlocks.filter((b) => getLocalDayKey(b.starts_at) === activeDay);

  const stationById = new Map(stations.map((s) => [s.id, s.name]));
  const assignmentMap = new Map(
    assignments.map((a) => [`${a.time_block_id}:${a.class_id}`, a.station_id]),
  );

  const selectedVisibleBlocks = visibleBlocks.filter((b) => selectedBlockIds.has(b.id));

  function toggleBlockSelection(blockId: number) {
    setSelectedBlockIds((prev) => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    const allSelected =
      visibleBlocks.length > 0 && visibleBlocks.every((b) => selectedBlockIds.has(b.id));
    setSelectedBlockIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const b of visibleBlocks) next.delete(b.id);
      } else {
        for (const b of visibleBlocks) next.add(b.id);
      }
      return next;
    });
  }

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

  async function handleAutoRotate() {
    const regularVisible = visibleBlocks.filter((b) => !specialDays[getLocalDayKey(b.starts_at)]);
    const targetBlocks =
      selectedVisibleBlocks.length > 0 ? selectedVisibleBlocks : regularVisible;
    if (targetBlocks.length === 0) {
      setError("Select blocks manually to auto-rotate a Special Event day.");
      return;
    }

    setError(null);
    setAutoRotating(true);
    try {
      for (let rowIdx = 0; rowIdx < targetBlocks.length; rowIdx += 1) {
        const block = targetBlocks[rowIdx];
        for (let colIdx = 0; colIdx < classes.length; colIdx += 1) {
          const cls = classes[colIdx];
          const station = stations[(rowIdx + colIdx) % stations.length];
          const saved = await upsertBlockAssignment(
            campId,
            calendarId,
            block.id,
            cls.id,
            station.id,
          );
          onUpsert(saved);
        }
      }
      showToast(
        `Rotated ${classes.length} ${classes.length === 1 ? "class" : "classes"} across ${targetBlocks.length} ${targetBlocks.length === 1 ? "block" : "blocks"}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to auto-rotate blocks");
    } finally {
      setAutoRotating(false);
    }
  }

  async function handleClearSelected() {
    if (selectedVisibleBlocks.length === 0) return;
    setError(null);
    setAutoRotating(true);
    try {
      let cleared = 0;
      for (const block of selectedVisibleBlocks) {
        for (const cls of classes) {
          if (assignmentMap.has(`${block.id}:${cls.id}`)) {
            await deleteBlockAssignment(campId, calendarId, block.id, cls.id);
            onDelete(block.id, cls.id);
            cleared += 1;
          }
        }
      }
      if (cleared > 0) {
        showToast(`Cleared ${cleared} station ${cleared === 1 ? "assignment" : "assignments"}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear assignments");
    } finally {
      setAutoRotating(false);
    }
  }

  const allVisibleSelected =
    visibleBlocks.length > 0 && visibleBlocks.every((b) => selectedBlockIds.has(b.id));

  return (
    <section style={{ marginTop: "1.5rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "12px",
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Station Rotation Matrix</h2>
          <p className="muted" style={{ fontSize: "0.875rem", margin: "4px 0 0" }}>
            Select station rotation blocks and click Auto-Rotate to cycle classes without overlaps.
          </p>
        </div>
        <div className="row-actions" style={{ flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn-compact btn-primary"
            disabled={autoRotating}
            onClick={handleAutoRotate}
          >
            {autoRotating
              ? "Rotating..."
              : selectedVisibleBlocks.length > 0
                ? `Auto-Rotate Selected (${selectedVisibleBlocks.length})`
                : `Auto-Rotate Visible (${visibleBlocks.length})`}
          </button>
          {selectedVisibleBlocks.length > 0 && (
            <button
              type="button"
              className="btn-compact btn-ghost"
              disabled={autoRotating}
              onClick={handleClearSelected}
            >
              Clear Selected
            </button>
          )}
        </div>
      </div>

      {dayKeys.length > 1 && (
        <div
          className="no-print"
          style={{
            display: "flex",
            gap: "6px",
            flexWrap: "wrap",
            marginBottom: "12px",
          }}
        >
          <button
            type="button"
            className={`btn-compact${activeDay === "all" ? " btn-primary" : ""}`}
            onClick={() => setSelectedDay("all")}
          >
            All Days
          </button>
          {dayKeys.map((dk, idx) => {
            const label = `Day ${idx + 1} · ${formatDayTab(dk)}${specialDays[dk] ? ` · ${specialDays[dk]}` : ""}`;
            return (
              <button
                key={dk}
                type="button"
                title={label}
                className={`btn-compact${activeDay === dk ? " btn-primary" : ""}`}
                style={{
                  maxWidth: "14rem",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                onClick={() => setSelectedDay(dk)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {error && <p style={{ color: "var(--danger)", marginBottom: "8px" }}>{error}</p>}

      <div className="matrix-scroll">
        <table className="matrix-table">
          <thead>
            <tr>
              <th
                className="matrix-sticky-check"
                style={{
                  textAlign: "left",
                  padding: "8px",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <input
                  type="checkbox"
                  aria-label="Select all visible blocks"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAllVisible}
                  style={{ width: "16px", height: "16px", minHeight: "auto", margin: 0 }}
                />
              </th>
              <th
                className="matrix-sticky-block"
                style={{ textAlign: "left", padding: "8px", borderBottom: "1px solid var(--border)" }}
              >
                Time Block
              </th>
              {classes.map((cls) => (
                <th
                  key={cls.id}
                  style={{
                    textAlign: "left",
                    padding: "0.5rem",
                    borderBottom: "2px solid var(--border-strong)",
                    minWidth: "10.5rem",
                    maxWidth: "13rem",
                    overflowWrap: "anywhere",
                  }}
                >
                  {cls.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleBlocks.map((block) => {
              const stationCounts = new Map<number, number>();
              for (const cls of classes) {
                const stId = assignmentMap.get(`${block.id}:${cls.id}`);
                if (stId !== undefined) {
                  stationCounts.set(stId, (stationCounts.get(stId) ?? 0) + 1);
                }
              }

              const overlappingStationIds = Array.from(stationCounts.entries())
                .filter(([, count]) => count > 1)
                .map(([stId]) => stId);
              const overlapSignature = overlappingStationIds.sort((a, b) => a - b).join(",");
              const isOverridden =
                overlapSignature !== "" && overriddenRows[block.id] === overlapSignature;
              const isRowSelected = selectedBlockIds.has(block.id);

              return (
                <tr
                  key={block.id}
                  style={{
                    borderBottom: "1px solid var(--border)",
                    backgroundColor: isRowSelected ? "var(--accent-subtle)" : undefined,
                  }}
                >
                  <td className="matrix-sticky-check" style={{ padding: "0.5rem", verticalAlign: "top" }}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${block.title} for rotation`}
                      checked={isRowSelected}
                      onChange={() => toggleBlockSelection(block.id)}
                      style={{ width: "16px", height: "16px", minHeight: "auto", margin: "4px 0 0" }}
                    />
                  </td>
                  <td
                    className="matrix-sticky-block"
                    style={{ padding: "0.5rem", verticalAlign: "top", minWidth: "13rem", maxWidth: "17rem", overflowWrap: "anywhere" }}
                  >
                    <strong>{block.title}</strong>
                    {specialDays[getLocalDayKey(block.starts_at)] && (
                      <div style={{ marginTop: "4px" }}>
                        <span className="meta-tag accent">
                          Special: {specialDays[getLocalDayKey(block.starts_at)]}
                        </span>
                      </div>
                    )}
                    <div className="muted" style={{ fontSize: "0.78rem", whiteSpace: "nowrap" }}>
                      {new Date(block.starts_at).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      –{" "}
                      {new Date(block.ends_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    {overlappingStationIds.length > 0 && !isOverridden && (
                      <div
                        style={{
                          marginTop: "0.35rem",
                          color: "var(--warning)",
                          fontSize: "0.82rem",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.45rem",
                          flexWrap: "wrap",
                        }}
                      >
                        <span>
                          Overlap:{" "}
                          {overlappingStationIds
                            .map((id) => stationById.get(id) ?? `#${id}`)
                            .join(", ")}
                        </span>
                        <button
                          type="button"
                          className="btn-compact"
                          onClick={() =>
                            setOverriddenRows((prev) => ({
                              ...prev,
                              [block.id]: overlapSignature,
                            }))
                          }
                        >
                          Override
                        </button>
                      </div>
                    )}
                    {isOverridden && (
                      <div
                        className="muted"
                        style={{
                          marginTop: "0.35rem",
                          fontSize: "0.8rem",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.45rem",
                        }}
                      >
                        <span>Overlap overridden</span>
                        <button
                          type="button"
                          className="btn-compact"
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
                    const selectedStationName =
                      selectedStationId !== undefined ? stationById.get(selectedStationId) : undefined;
                    const isOverlap =
                      !isOverridden &&
                      selectedStationId !== undefined &&
                      (stationCounts.get(selectedStationId) ?? 0) > 1;

                    return (
                      <td
                        key={cls.id}
                        style={{
                          padding: "0.5rem",
                          verticalAlign: "top",
                          backgroundColor: isOverlap ? "var(--warning-subtle)" : undefined,
                        }}
                      >
                        <select
                          aria-label={`${block.title} - ${cls.name}`}
                          title={selectedStationName ?? "Unassigned"}
                          value={selectedStationId ?? ""}
                          onChange={(e) => handleChange(block.id, cls.id, e.target.value)}
                          style={{
                            width: "100%",
                            maxWidth: "13rem",
                            minHeight: "2.25rem",
                            height: "2.25rem",
                            paddingRight: "2.6rem",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <option value="">—</option>
                          {stations.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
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
