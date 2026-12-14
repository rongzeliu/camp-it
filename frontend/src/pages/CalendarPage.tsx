import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  createTimeBlock,
  deleteTimeBlock,
  getCalendar,
  getCamp,
  listBlockAssignments,
  listClasses,
  listMemberships,
  listOverrides,
  listStations,
  listTimeBlocks,
  setResponsibleLeader,
  shiftTimeBlocks,
  updateCalendar,
  updateTimeBlock,
} from "../api/client";
import { BlockResources } from "../components/BlockResources";
import { CampNav } from "../components/CampNav";
import { InteractiveScheduleGrid } from "../components/InteractiveScheduleGrid";
import { SubpageSkeleton } from "../components/PageSkeleton";
import { LeaderOverridesPanel } from "../components/LeaderOverridesPanel";
import { RoleScheduleView } from "../components/RoleScheduleView";
import { RotationMatrix } from "../components/RotationMatrix";
import { TodayScheduleView } from "../components/TodayScheduleView";
import { getCampSession } from "../session";
import { showToast } from "../toast";
import type {
  BlockAssignment,
  Calendar,
  Camp,
  CampClass,
  CampMembership,
  LeaderOverride,
  Station,
  TimeBlock,
} from "../types";

type ScheduleView = "today" | "grid" | "blocks" | "matrix" | "class" | "station" | "overrides";

