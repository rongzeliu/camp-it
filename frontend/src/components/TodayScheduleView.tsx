import { useMemo, useState } from "react";
import type {
  BlockAssignment,
  CampClass,
  CampMembership,
  LeaderOverride,
  Station,
  TimeBlock,
} from "../types";

interface Props {
  campStartDate: string;
  campEndDate: string;
  includeWeekends: boolean;
  specialDays: Record<string, string>;
  nowMs: number;
  blocks: TimeBlock[];
  classes: CampClass[];
  stations: Station[];
  memberships: CampMembership[];
  assignments: BlockAssignment[];
  overrides: LeaderOverride[];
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
  const set = new Set<string>();
  const startParts = startIso.split("-").map(Number);
  const endParts = endIso.split("-").map(Number);
  if (
    startParts.length === 3 &&
    endParts.length === 3 &&
    !Number.isNaN(startParts[0]) &&
    !Number.isNaN(endParts[0])
  ) {
    const cur = new Date(startParts[0], startParts[1] - 1, startParts[2]);
    const end = new Date(endParts[0], endParts[1] - 1, endParts[2]);
    for (let i = 0; i < 31 && cur <= end; i += 1) {
      const dow = cur.getDay();
      if (includeWeekends || (dow !== 0 && dow !== 6)) {
        set.add(`${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}-${pad2(cur.getDate())}`);
      }
      cur.setDate(cur.getDate() + 1);
    }
  }
  for (const b of blocks) {
    set.add(getLocalDayKey(b.starts_at));
  }
  return Array.from(set).sort();
}

