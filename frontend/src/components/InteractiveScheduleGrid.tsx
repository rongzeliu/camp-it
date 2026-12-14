import { useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import {
  deleteBlockAssignment,
  deleteOverride,
  upsertBlockAssignment,
  upsertOverride,
} from "../api/client";
import type {
  BlockAssignment,
  CampClass,
  CampMembership,
  LeaderOverride,
  Station,
  TimeBlock,
} from "../types";
import { BlockResources } from "./BlockResources";

const LESSON_TEMPLATE = [
  "Theme:",
  "Key Teaching Points:",
  "- ",
  "- ",
  "Discussion Questions:",
  "1. ",
  "Supplies Needed:",
  "- ",
].join("\n");

const GAME_RULES_TEMPLATE = [
  "Objective:",
  "Setup & Boundaries:",
  "Rules:",
  "1. ",
  "2. ",
  "Scoring / Safety Notes:",
  "Supplies Needed:",
  "- ",
].join("\n");

interface Props {
  campId: number;
  calendarId: number;
  campStartDate: string;
  campEndDate: string;
  includeWeekends: boolean;
  dayStartTime: string;
  dayEndTime: string;
  specialDays?: Record<string, string>;
  nowMs?: number;
  blocks: TimeBlock[];
  classes: CampClass[];
  stations: Station[];
  memberships: CampMembership[];
  assignments: BlockAssignment[];
  overrides?: LeaderOverride[];
  initialPerspective?: "all" | "class" | "station";
  initialTargetId?: string | null;
  canEdit: boolean;
  canAssignResponsible: boolean;
  actorLeaderId: number | null;
  onUpdateHours?: (dayStartTime: string, dayEndTime: string) => Promise<void>;
  onUpdateSpecialDays?: (specialDays: Record<string, string>) => Promise<void>;
  onUpsertAssignment?: (assignment: BlockAssignment) => void;
  onDeleteAssignment?: (blockId: number, classId: number) => void;
  onUpsertOverride?: (override: LeaderOverride) => void;
  onDeleteOverride?: (blockId: number, leaderId: number) => void;
  onCreateBlock: (data: {
    title: string;
    starts_at: string;
    ends_at: string;
    description: string | null;
  }) => Promise<TimeBlock>;
  onUpdateBlock: (
    blockId: number,
    data: {
      title?: string;
      starts_at?: string;
      ends_at?: string;
      description?: string | null;
    },
  ) => Promise<TimeBlock>;
  onDeleteBlock: (blockId: number) => Promise<void>;
  onSetResponsible: (blockId: number, leaderId: number | null) => Promise<void>;
  onCopyDay: (sourceDayKey: string, targetDayKeys: string[]) => Promise<number>;
}

const START_HOUR = 6;
const END_HOUR = 22;
const TOTAL_HOURS = END_HOUR - START_HOUR;
const PX_PER_HOUR = 72;
const SNAP_MINUTES = 15;
const GRID_HEIGHT = TOTAL_HOURS * PX_PER_HOUR;

function hhmmToMinutes(hhmm: string, fallbackMin: number): number {
  const parts = hhmm.split(":").map(Number);
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return fallbackMin;
  }
  return Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, parts[0] * 60 + parts[1]));
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function getLocalDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function buildDayKeys(
  startIso: string,
  endIso: string,
  includeWeekends: boolean,
  blocks: TimeBlock[],
): string[] {
  const keys = new Set<string>();
  const sParts = startIso.split("-").map(Number);
  const eParts = endIso.split("-").map(Number);
  if (sParts.length === 3 && eParts.length === 3) {
    const cur = new Date(sParts[0], sParts[1] - 1, sParts[2]);
    const end = new Date(eParts[0], eParts[1] - 1, eParts[2]);
    let guard = 0;
    while (cur <= end && guard < 31) {
      const dow = cur.getDay();
      if (includeWeekends || (dow !== 0 && dow !== 6)) {
        keys.add(`${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}-${pad2(cur.getDate())}`);
      }
      cur.setDate(cur.getDate() + 1);
      guard += 1;
    }
  }
  for (const b of blocks) {
    keys.add(getLocalDayKey(b.starts_at));
  }
  if (keys.size === 0) {
    const today = new Date();
    keys.add(`${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`);
  }
  return Array.from(keys).sort();
}

function formatHourLabel(hour: number): string {
  const h = hour % 24;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

function formatMinutesLabel(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, totalMinutes));
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const suffix = h24 >= 12 && h24 < 24 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

function minutesToLocalIso(dayKey: string, totalMinutes: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const h = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  return new Date(y, m - 1, d, h, min, 0).toISOString();
}

function localTimeToIso(dayKey: string, hhmm: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const [h, min] = hhmm.split(":").map(Number);
  return new Date(y, m - 1, d, h, min, 0).toISOString();
}

function isoToMinutes(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

function snapMinutes(rawMinutes: number): number {
  const snapped = Math.round(rawMinutes / SNAP_MINUTES) * SNAP_MINUTES;
  return Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, snapped));
}

