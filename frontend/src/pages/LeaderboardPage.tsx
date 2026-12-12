import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { getCamp, getLeaderboard } from "../api/client";
import { CampNav } from "../components/CampNav";
import { SubpageSkeleton } from "../components/PageSkeleton";
import type { Camp, LeaderboardEntry } from "../types";

const numFmt = new Intl.NumberFormat();

export interface BarSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

const SEGMENT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];

function getBarSegments(
  entry: LeaderboardEntry,
  index: number,
  showSplit: boolean,
  colorByLabel: Map<string, string>,
): BarSegment[] {
  if (showSplit && entry.breakdown.length > 0) {
    return entry.breakdown.map((seg) => ({
      key: seg.label,
      label: seg.label,
      value: Math.max(0, seg.points),
      color: colorByLabel.get(seg.label) ?? SEGMENT_COLORS[0],
    }));
  }
  return [
    {
      key: "total",
      label: "Total",
      value: Math.max(0, entry.total_points),
      color: SEGMENT_COLORS[index % SEGMENT_COLORS.length],
    },
  ];
}

export function LeaderboardPage() {
  const { campId } = useParams();
  const id = Number(campId);
  const isInvalidId = !campId || Number.isNaN(id);

  const [camp, setCamp] = useState<Camp | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [showSplit, setShowSplit] = useState(true);
  const [deltas, setDeltas] = useState<Record<number, { diff: number; pulseId: number }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const prevScoresRef = useRef<Map<number, number> | null>(null);
  const pulseCounterRef = useRef(0);

  useEffect(() => {
    if (isInvalidId) return;

    let cancelled = false;
    let clearTimer: number | undefined;

    function fetchBoard() {
      Promise.all([getCamp(id), getLeaderboard(id)])
        .then(([campData, boardData]) => {
          if (cancelled) return;

          if (prevScoresRef.current !== null) {
            const nextDeltas: Record<number, { diff: number; pulseId: number }> = {};
            for (const entry of boardData) {
              const prev = prevScoresRef.current.get(entry.class_id) ?? 0;
              const diff = entry.total_points - prev;
              if (diff !== 0) {
                pulseCounterRef.current += 1;
                nextDeltas[entry.class_id] = { diff, pulseId: pulseCounterRef.current };
              }
            }
            if (Object.keys(nextDeltas).length > 0) {
              setDeltas((existing) => ({ ...existing, ...nextDeltas }));
              window.clearTimeout(clearTimer);
              clearTimer = window.setTimeout(() => {
                if (!cancelled) setDeltas({});
              }, 2600);
            }
          }

          prevScoresRef.current = new Map(boardData.map((e) => [e.class_id, e.total_points]));
          setCamp(campData);
          setEntries(boardData);
          setError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : "Failed to load leaderboard");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    fetchBoard();
    const interval = window.setInterval(fetchBoard, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearTimeout(clearTimer);
    };
  }, [id, isInvalidId]);

  if (isInvalidId) return <p>Invalid camp ID.</p>;
  if (loading) return <SubpageSkeleton />;
  if (error) return <p>Error: {error}</p>;
  if (!camp) return <p>Camp not found.</p>;

  const allLabels = Array.from(
    new Set(entries.flatMap((e) => e.breakdown.map((b) => b.label))),
  ).sort();
  const colorByLabel = new Map(
    allLabels.map((lbl, idx) => [lbl, SEGMENT_COLORS[idx % SEGMENT_COLORS.length]]),
  );
  const hasMultipleCategories = allLabels.length > 1;

  const maxPoints = Math.max(
    1,
    ...entries.map((e) => {
      const segSum = e.breakdown.reduce((acc, s) => acc + Math.max(0, s.points), 0);
      return Math.max(0, e.total_points, showSplit ? segSum : 0);
    }),
  );

  return (
    <main>
      <CampNav campId={id} />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "1.25rem",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, overflowWrap: "anywhere" }}>{camp.name} — Leaderboard</h1>
          <p className="muted" style={{ fontSize: "0.875rem", marginTop: "4px" }}>
            Auto-refreshes every 5s
          </p>
        </div>
        {hasMultipleCategories && (
          <button type="button" className="btn-compact" onClick={() => setShowSplit((s) => !s)}>
            {showSplit ? "Show Solid Totals" : "Show Station/Activity Split"}
          </button>
        )}
      </div>

      <section>
        {showSplit && hasMultipleCategories && (
          <div
            style={{
              display: "flex",
              gap: "1rem",
              flexWrap: "wrap",
              marginBottom: "1.25rem",
              fontSize: "0.9rem",
            }}
          >
            {allLabels.map((lbl) => (
              <span key={lbl} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <span
                  style={{
                    width: "12px",
                    height: "12px",
                    borderRadius: "3px",
                    backgroundColor: colorByLabel.get(lbl),
                    display: "inline-block",
                    flexShrink: 0,
                  }}
                />
                {lbl}
              </span>
            ))}
          </div>
        )}

        {entries.length === 0 ? (
          <p className="muted">No classes yet.</p>
        ) : (
          <div
            role="img"
            aria-label="Class points leaderboard bar chart"
            style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
          >
            {entries.map((entry, idx) => {
              const segments = getBarSegments(entry, idx, showSplit && hasMultipleCategories, colorByLabel);
              const change = deltas[entry.class_id];

              return (
                <div key={entry.class_id}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      gap: "0.75rem",
                      flexWrap: "wrap",
                      marginBottom: "0.4rem",
                      fontSize: "1.1rem",
                    }}
                  >
                    <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                      <strong>#{idx + 1}</strong> {entry.class_name}
                    </span>
                    <span style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                      {change && (
                        <span
                          key={change.pulseId}
                          className="leaderboard-delta-pill"
                          style={{
                            fontSize: "0.92rem",
                            fontWeight: 700,
                            color: change.diff > 0 ? "var(--success)" : "var(--danger)",
                          }}
                        >
                          {change.diff > 0 ? `+${numFmt.format(change.diff)}` : numFmt.format(change.diff)}
                        </span>
                      )}
                      <strong>
                        {numFmt.format(entry.total_points)} {Math.abs(entry.total_points) === 1 ? "pt" : "pts"}
                      </strong>
                    </span>
                  </div>

                  <div
                    key={change ? `bar-${change.pulseId}` : "bar-static"}
                    className={change ? "leaderboard-bar-changed" : undefined}
                    style={{
                      width: "100%",
                      height: "32px",
                      backgroundColor: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-sm)",
                      overflow: "hidden",
                      display: "flex",
                    }}
                  >
                    {segments.map((seg) => {
                      const widthPct = (seg.value / maxPoints) * 100;
                      return (
                        <div
                          key={seg.key}
                          title={`${seg.label}: ${numFmt.format(seg.value)} pts`}
                          style={{
                            width: `${widthPct}%`,
                            height: "100%",
                            backgroundColor: seg.color,
                            borderRight: segments.length > 1 ? "1px solid rgba(255,255,255,0.4)" : undefined,
                            transition: "width 650ms cubic-bezier(0.22, 1, 0.36, 1)",
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