function formatDayShort(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatDayLong(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatTimeRange(startsAt: string, endsAt: string): string {
  const s = new Date(startsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const e = new Date(endsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${s} – ${e}`;
}

export function TodayScheduleView({
  campStartDate,
  campEndDate,
  includeWeekends,
  specialDays,
  nowMs,
  blocks,
  classes,
  stations,
  memberships,
  assignments,
  overrides,
}: Props) {
  const dayKeys = useMemo(
    () => buildDayKeys(campStartDate, campEndDate, includeWeekends, blocks),
    [campStartDate, campEndDate, includeWeekends, blocks],
  );

  const todayKey = useMemo(() => {
    const d = new Date(nowMs);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }, [nowMs]);

  const todayInCamp = dayKeys.includes(todayKey);
  const [selectedDay, setSelectedDay] = useState<string>(() =>
    todayInCamp ? todayKey : dayKeys[0] ?? todayKey,
  );

  const activeDay = dayKeys.includes(selectedDay)
    ? selectedDay
    : todayInCamp
      ? todayKey
      : dayKeys[0] ?? todayKey;

  const activeDayIdx = dayKeys.indexOf(activeDay);
  const specialLabel = specialDays[activeDay] ?? null;

  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const stationById = useMemo(() => new Map(stations.map((s) => [s.id, s.name])), [stations]);
  const leaderById = useMemo(
    () => new Map(memberships.map((m) => [m.leader_id, m.leader_name])),
    [memberships],
  );

  const dayBlocks = useMemo(
    () =>
      blocks
        .filter((b) => getLocalDayKey(b.starts_at) === activeDay)
        .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()),
    [blocks, activeDay],
  );

  const nextUpcomingId = useMemo(
    () => dayBlocks.find((b) => new Date(b.starts_at).getTime() > nowMs)?.id ?? null,
    [dayBlocks, nowMs],
  );

  if (dayKeys.length === 0) {
    return <p className="muted">No scheduled days yet.</p>;
  }

  return (
    <section style={{ marginTop: "1.25rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "16px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <h2 style={{ margin: 0 }}>
              {activeDay === todayKey
                ? "Today's Schedule"
                : `Day ${activeDayIdx + 1} Schedule`}
            </h2>
            {activeDay === todayKey && <span className="meta-tag accent">Today</span>}
            {specialLabel && (
              <span className="meta-tag accent">Special: {specialLabel}</span>
            )}
          </div>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.9rem" }}>
            {formatDayLong(activeDay)} · {dayBlocks.length}{" "}
            {dayBlocks.length === 1 ? "block" : "blocks"}
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn-compact"
            disabled={activeDayIdx <= 0}
            onClick={() => setSelectedDay(dayKeys[activeDayIdx - 1])}
          >
            Prev Day
          </button>
          <select
            aria-label="Select schedule day"
            value={activeDay}
            onChange={(e) => setSelectedDay(e.target.value)}
            style={{ minHeight: "2.25rem" }}
          >
            {dayKeys.map((dk, idx) => (
              <option key={dk} value={dk}>
                Day {idx + 1} · {formatDayShort(dk)}
                {dk === todayKey ? " (Today)" : ""}
                {specialDays[dk] ? ` — ${specialDays[dk]}` : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-compact"
            disabled={activeDayIdx < 0 || activeDayIdx >= dayKeys.length - 1}
            onClick={() => setSelectedDay(dayKeys[activeDayIdx + 1])}
          >
            Next Day
          </button>
          {todayInCamp && activeDay !== todayKey && (
            <button
              type="button"
              className="btn-compact btn-primary"
              onClick={() => setSelectedDay(todayKey)}
            >
              Jump to Today
            </button>
          )}
        </div>
      </div>

      {dayBlocks.length === 0 ? (
        <p className="muted">No time blocks scheduled for this day.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {dayBlocks.map((block) => {
            const startMs = new Date(block.starts_at).getTime();
            const endMs = new Date(block.ends_at).getTime();
            const isCurrent = startMs <= nowMs && nowMs < endMs;
            const isNext = !isCurrent && block.id === nextUpcomingId;
            const blockAssignments = assignments.filter((a) => a.time_block_id === block.id);
            const blockOverrides = overrides.filter((o) => o.time_block_id === block.id);
            const responsible =
              block.responsible_leader_id !== null
                ? leaderById.get(block.responsible_leader_id)
                : null;

            return (
              <article
                key={block.id}
                style={{
                  padding: "14px 16px",
                  background: isCurrent ? "var(--accent-subtle)" : "var(--surface)",
                  border: `1px solid ${isCurrent ? "var(--accent)" : "var(--border)"}`,
                  borderRadius: "var(--radius-lg)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", minWidth: 0 }}>
                    {isCurrent && <span className="meta-tag accent">Currently</span>}
                    {isNext && <span className="meta-tag">Up Next</span>}
                    <strong style={{ fontSize: "1.02rem", overflowWrap: "anywhere" }}>
                      {block.title}
                    </strong>
                    {responsible && (
                      <span className="muted" style={{ fontSize: "0.85rem" }}>
                        · Lead: {responsible}
                      </span>
                    )}
                  </div>
                  <span
                    className="muted"
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.84rem",
                      fontVariantNumeric: "tabular-nums",
                      flexShrink: 0,
                    }}
                  >
                    {formatTimeRange(block.starts_at, block.ends_at)}
                  </span>
                </div>

                {blockAssignments.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px",
                    }}
                  >
                    {blockAssignments.map((a) => (
                      <span
                        key={`${a.time_block_id}:${a.class_id}`}
                        className="meta-tag"
                      >
                        {classById.get(a.class_id) ?? `Class #${a.class_id}`} →{" "}
                        {stationById.get(a.station_id) ?? `Station #${a.station_id}`}
                      </span>
                    ))}
                  </div>
                )}

                {blockOverrides.length > 0 && (
                  <div style={{ fontSize: "0.84rem", color: "var(--warning)" }}>
                    Overrides:{" "}
                    {blockOverrides
                      .map(
                        (o) =>
                          `${o.leader_name} → ${o.station_name ?? o.note ?? "Floating"}`,
                      )
                      .join(" · ")}
                  </div>
                )}

                {block.description && (
                  <div
                    style={{
                      padding: "10px 12px",
                      background: "var(--bg)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      fontSize: "0.875rem",
                      lineHeight: 1.5,
                    }}
                  >
                    {block.description}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