function parseInitialView(raw: string | null): ScheduleView {
  if (
    raw === "today" ||
    raw === "blocks" ||
    raw === "matrix" ||
    raw === "class" ||
    raw === "station" ||
    raw === "overrides"
  ) {
    return raw;
  }
  return "grid";
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CalendarPage() {
  const { campId, calendarId } = useParams();
  const [searchParams] = useSearchParams();
  const cId = Number(campId);
  const calId = Number(calendarId);
  const isInvalidParams = !campId || !calendarId || Number.isNaN(cId) || Number.isNaN(calId);
  const session = getCampSession();
  const canEditStructure = !(session && session.camp_id === cId && session.role !== "coord");
  const canAssignResponsible = !(session && session.camp_id === cId && session.role === "leader");

  const [camp, setCamp] = useState<Camp | null>(null);
  const [calendar, setCalendar] = useState<Calendar | null>(null);
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [classes, setClasses] = useState<CampClass[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [memberships, setMemberships] = useState<CampMembership[]>([]);
  const [assignments, setAssignments] = useState<BlockAssignment[]>([]);
  const [overrides, setOverrides] = useState<LeaderOverride[]>([]);
  const [view, setView] = useState<ScheduleView>(() => parseInitialView(searchParams.get("view")));
  const initialTargetId = searchParams.get("targetId");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [openBlockId, setOpenBlockId] = useState<number | null>(null);

  const [editingBlockId, setEditingBlockId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStartsAt, setEditStartsAt] = useState("");
  const [editEndsAt, setEditEndsAt] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const [shiftFromId, setShiftFromId] = useState("");
  const [shiftMinutes, setShiftMinutes] = useState("10");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inFlightUpdatesRef = useRef(0);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    if (isInvalidParams) return;

    let cancelled = false;
    Promise.all([
      getCamp(cId),
      getCalendar(cId, calId),
      listTimeBlocks(cId, calId),
      listClasses(cId),
      listStations(cId),
      listMemberships(cId),
      listBlockAssignments(cId, calId),
      listOverrides(cId, calId),
    ])
      .then(
        ([
          campData,
          calendarData,
          blocksData,
          classesData,
          stationsData,
          memberData,
          assignmentsData,
          overridesData,
        ]) => {
          if (cancelled) return;
          setCamp(campData);
          setCalendar(calendarData);
          setBlocks(blocksData);
          setClasses(classesData);
          setStations(stationsData);
          setMemberships(memberData);
          setAssignments(assignmentsData);
          setOverrides(overridesData);
          setError(null);
        },
      )
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load calendar");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Live polling every 5s so schedule shifts, rotations & overrides sync to phones automatically
    const poll = window.setInterval(() => {
      if (inFlightUpdatesRef.current > 0) return;
      Promise.all([
        listTimeBlocks(cId, calId),
        listBlockAssignments(cId, calId),
        listOverrides(cId, calId),
      ])
        .then(([blocksData, assignmentsData, overridesData]) => {
          if (cancelled || inFlightUpdatesRef.current > 0) return;
          setBlocks(blocksData);
          setAssignments(assignmentsData);
          setOverrides(overridesData);
        })
        .catch(() => {
          // Keep existing UI state on transient poll failure
        });
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [cId, calId, isInvalidParams]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);
    startDate.setSeconds(0, 0);
    endDate.setSeconds(0, 0);
    if (endDate <= startDate) {
      setFormError("End time must be after start time.");
      return;
    }

    try {
      const created = await createTimeBlock(cId, calId, {
        title,
        starts_at: startDate.toISOString(),
        ends_at: endDate.toISOString(),
        description: description.trim() ? description.trim() : null,
      });
      setBlocks((prev) => [...prev, created]);
      setTitle("");
      setStartsAt("");
      setEndsAt("");
      setDescription("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create time block");
    }
  }

  function startEditing(block: TimeBlock) {
    setFormError(null);
    setEditingBlockId(block.id);
    setEditTitle(block.title);
    setEditStartsAt(toDatetimeLocalValue(block.starts_at));
    setEditEndsAt(toDatetimeLocalValue(block.ends_at));
    setEditDescription(block.description ?? "");
  }

  async function handleSaveEdit(e: SubmitEvent<HTMLFormElement>, blockId: number) {
    e.preventDefault();
    setFormError(null);

    const startDate = new Date(editStartsAt);
    const endDate = new Date(editEndsAt);
    startDate.setSeconds(0, 0);
    endDate.setSeconds(0, 0);
    if (endDate <= startDate) {
      setFormError("End time must be after start time.");
      return;
    }

    try {
      const updated = await updateTimeBlock(cId, calId, blockId, {
        title: editTitle,
        starts_at: startDate.toISOString(),
        ends_at: endDate.toISOString(),
        description: editDescription.trim() ? editDescription.trim() : null,
      });
      setBlocks((prev) => prev.map((b) => (b.id === blockId ? updated : b)));
      setEditingBlockId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to update time block");
    }
  }

  async function handleShift(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const delta = Number(shiftMinutes);
    if (!Number.isInteger(delta) || delta === 0) {
      setFormError("Shift minutes must be a non-zero whole number.");
      return;
    }
    const targetBlock = blocks.find((b) => String(b.id) === shiftFromId);
    if (!targetBlock) {
      setFormError("Select a starting block to shift from.");
      return;
    }

    const dayEnd = new Date(targetBlock.starts_at);
    dayEnd.setHours(23, 59, 59, 999);

    try {
      const updated = await shiftTimeBlocks(
        cId,
        calId,
        targetBlock.starts_at,
        delta,
        dayEnd.toISOString(),
      );
      setBlocks(updated);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to shift blocks");
    }
  }

  async function handleDelete(blockId: number) {
    setFormError(null);
    try {
      await deleteTimeBlock(cId, calId, blockId);
      setBlocks((prev) => prev.filter((b) => b.id !== blockId));
      setAssignments((prev) => prev.filter((a) => a.time_block_id !== blockId));
      setOverrides((prev) => prev.filter((o) => o.time_block_id !== blockId));
      if (openBlockId === blockId) setOpenBlockId(null);
      if (editingBlockId === blockId) setEditingBlockId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to delete time block");
    }
  }

  async function handleResponsibleChange(blockId: number, rawLeaderId: string) {
    setFormError(null);
    try {
      const updated = await setResponsibleLeader(
        cId,
        calId,
        blockId,
        rawLeaderId ? Number(rawLeaderId) : null,
      );
      setBlocks((prev) => prev.map((b) => (b.id === blockId ? updated : b)));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to update responsible leader");
    }
  }

  function handleUpsertOverride(saved: LeaderOverride) {
    setOverrides((prev) => {
      const filtered = prev.filter(
        (o) => !(o.time_block_id === saved.time_block_id && o.leader_id === saved.leader_id),
      );
      return [...filtered, saved];
    });
  }

  function handleDeleteOverride(blockId: number, leaderId: number) {
    setOverrides((prev) =>
      prev.filter((o) => !(o.time_block_id === blockId && o.leader_id === leaderId)),
    );
  }

  function handleUpsertAssignment(saved: BlockAssignment) {
    setAssignments((prev) => {
      const filtered = prev.filter(
        (a) => !(a.time_block_id === saved.time_block_id && a.class_id === saved.class_id),
      );
      return [...filtered, saved];
    });
  }

  function handleDeleteAssignment(blockId: number, classId: number) {
    setAssignments((prev) =>
      prev.filter((a) => !(a.time_block_id === blockId && a.class_id === classId)),
    );
  }

  async function handleUpdateCalendarHours(dayStartTime: string, dayEndTime: string) {
    const updated = await updateCalendar(cId, calId, {
      day_start_time: dayStartTime,
      day_end_time: dayEndTime,
    });
    setCalendar(updated);
    showToast("Calendar hours updated");
  }

  async function handleUpdateSpecialDays(specialDays: Record<string, string>) {
    const updated = await updateCalendar(cId, calId, {
      special_days: specialDays,
    });
    setCalendar(updated);
    showToast("Special event days updated");
  }

  async function handleGridCreateBlock(data: {
    title: string;
    starts_at: string;
    ends_at: string;
    description: string | null;
  }) {
    const created = await createTimeBlock(cId, calId, data);
    setBlocks((prev) => [...prev, created]);
    showToast("Time block added");
    return created;
  }

  async function handleGridUpdateBlock(
    blockId: number,
    data: {
      title?: string;
      starts_at?: string;
      ends_at?: string;
      description?: string | null;
    },
  ) {
    const previous = blocks.find((b) => b.id === blockId) ?? null;
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId
          ? {
              ...b,
              ...(data.title !== undefined ? { title: data.title } : {}),
              ...(data.starts_at !== undefined ? { starts_at: data.starts_at } : {}),
              ...(data.ends_at !== undefined ? { ends_at: data.ends_at } : {}),
              ...(data.description !== undefined ? { description: data.description } : {}),
            }
          : b,
      ),
    );
    inFlightUpdatesRef.current += 1;
    try {
      const updated = await updateTimeBlock(cId, calId, blockId, data);
      setBlocks((prev) => prev.map((b) => (b.id === blockId ? updated : b)));
      showToast("Time block updated");
      return updated;
    } catch (err) {
      if (previous) {
        setBlocks((prev) => prev.map((b) => (b.id === blockId ? previous : b)));
      }
      throw err;
    } finally {
      inFlightUpdatesRef.current = Math.max(0, inFlightUpdatesRef.current - 1);
    }
  }

  async function handleGridDeleteBlock(blockId: number) {
    await deleteTimeBlock(cId, calId, blockId);
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    showToast("Time block deleted");
  }

  async function handleCopyDay(sourceDayKey: string, targetDayKeys: string[]): Promise<number> {
    const pad2 = (n: number) => String(n).padStart(2, "0");
    const dayBlocks = blocks.filter((b) => {
      const d = new Date(b.starts_at);
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` === sourceDayKey;
    });
    const createdAll: TimeBlock[] = [];
    for (const targetKey of targetDayKeys) {
      const [y, m, d] = targetKey.split("-").map(Number);
      for (const src of dayBlocks) {
        const s = new Date(src.starts_at);
        const e = new Date(src.ends_at);
        const created = await createTimeBlock(cId, calId, {
          title: src.title,
          starts_at: new Date(y, m - 1, d, s.getHours(), s.getMinutes(), 0).toISOString(),
          ends_at: new Date(y, m - 1, d, e.getHours(), e.getMinutes(), 0).toISOString(),
          description: src.description,
        });
        createdAll.push(created);
      }
    }
    if (createdAll.length > 0) {
      setBlocks((prev) => [...prev, ...createdAll]);
      showToast(
        `Copied ${dayBlocks.length} ${dayBlocks.length === 1 ? "block" : "blocks"} to ${targetDayKeys.length} ${targetDayKeys.length === 1 ? "day" : "days"}`,
      );
    }
    return createdAll.length;
  }

  if (isInvalidParams) return <main><p>Invalid camp or calendar ID.</p></main>;
  if (loading) return <SubpageSkeleton />;
  if (error) return <main><p style={{ color: "var(--danger)" }}>Error: {error}</p></main>;
  if (!calendar) return <main><p>Calendar not found.</p></main>;

  const sortedBlocks = [...blocks].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );

  const currentBlock = sortedBlocks.find((b) => {
    const start = new Date(b.starts_at).getTime();
    const end = new Date(b.ends_at).getTime();
    return start <= nowMs && nowMs < end;
  });
  const nextBlock = sortedBlocks.find((b) => new Date(b.starts_at).getTime() > nowMs);

  const stationNameById = new Map(stations.map((s) => [s.id, s.name]));
  const classNameById = new Map(classes.map((c) => [c.id, c.name]));

  function getPersonalContext(block: TimeBlock | undefined): string | null {
    if (!block || !session || session.camp_id !== cId) return null;
    const override = overrides.find(
      (o) => o.time_block_id === block.id && o.leader_id === session.leader_id,
    );
    if (override) {
      const target =
        override.station_name ??
        (override.station_id ? stationNameById.get(override.station_id) : null);
      if (target) return `Override: ${target}`;
      if (override.note) return `Override: ${override.note}`;
    }
    if (session.class_id !== null) {
      const match = assignments.find(
        (a) => a.time_block_id === block.id && a.class_id === session.class_id,
      );
      if (match) {
        return `Station: ${stationNameById.get(match.station_id) ?? `#${match.station_id}`}`;
      }
    }
    if (session.station_id !== null) {
      const arriving = assignments
        .filter((a) => a.time_block_id === block.id && a.station_id === session.station_id)
        .map((a) => classNameById.get(a.class_id) ?? `Class #${a.class_id}`);
      if (arriving.length > 0) {
        return `Hosting: ${arriving.join(", ")}`;
      }
    }
    return null;
  }

  const currentPersonal = getPersonalContext(currentBlock);
  const nextPersonal = getPersonalContext(nextBlock);
  const currentMinsLeft = currentBlock
    ? Math.max(1, Math.ceil((new Date(currentBlock.ends_at).getTime() - nowMs) / 60000))
    : null;

  return (
    <main>
      <CampNav campId={cId} calendarId={calId} />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        <div>
          <h1 style={{ margin: 0, overflowWrap: "anywhere" }}>{calendar.name}</h1>
        </div>
        <button type="button" className="no-print btn-compact" onClick={() => window.print()}>
          Print Schedule
        </button>
      </div>

      {(currentBlock || nextBlock) && (
        <section
          aria-label="Live schedule status"
          className="currently-banner"
        >
          {currentBlock && (
            <div className="currently-row">
              <span className="meta-tag accent">Currently</span>
              <div className="currently-main">
                <strong>{currentBlock.title}</strong>
                {currentPersonal && (
                  <span className="currently-detail"> · {currentPersonal}</span>
                )}
                <span className="muted currently-time">
                  {" "}
                  · {currentMinsLeft} min left (until{" "}
                  {new Date(currentBlock.ends_at).toLocaleTimeString([], {
                    timeStyle: "short",
                  })}
                  )
                </span>
              </div>
            </div>
          )}
          {nextBlock && (
            <div className="currently-row">
              <span className="meta-tag">Up Next</span>
              <div className="currently-main">
                <strong>{nextBlock.title}</strong>
                {nextPersonal && (
                  <span className="currently-detail"> · {nextPersonal}</span>
                )}
                <span className="muted currently-time">
                  {" "}
                  ·{" "}
                  {new Date(nextBlock.starts_at).toLocaleString([], {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      <div
        className="no-print"
        style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", flexWrap: "wrap" }}
      >
        {(
          [
            ["today", "Today"],
            ["grid", "Time Blocks"],
            ["blocks", "List View"],
            ["matrix", "Rotation Matrix"],
            ["class", "By Class"],
            ["station", "By Station"],
            ["overrides", `Overrides${overrides.length > 0 ? ` (${overrides.length})` : ""}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="btn-compact"
            onClick={() => setView(key)}
            style={{
              borderColor: view === key ? "var(--accent)" : undefined,
              background: view === key ? "var(--accent-subtle)" : undefined,
              color: view === key ? "var(--accent)" : undefined,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "blocks" && (
        <>
          {canEditStructure && (
            <section style={{ marginTop: "1.5rem" }}>
              <h2>Add Time Block</h2>
              <form
                onSubmit={handleSubmit}
                style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}
              >
                <input
                  placeholder="Block title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <label style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <span>Start</span>
                  <input
                    type="datetime-local"
                    aria-label="Start time"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    required
                  />
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <span>End</span>
                  <input
                    type="datetime-local"
                    aria-label="End time"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    required
                  />
                </label>
                <input
                  placeholder="Description (optional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <button type="submit">Add Block</button>
              </form>
              {formError && <p style={{ color: "red" }}>{formError}</p>}
            </section>
          )}

          {canEditStructure && sortedBlocks.length > 0 && (
            <section style={{ marginTop: "1.5rem" }}>
              <h2>Shift Following Blocks (Same Day)</h2>
              <form
                onSubmit={handleShift}
                style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}
              >
                <select
                  aria-label="Shift starting from block"
                  value={shiftFromId}
                  onChange={(e) => setShiftFromId(e.target.value)}
                  required
                >
                  <option value="">Start from block...</option>
                  {sortedBlocks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} (
                      {new Date(b.starts_at).toLocaleString([], {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                      )
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Shift minutes"
                  value={shiftMinutes}
                  onChange={(e) => setShiftMinutes(e.target.value)}
                  style={{ width: "5.5rem" }}
                  required
                />
                <span>min</span>
                <button type="submit">Shift</button>
              </form>
            </section>
          )}

          <section style={{ marginTop: "2rem" }}>
            <h2>Time Blocks</h2>
            {sortedBlocks.length === 0 ? (
              <p>No time blocks yet.</p>
            ) : (
              <ul>
                {sortedBlocks.map((block) => (
                  <li key={block.id} style={{ marginBottom: "1rem" }}>
                    {editingBlockId === block.id ? (
                      <form
                        onSubmit={(e) => handleSaveEdit(e, block.id)}
                        style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}
                      >
                        <input
                          aria-label="Edit title"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          required
                        />
                        <input
                          type="datetime-local"
                          aria-label="Edit start time"
                          value={editStartsAt}
                          onChange={(e) => setEditStartsAt(e.target.value)}
                          required
                        />
                        <input
                          type="datetime-local"
                          aria-label="Edit end time"
                          value={editEndsAt}
                          onChange={(e) => setEditEndsAt(e.target.value)}
                          required
                        />
                        <input
                          aria-label="Edit description"
                          placeholder="Description (optional)"
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                        />
                        <button type="submit">Save</button>
                        <button type="button" onClick={() => setEditingBlockId(null)}>
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <div
                          style={{
                            display: "flex",
                            gap: "0.5rem",
                            alignItems: "center",
                            flexWrap: "wrap",
                          }}
                        >
                          <strong>{block.title}</strong>
                          <span>
                            (
                            {new Date(block.starts_at).toLocaleString([], {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}{" "}
                            –{" "}
                            {new Date(block.ends_at).toLocaleString([], {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                            )
                          </span>
                          {canEditStructure && (
                            <button type="button" onClick={() => startEditing(block)}>
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setOpenBlockId(openBlockId === block.id ? null : block.id)
                            }
                          >
                            {openBlockId === block.id ? "Hide Resources" : "Resources"}
                          </button>
                          {canEditStructure && (
                            <button type="button" onClick={() => handleDelete(block.id)}>
                              Delete
                            </button>
                          )}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            gap: "0.5rem",
                            alignItems: "center",
                            flexWrap: "wrap",
                            marginTop: "0.35rem",
                            fontSize: "0.9rem",
                          }}
                        >
                          <span>Responsible:</span>
                          {canAssignResponsible && memberships.length > 0 ? (
                            <>
                              <select
                                aria-label={`Responsible leader for ${block.title}`}
                                value={block.responsible_leader_id ?? ""}
                                onChange={(e) =>
                                  handleResponsibleChange(block.id, e.target.value)
                                }
                              >
                                <option value="">Unassigned</option>
                                {memberships.map((m) => (
                                  <option key={m.leader_id} value={m.leader_id}>
                                    {m.leader_name} ({m.role})
                                  </option>
                                ))}
                              </select>
                              {session &&
                                memberships.some((m) => m.leader_id === session.leader_id) &&
                                block.responsible_leader_id !== session.leader_id && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleResponsibleChange(block.id, String(session.leader_id))
                                    }
                                  >
                                    Claim
                                  </button>
                                )}
                            </>
                          ) : (
                            <span>
                              {memberships.find((m) => m.leader_id === block.responsible_leader_id)
                                ?.leader_name ?? "Unassigned"}
                            </span>
                          )}
                        </div>
                        {block.description && (
                          <p style={{ margin: "0.25rem 0" }}>{block.description}</p>
                        )}
                      </>
                    )}
                    {openBlockId === block.id && (
                      <BlockResources campId={cId} calendarId={calId} blockId={block.id} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {view === "today" && (
        <TodayScheduleView
          campStartDate={camp?.start_date ?? ""}
          campEndDate={camp?.end_date ?? ""}
          includeWeekends={camp?.include_weekends ?? true}
          specialDays={calendar.special_days ?? {}}
          nowMs={nowMs}
          blocks={sortedBlocks}
          classes={classes}
          stations={stations}
          memberships={memberships}
          assignments={assignments}
          overrides={overrides}
        />
      )}

      {view === "grid" && (
        <InteractiveScheduleGrid
          campId={cId}
          calendarId={calId}
          campStartDate={camp?.start_date ?? ""}
          campEndDate={camp?.end_date ?? ""}
          includeWeekends={camp?.include_weekends ?? true}
          dayStartTime={calendar.day_start_time}
          dayEndTime={calendar.day_end_time}
          specialDays={calendar.special_days ?? {}}
          nowMs={nowMs}
          blocks={sortedBlocks}
          classes={classes}
          stations={stations}
          memberships={memberships}
          assignments={assignments}
          canEdit={canEditStructure}
          canAssignResponsible={canAssignResponsible}
          actorLeaderId={session?.leader_id ?? null}
          onUpdateHours={handleUpdateCalendarHours}
          onUpdateSpecialDays={handleUpdateSpecialDays}
          onCreateBlock={handleGridCreateBlock}
          onUpdateBlock={handleGridUpdateBlock}
          onDeleteBlock={handleGridDeleteBlock}
          onSetResponsible={(blockId, leaderId) =>
            handleResponsibleChange(blockId, leaderId ? String(leaderId) : "")
          }
          onCopyDay={handleCopyDay}
        />
      )}

      {view === "matrix" && (
        <RotationMatrix
          campId={cId}
          calendarId={calId}
          blocks={sortedBlocks}
          classes={classes}
          stations={stations}
          assignments={assignments}
          specialDays={calendar.special_days ?? {}}
          onUpsert={handleUpsertAssignment}
          onDelete={handleDeleteAssignment}
        />
      )}

      {(view === "class" || view === "station") && (
        <RoleScheduleView
          mode={view}
          initialTargetId={initialTargetId}
          nowMs={nowMs}
          blocks={sortedBlocks}
          classes={classes}
          stations={stations}
          assignments={assignments}
        />
      )}

      {view === "overrides" && (
        <LeaderOverridesPanel
          campId={cId}
          calendarId={calId}
          blocks={sortedBlocks}
          memberships={memberships}
          stations={stations}
          overrides={overrides}
          canEdit={canEditStructure}
          onUpsert={handleUpsertOverride}
          onDelete={handleDeleteOverride}
        />
      )}
    </main>
  );
}