function formatDayHeader(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

type DragAction =
  | {
      kind: "create";
      dayKey: string;
      anchorMin: number;
      currentMin: number;
    }
  | {
      kind: "move";
      block: TimeBlock;
      originClientX: number;
      originClientY: number;
      offsetMin: number;
      durationMin: number;
      dayKey: string;
      startMin: number;
      moved: boolean;
    }
  | {
      kind: "resize";
      block: TimeBlock;
      dayKey: string;
      startMin: number;
      endMin: number;
    };

export function InteractiveScheduleGrid({
  campId,
  calendarId,
  campStartDate,
  campEndDate,
  includeWeekends,
  dayStartTime,
  dayEndTime,
  specialDays = {},
  nowMs,
  blocks,
  classes,
  stations,
  memberships,
  assignments,
  overrides = [],
  initialPerspective = "all",
  initialTargetId = null,
  canEdit,
  canAssignResponsible,
  actorLeaderId,
  onUpdateHours,
  onUpdateSpecialDays,
  onUpsertAssignment,
  onDeleteAssignment,
  onUpsertOverride,
  onDeleteOverride,
  onCreateBlock,
  onUpdateBlock,
  onDeleteBlock,
  onSetResponsible,
  onCopyDay,
}: Props) {
  const activeStartMin = useMemo(() => hhmmToMinutes(dayStartTime, 8 * 60 + 30), [dayStartTime]);
  const activeEndMin = useMemo(
    () => Math.max(activeStartMin + SNAP_MINUTES, hhmmToMinutes(dayEndTime, 16 * 60 + 30)),
    [dayEndTime, activeStartMin],
  );

  const [draftHours, setDraftHours] = useState<{ start: string; end: string } | null>(null);
  const [savingHours, setSavingHours] = useState(false);
  const [specialModalDay, setSpecialModalDay] = useState<string | null>(null);
  const [specialLabelInput, setSpecialLabelInput] = useState("");
  const [savingSpecial, setSavingSpecial] = useState(false);
  const [openDayMenu, setOpenDayMenu] = useState<string | null>(null);

  useEffect(() => {
    if (!openDayMenu) return;
    function handleOutside(e: MouseEvent) {
      if (!(e.target as HTMLElement).closest(".sched-day-menu-wrap")) {
        setOpenDayMenu(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenDayMenu(null);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openDayMenu]);
  const [pendingTimes, setPendingTimes] = useState<
    Record<number, { starts_at: string; ends_at: string }>
  >({});

  const hoursStart = draftHours?.start ?? dayStartTime;
  const hoursEnd = draftHours?.end ?? dayEndTime;

  const dayKeys = useMemo(
    () => buildDayKeys(campStartDate, campEndDate, includeWeekends, blocks),
    [campStartDate, campEndDate, includeWeekends, blocks],
  );

  const pageSize = 5;
  const weekPages = useMemo(() => {
    const pages: string[][] = [];
    for (let i = 0; i < dayKeys.length; i += pageSize) {
      pages.push(dayKeys.slice(i, i + pageSize));
    }
    return pages;
  }, [dayKeys]);

  const [selectedPage, setSelectedPage] = useState<number | "all">(0);
  const [perspective, setPerspective] = useState<"all" | "class" | "station">(initialPerspective);
  const [perspectiveClassId, setPerspectiveClassId] = useState<string>(
    initialPerspective === "class" && initialTargetId ? initialTargetId : "",
  );
  const [perspectiveStationId, setPerspectiveStationId] = useState<string>(
    initialPerspective === "station" && initialTargetId ? initialTargetId : "",
  );
  const [overrideLeaderId, setOverrideLeaderId] = useState("");
  const [overrideStationId, setOverrideStationId] = useState("");
  const [overrideNote, setOverrideNote] = useState("");
  const [inspectorBusy, setInspectorBusy] = useState(false);

  const activeClassId =
    perspectiveClassId && classes.some((c) => String(c.id) === perspectiveClassId)
      ? Number(perspectiveClassId)
      : classes[0]?.id ?? null;
  const activeStationId =
    perspectiveStationId && stations.some((s) => String(s.id) === perspectiveStationId)
      ? Number(perspectiveStationId)
      : stations[0]?.id ?? null;
  const visibleDayKeys = useMemo(() => {
    if (selectedPage === "all" || weekPages.length <= 1) return dayKeys;
    return weekPages[Math.min(selectedPage, weekPages.length - 1)] ?? dayKeys;
  }, [dayKeys, weekPages, selectedPage]);

  const columnRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragAction | null>(null);
  const dragRef = useRef<DragAction | null>(null);

  useEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const targetMin = Math.max(START_HOUR * 60, activeStartMin - 30);
    scroller.scrollTop = ((targetMin - START_HOUR * 60) / 60) * PX_PER_HOUR;
  }, [activeStartMin]);

  // Create modal state (opened after dragging on an empty slot)
  const [draftCreate, setDraftCreate] = useState<{
    dayKey: string;
    startMin: number;
    endMin: number;
  } | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const [draftSaving, setDraftSaving] = useState(false);

  // Selected block inspector / editor
  const [selectedBlockId, setSelectedBlockId] = useState<number | null>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editStartTime, setEditStartTime] = useState("09:00");
  const [editEndTime, setEditEndTime] = useState("10:00");
  const [editDayKey, setEditDayKey] = useState("");
  const [editDesc, setEditDesc] = useState("");

  // Copy day modal state
  const [copySourceDay, setCopySourceDay] = useState<string | null>(null);
  const [copyTargets, setCopyTargets] = useState<Set<string>>(new Set());
  const [copying, setCopying] = useState(false);

  const [gridError, setGridError] = useState<string | null>(null);

  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const stationById = useMemo(() => new Map(stations.map((s) => [s.id, s.name])), [stations]);
  const assignmentCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const a of assignments) {
      counts.set(a.time_block_id, (counts.get(a.time_block_id) ?? 0) + 1);
    }
    return counts;
  }, [assignments]);

  const effectiveBlocks = useMemo(
    () =>
      blocks.map((b) => {
        const override = pendingTimes[b.id];
        return override ? { ...b, starts_at: override.starts_at, ends_at: override.ends_at } : b;
      }),
    [blocks, pendingTimes],
  );

  const blocksByDay = useMemo(() => {
    const map = new Map<string, TimeBlock[]>();
    for (const key of dayKeys) map.set(key, []);
    for (const b of effectiveBlocks) {
      const k = getLocalDayKey(b.starts_at);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(b);
    }
    return map;
  }, [dayKeys, effectiveBlocks]);

  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);

  function clientYToMinutes(dayKey: string, clientY: number): number {
    const el = columnRefs.current.get(dayKey);
    if (!el) return START_HOUR * 60;
    const rect = el.getBoundingClientRect();
    const relY = clientY - rect.top;
    const rawMin = START_HOUR * 60 + (relY / PX_PER_HOUR) * 60;
    return snapMinutes(rawMin);
  }

  function getDayBounds(dayKey: string): { min: number; max: number } {
    if (specialDays[dayKey]) {
      return { min: START_HOUR * 60, max: END_HOUR * 60 };
    }
    return { min: activeStartMin, max: activeEndMin };
  }

  function clientYToActiveMinutes(dayKey: string, clientY: number): number {
    const raw = clientYToMinutes(dayKey, clientY);
    const { min, max } = getDayBounds(dayKey);
    return Math.max(min, Math.min(max, raw));
  }

  function findDayKeyAtClientX(clientX: number, fallback: string): string {
    for (const [key, el] of columnRefs.current.entries()) {
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right) {
        return key;
      }
    }
    return fallback;
  }

  useEffect(() => {
    if (!drag) return;

    function handlePointerMove(e: PointerEvent) {
      const cur = dragRef.current;
      if (!cur) return;

      if (cur.kind === "create") {
        const nextMin = clientYToActiveMinutes(cur.dayKey, e.clientY);
        if (nextMin !== cur.currentMin) {
          const updated: DragAction = { ...cur, currentMin: nextMin };
          dragRef.current = updated;
          setDrag(updated);
        }
        return;
      }

      if (cur.kind === "move") {
        const dist = Math.hypot(e.clientX - cur.originClientX, e.clientY - cur.originClientY);
        const moved = cur.moved || dist > 5;
        if (!moved) return;

        const targetDay = findDayKeyAtClientX(e.clientX, cur.dayKey);
        const pointerMin = clientYToMinutes(targetDay, e.clientY);
        const rawStart = snapMinutes(pointerMin - cur.offsetMin);
        const { min: dayMin, max: dayMax } = getDayBounds(targetDay);
        const maxStart = Math.max(dayMin, dayMax - cur.durationMin);
        const startMin = Math.max(dayMin, Math.min(maxStart, rawStart));
        const updated: DragAction = { ...cur, dayKey: targetDay, startMin, moved: true };
        dragRef.current = updated;
        setDrag(updated);
        return;
      }

      if (cur.kind === "resize") {
        const pointerMin = clientYToActiveMinutes(cur.dayKey, e.clientY);
        const { max: dayMax } = getDayBounds(cur.dayKey);
        const endMin = Math.max(cur.startMin + SNAP_MINUTES, Math.min(dayMax, pointerMin));
        if (endMin !== cur.endMin) {
          const updated: DragAction = { ...cur, endMin };
          dragRef.current = updated;
          setDrag(updated);
        }
      }
    }

    async function handlePointerUp() {
      const cur = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!cur) return;

      if (cur.kind === "create") {
        const startMin = Math.min(cur.anchorMin, cur.currentMin);
        const endMin = Math.max(
          startMin + SNAP_MINUTES,
          Math.max(cur.anchorMin, cur.currentMin) === startMin
            ? startMin + 45
            : Math.max(cur.anchorMin, cur.currentMin),
        );
        const { max: dayMax } = getDayBounds(cur.dayKey);
        const clampedEnd = Math.min(dayMax, endMin);
        setDraftCreate({ dayKey: cur.dayKey, startMin, endMin: clampedEnd });
        setDraftTitle("");
        setDraftDesc("");
        setGridError(null);
        return;
      }

      if (cur.kind === "move") {
        if (!cur.moved) {
          setSelectedBlockId((prev) => (prev === cur.block.id ? null : cur.block.id));
          setEditingDetails(false);
          return;
        }
        const newStart = minutesToLocalIso(cur.dayKey, cur.startMin);
        const newEnd = minutesToLocalIso(cur.dayKey, cur.startMin + cur.durationMin);
        const blockId = cur.block.id;
        setPendingTimes((prev) => ({
          ...prev,
          [blockId]: { starts_at: newStart, ends_at: newEnd },
        }));
        try {
          setGridError(null);
          await onUpdateBlock(blockId, { starts_at: newStart, ends_at: newEnd });
        } catch (err) {
          setGridError(err instanceof Error ? err.message : "Failed to move block");
        } finally {
          setPendingTimes((prev) => {
            if (!(blockId in prev)) return prev;
            const next = { ...prev };
            delete next[blockId];
            return next;
          });
        }
        return;
      }

      if (cur.kind === "resize") {
        const newStart = cur.block.starts_at;
        const newEnd = minutesToLocalIso(cur.dayKey, cur.endMin);
        const blockId = cur.block.id;
        setPendingTimes((prev) => ({
          ...prev,
          [blockId]: { starts_at: newStart, ends_at: newEnd },
        }));
        try {
          setGridError(null);
          await onUpdateBlock(blockId, { ends_at: newEnd });
        } catch (err) {
          setGridError(err instanceof Error ? err.message : "Failed to resize block");
        } finally {
          setPendingTimes((prev) => {
            if (!(blockId in prev)) return prev;
            const next = { ...prev };
            delete next[blockId];
            return next;
          });
        }
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [drag !== null, onUpdateBlock]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleTrackPointerDown(dayKey: string, e: React.PointerEvent<HTMLDivElement>) {
    if (!canEdit || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    const rawMin = clientYToMinutes(dayKey, e.clientY);
    const { min: dayMin, max: dayMax } = getDayBounds(dayKey);
    if (rawMin < dayMin || rawMin >= dayMax) return;
    e.preventDefault();
    const anchorMin = rawMin;
    const next: DragAction = {
      kind: "create",
      dayKey,
      anchorMin,
      currentMin: anchorMin,
    };
    dragRef.current = next;
    setDrag(next);
  }

  function handleBlockPointerDown(block: TimeBlock, e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (!canEdit) {
      setSelectedBlockId((prev) => (prev === block.id ? null : block.id));
      setEditingDetails(false);
      return;
    }
    e.preventDefault();
    const dayKey = getLocalDayKey(block.starts_at);
    const startMin = isoToMinutes(block.starts_at);
    const endMin = isoToMinutes(block.ends_at);
    const durationMin = Math.max(SNAP_MINUTES, endMin - startMin);
    const pointerMin = clientYToMinutes(dayKey, e.clientY);
    const offsetMin = Math.max(0, Math.min(durationMin, pointerMin - startMin));
    const next: DragAction = {
      kind: "move",
      block,
      originClientX: e.clientX,
      originClientY: e.clientY,
      offsetMin,
      durationMin,
      dayKey,
      startMin,
      moved: false,
    };
    dragRef.current = next;
    setDrag(next);
  }

  function handleResizePointerDown(block: TimeBlock, e: React.PointerEvent<HTMLDivElement>) {
    if (!canEdit || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const dayKey = getLocalDayKey(block.starts_at);
    const startMin = isoToMinutes(block.starts_at);
    const endMin = Math.max(startMin + SNAP_MINUTES, isoToMinutes(block.ends_at));
    const next: DragAction = {
      kind: "resize",
      block,
      dayKey,
      startMin,
      endMin,
    };
    dragRef.current = next;
    setDrag(next);
  }

  async function handleCreateSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draftCreate || !draftTitle.trim()) return;
    setDraftSaving(true);
    setGridError(null);
    try {
      await onCreateBlock({
        title: draftTitle.trim(),
        starts_at: minutesToLocalIso(draftCreate.dayKey, draftCreate.startMin),
        ends_at: minutesToLocalIso(draftCreate.dayKey, draftCreate.endMin),
        description: draftDesc.trim() ? draftDesc.trim() : null,
      });
      setDraftCreate(null);
      setDraftTitle("");
      setDraftDesc("");
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to create block");
    } finally {
      setDraftSaving(false);
    }
  }

  function openCopyDialog(dayKey: string) {
    setCopySourceDay(dayKey);
    setCopyTargets(new Set());
  }

  async function handleConfirmCopy() {
    if (!copySourceDay || copyTargets.size === 0) return;
    setCopying(true);
    setGridError(null);
    try {
      await onCopyDay(copySourceDay, Array.from(copyTargets).sort());
      setCopySourceDay(null);
      setCopyTargets(new Set());
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to copy day");
    } finally {
      setCopying(false);
    }
  }

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) ?? null;
  const selectedAssignments = selectedBlock
    ? assignments.filter((a) => a.time_block_id === selectedBlock.id)
    : [];
  const selectedOverrides = selectedBlock
    ? overrides.filter((o) => o.time_block_id === selectedBlock.id)
    : [];

  async function handleInspectorAssignmentChange(
    blockId: number,
    classId: number,
    rawStationId: string,
  ) {
    setGridError(null);
    setInspectorBusy(true);
    try {
      if (rawStationId === "") {
        await deleteBlockAssignment(campId, calendarId, blockId, classId);
        onDeleteAssignment?.(blockId, classId);
      } else {
        const saved = await upsertBlockAssignment(
          campId,
          calendarId,
          blockId,
          classId,
          Number(rawStationId),
        );
        onUpsertAssignment?.(saved);
      }
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to update station assignment");
    } finally {
      setInspectorBusy(false);
    }
  }

  async function handleInspectorAddOverride(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedBlock || !overrideLeaderId) return;
    setGridError(null);
    setInspectorBusy(true);
    try {
      const saved = await upsertOverride(campId, calendarId, selectedBlock.id, Number(overrideLeaderId), {
        station_id: overrideStationId ? Number(overrideStationId) : null,
        note: overrideNote.trim() ? overrideNote.trim() : null,
      });
      onUpsertOverride?.(saved);
      setOverrideLeaderId("");
      setOverrideStationId("");
      setOverrideNote("");
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to save override");
    } finally {
      setInspectorBusy(false);
    }
  }

  async function handleInspectorDeleteOverride(blockId: number, leaderId: number) {
    setGridError(null);
    setInspectorBusy(true);
    try {
      await deleteOverride(campId, calendarId, blockId, leaderId);
      onDeleteOverride?.(blockId, leaderId);
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to remove override");
    } finally {
      setInspectorBusy(false);
    }
  }

  function startEditingSelected(block: TimeBlock) {
    const sMin = isoToMinutes(block.starts_at);
    const eMin = isoToMinutes(block.ends_at);
    setEditDayKey(getLocalDayKey(block.starts_at));
    setEditTitle(block.title);
    setEditStartTime(`${pad2(Math.floor(sMin / 60))}:${pad2(sMin % 60)}`);
    setEditEndTime(`${pad2(Math.floor(eMin / 60))}:${pad2(eMin % 60)}`);
    setEditDesc(block.description ?? "");
    setEditingDetails(true);
  }

  async function handleSaveDetails(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedBlock) return;
    const sMin = hhmmToMinutes(editStartTime, -1);
    const eMin = hhmmToMinutes(editEndTime, -1);
    const { min: dayMin, max: dayMax } = getDayBounds(editDayKey);
    if (sMin < dayMin || eMin > dayMax || sMin >= eMin) {
      setGridError(
        `Time block must stay within ${specialDays[editDayKey] ? "special event" : "calendar"} hours (${formatMinutesLabel(dayMin)} – ${formatMinutesLabel(dayMax)}).`,
      );
      return;
    }
    setGridError(null);
    try {
      await onUpdateBlock(selectedBlock.id, {
        title: editTitle.trim(),
        starts_at: localTimeToIso(editDayKey, editStartTime),
        ends_at: localTimeToIso(editDayKey, editEndTime),
        description: editDesc.trim() ? editDesc.trim() : null,
      });
      setEditingDetails(false);
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to save changes");
    }
  }

  async function handleSaveHours(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!onUpdateHours) return;
    setSavingHours(true);
    setGridError(null);
    try {
      await onUpdateHours(hoursStart, hoursEnd);
      setDraftHours(null);
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to update calendar hours");
    } finally {
      setSavingHours(false);
    }
  }

  async function handleSaveSpecialDay(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!specialModalDay || !onUpdateSpecialDays) return;
    const label = specialLabelInput.trim();
    if (!label) return;
    setSavingSpecial(true);
    setGridError(null);
    try {
      await onUpdateSpecialDays({ ...specialDays, [specialModalDay]: label });
      setSpecialModalDay(null);
      setSpecialLabelInput("");
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to save special event day");
    } finally {
      setSavingSpecial(false);
    }
  }

  async function handleClearSpecialDay() {
    if (!specialModalDay || !onUpdateSpecialDays) return;
    setSavingSpecial(true);
    setGridError(null);
    try {
      const next = { ...specialDays };
      delete next[specialModalDay];
      await onUpdateSpecialDays(next);
      setSpecialModalDay(null);
      setSpecialLabelInput("");
    } catch (err) {
      setGridError(err instanceof Error ? err.message : "Failed to remove special event day");
    } finally {
      setSavingSpecial(false);
    }
  }

  const topOutsideHeight = Math.max(0, ((activeStartMin - START_HOUR * 60) / 60) * PX_PER_HOUR);
  const bottomOutsideTop = ((activeEndMin - START_HOUR * 60) / 60) * PX_PER_HOUR;
  const bottomOutsideHeight = Math.max(0, GRID_HEIGHT - bottomOutsideTop);

  return (
    <section className={drag ? "sched-dragging" : undefined}>
      <div className="sched-toolbar">
        <div>
          <h2 style={{ margin: 0 }}>Schedule Builder</h2>
          <p className="muted" style={{ fontSize: "0.875rem", margin: "4px 0 0" }}>
            Active hours: {formatMinutesLabel(activeStartMin)} – {formatMinutesLabel(activeEndMin)}
            {!includeWeekends ? " · Weekdays only" : ""}.{" "}
            {canEdit
              ? "Drag inside active hours to add or move blocks."
              : "Click any block to inspect details."}
          </p>
        </div>

        {canEdit && onUpdateHours && (
          <form
            onSubmit={handleSaveHours}
            className="no-print"
            style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}
          >
            <input
              type="time"
              aria-label="Calendar start time"
              value={hoursStart}
              onChange={(e) => setDraftHours({ start: e.target.value, end: hoursEnd })}
              style={{ minHeight: "2.25rem", padding: "4px 8px" }}
              required
            />
            <span className="muted">to</span>
            <input
              type="time"
              aria-label="Calendar end time"
              value={hoursEnd}
              onChange={(e) => setDraftHours({ start: hoursStart, end: e.target.value })}
              style={{ minHeight: "2.25rem", padding: "4px 8px" }}
              required
            />
            <button
              type="submit"
              className="btn-compact"
              disabled={savingHours || (hoursStart === dayStartTime && hoursEnd === dayEndTime)}
            >
              {savingHours ? "Saving..." : "Update hours"}
            </button>
          </form>
        )}
      </div>

      {gridError && <p style={{ color: "var(--danger)", marginBottom: "12px" }}>{gridError}</p>}

      <div
        className="no-print"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "10px",
        }}
      >
        <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn-compact${perspective === "all" ? " btn-primary" : ""}`}
            onClick={() => setPerspective("all")}
          >
            All
          </button>
          {classes.length > 0 && (
            <button
              type="button"
              className={`btn-compact${perspective === "class" ? " btn-primary" : ""}`}
              onClick={() => setPerspective("class")}
            >
              By Class
            </button>
          )}
          {stations.length > 0 && (
            <button
              type="button"
              className={`btn-compact${perspective === "station" ? " btn-primary" : ""}`}
              onClick={() => setPerspective("station")}
            >
              By Station
            </button>
          )}
          {perspective === "class" && classes.length > 0 && (
            <select
              aria-label="Filter calendar by class"
              value={activeClassId ?? ""}
              onChange={(e) => setPerspectiveClassId(e.target.value)}
              style={{ minHeight: "2.1rem" }}
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          )}
          {perspective === "station" && stations.length > 0 && (
            <select
              aria-label="Filter calendar by station"
              value={activeStationId ?? ""}
              onChange={(e) => setPerspectiveStationId(e.target.value)}
              style={{ minHeight: "2.1rem" }}
            >
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {weekPages.length > 1 && (
          <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
            {weekPages.map((wk, idx) => (
              <button
                key={wk[0]}
                type="button"
                className={`btn-compact${selectedPage === idx ? " btn-primary" : ""}`}
                onClick={() => setSelectedPage(idx)}
              >
                Week {idx + 1} · {formatDayHeader(wk[0])} – {formatDayHeader(wk[wk.length - 1])}
              </button>
            ))}
            <button
              type="button"
              className={`btn-compact${selectedPage === "all" ? " btn-primary" : ""}`}
              onClick={() => setSelectedPage("all")}
            >
              All {dayKeys.length} days
            </button>
          </div>
        )}
      </div>

      <div className="sched-scroll" ref={scrollContainerRef}>
        <div
          className="sched-board"
          style={{
            minWidth:
              visibleDayKeys.length > 5
                ? `${visibleDayKeys.length * 12 + 4.5}rem`
                : "100%",
          }}
        >
          {/* Time Axis */}
          <div className="sched-axis">
            <div className="sched-axis-spacer" />
            <div className="sched-axis-track" style={{ height: `${GRID_HEIGHT}px` }}>
              {Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => (
                <div
                  key={START_HOUR + i}
                  className="sched-axis-label"
                  style={{ top: `${i === 0 ? 2 : i * PX_PER_HOUR - 8}px` }}
                >
                  {formatHourLabel(START_HOUR + i)}
                </div>
              ))}
            </div>
          </div>

          {/* Day Columns */}
          {visibleDayKeys.map((dayKey) => {
            const dayIndex = dayKeys.indexOf(dayKey);
            const dayBlocks = blocksByDay.get(dayKey) ?? [];
            const specialLabel = specialDays[dayKey] ?? null;
            const nowDate = nowMs !== undefined ? new Date(nowMs) : null;
            const nowDayKey = nowDate
              ? `${nowDate.getFullYear()}-${pad2(nowDate.getMonth() + 1)}-${pad2(nowDate.getDate())}`
              : null;
            const nowMin = nowDate ? nowDate.getHours() * 60 + nowDate.getMinutes() : null;
            const showNowLine =
              nowDayKey === dayKey &&
              nowMin !== null &&
              nowMin >= START_HOUR * 60 &&
              nowMin <= END_HOUR * 60;
            const nowLineTopPx =
              showNowLine && nowMin !== null
                ? ((nowMin - START_HOUR * 60) / 60) * PX_PER_HOUR
                : 0;
            const createPreview =
              drag?.kind === "create" && drag.dayKey === dayKey
                ? {
                    startMin: Math.min(drag.anchorMin, drag.currentMin),
                    endMin: Math.max(
                      Math.min(drag.anchorMin, drag.currentMin) + SNAP_MINUTES,
                      Math.max(drag.anchorMin, drag.currentMin),
                    ),
                    label: null as string | null,
                  }
                : draftCreate && draftCreate.dayKey === dayKey
                  ? {
                      startMin: draftCreate.startMin,
                      endMin: draftCreate.endMin,
                      label: draftTitle.trim() || "New time block",
                    }
                  : null;

            return (
              <div key={dayKey} className="sched-col">
                <div className="sched-col-header">
                  <div className="sched-col-top">
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                      <span className="sched-day-num">Day {dayIndex + 1}</span>
                      {specialLabel && (
                        <span
                          className="meta-tag accent sched-col-special-tag"
                          title={specialLabel}
                          style={{ padding: "1px 6px", fontSize: "0.68rem" }}
                        >
                          Special
                        </span>
                      )}
                    </div>
                    {canEdit && (onUpdateSpecialDays || (dayBlocks.length > 0 && dayKeys.length > 1)) && (
                      <div className="sched-day-menu-wrap">
                        <button
                          type="button"
                          className="sched-day-menu-trigger"
                          aria-label={`Day ${dayIndex + 1} actions`}
                          aria-expanded={openDayMenu === dayKey}
                          aria-haspopup="menu"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenDayMenu((prev) => (prev === dayKey ? null : dayKey));
                          }}
                        >
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
                            <path d="M1.5 3L5 7.5L8.5 3H1.5Z" />
                          </svg>
                        </button>
                        {openDayMenu === dayKey && (
                          <div className="sched-day-menu" role="menu">
                            {onUpdateSpecialDays && (
                              <button
                                type="button"
                                role="menuitem"
                                className="sched-day-menu-item"
                                onClick={() => {
                                  setOpenDayMenu(null);
                                  setSpecialModalDay(dayKey);
                                  setSpecialLabelInput(specialLabel ?? "");
                                }}
                              >
                                {specialLabel ? "Edit special event" : "Mark as special day"}
                              </button>
                            )}
                            {dayBlocks.length > 0 && dayKeys.length > 1 && (
                              <button
                                type="button"
                                role="menuitem"
                                className="sched-day-menu-item"
                                onClick={() => {
                                  setOpenDayMenu(null);
                                  openCopyDialog(dayKey);
                                }}
                              >
                                Copy day
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="sched-day-date" title={formatDayHeader(dayKey)}>
                    {formatDayHeader(dayKey)}
                  </span>
                </div>

                <div
                  ref={(el) => {
                    if (el) columnRefs.current.set(dayKey, el);
                    else columnRefs.current.delete(dayKey);
                  }}
                  className={canEdit ? "sched-track sched-track-editable" : "sched-track"}
                  style={{ height: `${GRID_HEIGHT}px` }}
                  onPointerDown={(e) => handleTrackPointerDown(dayKey, e)}
                >
                  {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                    <div
                      key={i}
                      className="sched-hour-line"
                      style={{ top: `${i * PX_PER_HOUR}px`, height: `${PX_PER_HOUR}px` }}
                    />
                  ))}

                  {!specialLabel && topOutsideHeight > 0 && (
                    <div
                      className="sched-outside-hours sched-outside-top"
                      style={{ top: 0, height: `${topOutsideHeight}px` }}
                      aria-hidden="true"
                    />
                  )}
                  {!specialLabel && bottomOutsideHeight > 0 && (
                    <div
                      className="sched-outside-hours sched-outside-bottom"
                      style={{ top: `${bottomOutsideTop}px`, height: `${bottomOutsideHeight}px` }}
                      aria-hidden="true"
                    />
                  )}

                  {showNowLine && (
                    <div
                      className="sched-now-line"
                      style={{ top: `${nowLineTopPx}px` }}
                      aria-label="Current time"
                    />
                  )}

                  {/* Drag-to-create ghost block */}
                  {createPreview && (
                    <div
                      className="sched-ghost"
                      style={{
                        top: `${((createPreview.startMin - START_HOUR * 60) / 60) * PX_PER_HOUR}px`,
                        height: `${Math.max(
                          16,
                          ((createPreview.endMin - createPreview.startMin) / 60) * PX_PER_HOUR - 2,
                        )}px`,
                      }}
                    >
                      {createPreview.label && (
                        <span className="sched-block-title">{createPreview.label}</span>
                      )}
                      <span className="sched-ghost-time">
                        {formatMinutesLabel(createPreview.startMin)} –{" "}
                        {formatMinutesLabel(createPreview.endMin)}
                      </span>
                    </div>
                  )}

                  {/* Render blocks (including active move target on this day) */}
                  {effectiveBlocks
                    .filter((block) => {
                      if (drag?.kind === "move" && drag.moved && drag.block.id === block.id) {
                        return drag.dayKey === dayKey;
                      }
                      return getLocalDayKey(block.starts_at) === dayKey;
                    })
                    .map((block) => {
                      let startMin = isoToMinutes(block.starts_at);
                      let endMin = isoToMinutes(block.ends_at);
                      const isMovingThis =
                        drag?.kind === "move" && drag.moved && drag.block.id === block.id;
                      const isResizingThis = drag?.kind === "resize" && drag.block.id === block.id;

                      if (isMovingThis) {
                        startMin = drag.startMin;
                        endMin = drag.startMin + drag.durationMin;
                      } else if (isResizingThis) {
                        endMin = drag.endMin;
                      }

                      const topPx = ((startMin - START_HOUR * 60) / 60) * PX_PER_HOUR;
                      const heightPx = Math.max(20, ((endMin - startMin) / 60) * PX_PER_HOUR - 2);
                      const isCompact = heightPx < 42;
                      const isSelected = block.id === selectedBlockId;
                      const isLive =
                        nowMs !== undefined &&
                        new Date(block.starts_at).getTime() <= nowMs &&
                        nowMs < new Date(block.ends_at).getTime();
                      const count = assignmentCounts.get(block.id) ?? 0;
                      let displayTitle = block.title;
                      let displayMeta = `${formatMinutesLabel(startMin)} – ${formatMinutesLabel(endMin)}${
                        !isCompact && count > 0 ? ` · ${count} assigned` : ""
                      }${!isCompact && block.description ? " · Notes" : ""}`;
                      let slotToneClass = "";

                      if (perspective === "class" && activeClassId !== null) {
                        const match = assignments.find(
                          (a) => a.time_block_id === block.id && a.class_id === activeClassId,
                        );
                        if (match) {
                          const stName = stationById.get(match.station_id) ?? `Station #${match.station_id}`;
                          displayTitle = stName;
                          displayMeta = `${formatMinutesLabel(startMin)} – ${formatMinutesLabel(endMin)} · ${block.title}`;
                        } else {
                          displayTitle = `Unassigned · ${block.title}`;
                          displayMeta = `${formatMinutesLabel(startMin)} – ${formatMinutesLabel(endMin)}`;
                          slotToneClass = " muted-slot";
                        }
                      } else if (perspective === "station" && activeStationId !== null) {
                        const arriving = assignments
                          .filter(
                            (a) => a.time_block_id === block.id && a.station_id === activeStationId,
                          )
                          .map((a) => classById.get(a.class_id) ?? `Class #${a.class_id}`);
                        if (arriving.length === 0) {
                          displayTitle = "Free";
                          displayMeta = `${formatMinutesLabel(startMin)} – ${formatMinutesLabel(endMin)} · ${block.title}`;
                          slotToneClass = " muted-slot";
                        } else if (arriving.length === 1) {
                          displayTitle = arriving[0];
                          displayMeta = `${formatMinutesLabel(startMin)} – ${formatMinutesLabel(endMin)} · ${block.title}`;
                        } else {
                          displayTitle = `Overlap: ${arriving.join(", ")}`;
                          displayMeta = `${formatMinutesLabel(startMin)} – ${formatMinutesLabel(endMin)} · ${block.title}`;
                          slotToneClass = " overlap-slot";
                        }
                      }

                      return (
                        <button
                          key={block.id}
                          type="button"
                          className={`sched-block${slotToneClass}${isSelected ? " selected" : ""}${
                            isLive ? " live" : ""
                          }${isMovingThis || isResizingThis ? " active-drag" : ""}${
                            isCompact ? " compact" : ""
                          }`}
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                          }}
                          title={`${displayTitle} — ${block.title} (${formatMinutesLabel(startMin)} – ${formatMinutesLabel(endMin)})`}
                          onPointerDown={(e) => handleBlockPointerDown(block, e)}
                        >
                          <span className="sched-block-title">
                            {isLive ? "Currently · " : ""}
                            {displayTitle}
                          </span>
                          <span className="sched-block-meta">{displayMeta}</span>
                          {canEdit && (
                            <div
                              className="sched-resize-handle"
                              aria-label={`Resize ${block.title}`}
                              onPointerDown={(e) => handleResizePointerDown(block, e)}
                            />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Block Inspector Modal */}
      {selectedBlock && (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={() => {
            setSelectedBlockId(null);
            setEditingDetails(false);
          }}
        >
          <div
            className="confirm-dialog"
            style={{ maxWidth: "540px", maxHeight: "85vh", overflowY: "auto" }}
            role="dialog"
            aria-modal="true"
            aria-label={selectedBlock.title}
            onClick={(e) => e.stopPropagation()}
          >
          {editingDetails ? (
            <form onSubmit={handleSaveDetails} className="form-stack">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0 }}>Edit Time Block</h3>
                <button
                  type="button"
                  className="btn-compact btn-ghost"
                  onClick={() => setEditingDetails(false)}
                >
                  Cancel
                </button>
              </div>
              <input
                aria-label="Block title"
                placeholder="Block title"
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <select
                  aria-label="Day"
                  value={editDayKey}
                  onChange={(e) => setEditDayKey(e.target.value)}
                >
                  {dayKeys.map((k, idx) => (
                    <option key={k} value={k}>
                      Day {idx + 1} · {formatDayHeader(k)}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  aria-label="Start time"
                  value={editStartTime}
                  onChange={(e) => setEditStartTime(e.target.value)}
                  required
                />
                <input
                  type="time"
                  aria-label="End time"
                  value={editEndTime}
                  onChange={(e) => setEditEndTime(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span className="muted" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                    Lesson Material, Game Rules &amp; Notes
                  </span>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn-compact"
                      style={{ minHeight: "26px", padding: "2px 8px", fontSize: "0.78rem" }}
                      onClick={() =>
                        setEditDesc((prev) => (prev.trim() ? `${prev.trim()}\n\n${LESSON_TEMPLATE}` : LESSON_TEMPLATE))
                      }
                    >
                      + Lesson template
                    </button>
                    <button
                      type="button"
                      className="btn-compact"
                      style={{ minHeight: "26px", padding: "2px 8px", fontSize: "0.78rem" }}
                      onClick={() =>
                        setEditDesc((prev) =>
                          prev.trim() ? `${prev.trim()}\n\n${GAME_RULES_TEMPLATE}` : GAME_RULES_TEMPLATE,
                        )
                      }
                    >
                      + Game rules template
                    </button>
                  </div>
                </div>
                <textarea
                  aria-label="Lesson material, game rules, and notes"
                  placeholder="Write lesson points, game rules, setup instructions, or supplies..."
                  maxLength={4000}
                  rows={6}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  style={{ resize: "vertical", lineHeight: 1.5 }}
                />
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="submit" className="btn-compact">
                  Save Changes
                </button>
              </div>
            </form>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h3 style={{ margin: 0 }}>{selectedBlock.title}</h3>
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.875rem" }}>
                    {formatDayHeader(getLocalDayKey(selectedBlock.starts_at))} ·{" "}
                    {formatMinutesLabel(isoToMinutes(selectedBlock.starts_at))} –{" "}
                    {formatMinutesLabel(isoToMinutes(selectedBlock.ends_at))}
                  </p>
                </div>
                <div className="row-actions">
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        className="btn-compact"
                        onClick={() => startEditingSelected(selectedBlock)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-compact btn-ghost"
                        style={{ color: "var(--danger)" }}
                        onClick={async () => {
                          await onDeleteBlock(selectedBlock.id);
                          setSelectedBlockId(null);
                        }}
                      >
                        Delete
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn-compact btn-ghost"
                    onClick={() => setSelectedBlockId(null)}
                  >
                    Close
                  </button>
                </div>
              </div>

              {selectedBlock.description && (
                <div style={{ marginTop: "12px" }}>
                  <div className="muted" style={{ fontSize: "0.8rem", fontWeight: 700, marginBottom: "6px" }}>
                    Lesson Material, Game Rules &amp; Notes
                  </div>
                  <div
                    style={{
                      padding: "12px",
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      fontSize: "0.9rem",
                      lineHeight: 1.55,
                    }}
                  >
                    {selectedBlock.description}
                  </div>
                </div>
              )}

              {memberships.length > 0 && (
                <div
                  style={{
                    marginTop: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <span className="muted" style={{ fontSize: "0.875rem" }}>
                    Responsible:
                  </span>
                  <select
                    aria-label={`Responsible leader for ${selectedBlock.title}`}
                    value={selectedBlock.responsible_leader_id ?? ""}
                    disabled={!canAssignResponsible}
                    onChange={(e) =>
                      onSetResponsible(
                        selectedBlock.id,
                        e.target.value ? Number(e.target.value) : null,
                      )
                    }
                  >
                    <option value="">Unassigned</option>
                    {memberships.map((m) => (
                      <option key={m.leader_id} value={m.leader_id}>
                        {m.leader_name} ({m.role})
                      </option>
                    ))}
                  </select>
                  {canAssignResponsible &&
                    actorLeaderId !== null &&
                    selectedBlock.responsible_leader_id !== actorLeaderId && (
                      <button
                        type="button"
                        className="btn-compact"
                        onClick={() => onSetResponsible(selectedBlock.id, actorLeaderId)}
                      >
                        Claim
                      </button>
                    )}
                </div>
              )}

              {classes.length > 0 && stations.length > 0 && (
                <div style={{ marginTop: "14px", borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
                  <div className="muted" style={{ fontSize: "0.8rem", fontWeight: 700, marginBottom: "8px" }}>
                    Station Rotations
                  </div>
                  {(() => {
                    const stationUseCounts = new Map<number, number>();
                    for (const a of selectedAssignments) {
                      stationUseCounts.set(a.station_id, (stationUseCounts.get(a.station_id) ?? 0) + 1);
                    }
                    const assignmentByClass = new Map(
                      selectedAssignments.map((a) => [a.class_id, a.station_id]),
                    );
                    return (
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        {classes.map((cls) => {
                          const assignedStId = assignmentByClass.get(cls.id);
                          const isOverlap =
                            assignedStId !== undefined &&
                            (stationUseCounts.get(assignedStId) ?? 0) > 1;
                          return (
                            <div
                              key={cls.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "8px",
                                flexWrap: "wrap",
                                padding: isOverlap ? "4px 6px" : undefined,
                                borderRadius: "var(--radius-sm)",
                                background: isOverlap ? "var(--warning-subtle)" : undefined,
                              }}
                            >
                              <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>
                                {cls.name}
                                {isOverlap && (
                                  <span style={{ color: "var(--warning)", marginLeft: "6px", fontSize: "0.78rem" }}>
                                    (Overlap)
                                  </span>
                                )}
                              </span>
                              {canEdit && onUpsertAssignment ? (
                                <select
                                  aria-label={`Station for ${cls.name}`}
                                  value={assignedStId ?? ""}
                                  disabled={inspectorBusy}
                                  style={{ minHeight: "2rem", maxWidth: "14rem" }}
                                  onChange={(e) =>
                                    handleInspectorAssignmentChange(
                                      selectedBlock.id,
                                      cls.id,
                                      e.target.value,
                                    )
                                  }
                                >
                                  <option value="">Unassigned</option>
                                  {stations.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="muted" style={{ fontSize: "0.85rem" }}>
                                  {assignedStId !== undefined
                                    ? stationById.get(assignedStId) ?? `Station #${assignedStId}`
                                    : "Unassigned"}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {memberships.length > 0 && (
                <div style={{ marginTop: "14px", borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
                  <div className="muted" style={{ fontSize: "0.8rem", fontWeight: 700, marginBottom: "8px" }}>
                    Leader Overrides
                  </div>
                  {selectedOverrides.length > 0 ? (
                    <ul style={{ marginBottom: "8px" }}>
                      {selectedOverrides.map((ov) => (
                        <li key={ov.leader_id} className="list-row">
                          <span className="list-row-main" style={{ fontSize: "0.875rem" }}>
                            <strong>{ov.leader_name}</strong> →{" "}
                            {ov.station_name ?? "Floating / Break"}
                            {ov.note ? ` (${ov.note})` : ""}
                          </span>
                          {canAssignResponsible && onDeleteOverride && (
                            <button
                              type="button"
                              className="btn-compact btn-ghost"
                              disabled={inspectorBusy}
                              onClick={() =>
                                handleInspectorDeleteOverride(selectedBlock.id, ov.leader_id)
                              }
                            >
                              Remove
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted" style={{ fontSize: "0.85rem", margin: "0 0 8px" }}>
                      No overrides for this block.
                    </p>
                  )}
                  {canAssignResponsible && onUpsertOverride && (
                    <form
                      onSubmit={handleInspectorAddOverride}
                      style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}
                    >
                      <select
                        aria-label="Override leader"
                        value={overrideLeaderId}
                        onChange={(e) => setOverrideLeaderId(e.target.value)}
                        style={{ minHeight: "2rem" }}
                        required
                      >
                        <option value="">Select leader...</option>
                        {memberships.map((m) => (
                          <option key={m.leader_id} value={m.leader_id}>
                            {m.leader_name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Override station"
                        value={overrideStationId}
                        onChange={(e) => setOverrideStationId(e.target.value)}
                        style={{ minHeight: "2rem" }}
                      >
                        <option value="">Floating / Break</option>
                        {stations.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label="Override note"
                        placeholder="Note (optional)"
                        maxLength={500}
                        value={overrideNote}
                        onChange={(e) => setOverrideNote(e.target.value)}
                        style={{ minHeight: "2rem", flex: "1 1 8rem" }}
                      />
                      <button
                        type="submit"
                        className="btn-compact"
                        disabled={inspectorBusy || !overrideLeaderId}
                      >
                        Add Override
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div style={{ marginTop: "12px" }}>
                <BlockResources
                  campId={campId}
                  calendarId={calendarId}
                  blockId={selectedBlock.id}
                />
              </div>
            </>
          )}
          </div>
        </div>
      )}

      {/* Drag-to-Create Modal */}
      {draftCreate && (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={() => {
            if (!draftSaving) setDraftCreate(null);
          }}
        >
          <div
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="New time block"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="confirm-title">Add Time Block</h2>
            <p className="muted confirm-desc" style={{ marginBottom: "16px" }}>
              {formatDayHeader(draftCreate.dayKey)} · {formatMinutesLabel(draftCreate.startMin)} –{" "}
              {formatMinutesLabel(draftCreate.endMin)}
            </p>
            <form onSubmit={handleCreateSubmit} className="form-stack">
              <input
                autoFocus
                placeholder="Block title"
                maxLength={120}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                required
              />
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span className="muted" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                    Lesson Material, Game Rules &amp; Notes
                  </span>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn-compact"
                      style={{ minHeight: "26px", padding: "2px 8px", fontSize: "0.78rem" }}
                      onClick={() =>
                        setDraftDesc((prev) => (prev.trim() ? `${prev.trim()}\n\n${LESSON_TEMPLATE}` : LESSON_TEMPLATE))
                      }
                    >
                      + Lesson template
                    </button>
                    <button
                      type="button"
                      className="btn-compact"
                      style={{ minHeight: "26px", padding: "2px 8px", fontSize: "0.78rem" }}
                      onClick={() =>
                        setDraftDesc((prev) =>
                          prev.trim() ? `${prev.trim()}\n\n${GAME_RULES_TEMPLATE}` : GAME_RULES_TEMPLATE,
                        )
                      }
                    >
                      + Game rules template
                    </button>
                  </div>
                </div>
                <textarea
                  aria-label="Lesson material, game rules, and notes"
                  placeholder="Write lesson points, game rules, setup instructions, or supplies (optional)..."
                  maxLength={4000}
                  rows={5}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  style={{ resize: "vertical", lineHeight: 1.5 }}
                />
              </div>
              <div className="confirm-actions" style={{ marginTop: "8px" }}>
                <button
                  type="button"
                  className="btn-compact"
                  disabled={draftSaving}
                  onClick={() => setDraftCreate(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-compact btn-primary" disabled={draftSaving}>
                  {draftSaving ? "Saving..." : "Add Block"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Copy Day Modal */}
      {copySourceDay && (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={() => {
            if (!copying) setCopySourceDay(null);
          }}
        >
          <div
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Copy day schedule"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="confirm-title">Copy {formatDayHeader(copySourceDay)}</h2>
            <p className="muted confirm-desc" style={{ marginBottom: "12px" }}>
              Copy {(blocksByDay.get(copySourceDay) ?? []).length}{" "}
              {(blocksByDay.get(copySourceDay) ?? []).length === 1 ? "block" : "blocks"} to:
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "16px" }}>
              {dayKeys
                .filter((k) => k !== copySourceDay)
                .map((k) => {
                  const dayIdx = dayKeys.indexOf(k);
                  const checked = copyTargets.has(k);
                  return (
                    <label
                      key={k}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        style={{ minHeight: "auto", width: "16px", height: "16px", margin: 0 }}
                        onChange={() => {
                          setCopyTargets((prev) => {
                            const next = new Set(prev);
                            if (next.has(k)) next.delete(k);
                            else next.add(k);
                            return next;
                          });
                        }}
                      />
                      <span>
                        Day {dayIdx + 1} · {formatDayHeader(k)}
                        {specialDays[k] ? ` (Special: ${specialDays[k]})` : ""}
                      </span>
                    </label>
                  );
                })}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                className="btn-compact btn-ghost"
                onClick={() =>
                  setCopyTargets(
                    new Set(dayKeys.filter((k) => k !== copySourceDay && !specialDays[k])),
                  )
                }
              >
                Select regular days
              </button>
              <div className="confirm-actions">
                <button
                  type="button"
                  className="btn-compact"
                  disabled={copying}
                  onClick={() => setCopySourceDay(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-compact btn-primary"
                  disabled={copying || copyTargets.size === 0}
                  onClick={handleConfirmCopy}
                >
                  {copying ? "Copying..." : "Copy blocks"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Special Event Day Modal */}
      {specialModalDay && (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={() => {
            if (!savingSpecial) setSpecialModalDay(null);
          }}
        >
          <div
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Special event day"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="confirm-title">Special Event Day</h2>
            <p className="muted confirm-desc" style={{ marginBottom: "16px" }}>
              {formatDayHeader(specialModalDay)} · Special event days unlock full manual block editing (6:00 AM – 10:00 PM) and are skipped by default during Auto-Rotate and Copy Day.
            </p>
            <form onSubmit={handleSaveSpecialDay} className="form-stack">
              <input
                autoFocus
                aria-label="Special event name"
                placeholder="Event name (e.g., Water Day, Field Trip)"
                maxLength={80}
                value={specialLabelInput}
                onChange={(e) => setSpecialLabelInput(e.target.value)}
                required
              />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                  marginTop: "8px",
                }}
              >
                {specialDays[specialModalDay] ? (
                  <button
                    type="button"
                    className="btn-compact btn-ghost"
                    style={{ color: "var(--danger)" }}
                    disabled={savingSpecial}
                    onClick={handleClearSpecialDay}
                  >
                    Remove Special Day
                  </button>
                ) : (
                  <span />
                )}
                <div className="confirm-actions">
                  <button
                    type="button"
                    className="btn-compact"
                    disabled={savingSpecial}
                    onClick={() => setSpecialModalDay(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-compact btn-primary" disabled={savingSpecial}>
                    {savingSpecial ? "Saving..." : "Save Event Day"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
