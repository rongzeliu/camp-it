import { useEffect, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  createPointEvent,
  getCamp,
  getLeaderboard,
  listCalendars,
  listClasses,
  listMemberships,
  listPointEvents,
  listTimeBlocks,
} from "../api/client";
import { getCampSession } from "../session";
import type {
  Camp,
  CampClass,
  CampMembership,
  LeaderboardEntry,
  PointEvent,
  TimeBlock,
} from "../types";

export function PointsPage() {
  const { campId } = useParams();
  const id = Number(campId);
  const isInvalidId = !campId || Number.isNaN(id);

  const [camp, setCamp] = useState<Camp | null>(null);
  const [classes, setClasses] = useState<CampClass[]>([]);
  const [memberships, setMemberships] = useState<CampMembership[]>([]);
  const [timeBlocks, setTimeBlocks] = useState<TimeBlock[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [events, setEvents] = useState<PointEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [classId, setClassId] = useState("");
  const [awardedBy, setAwardedBy] = useState(() => {
    const session = getCampSession();
    return session && session.camp_id === id ? String(session.leader_id) : "";
  });
  const [timeBlockId, setTimeBlockId] = useState("");
  const [amount, setAmount] = useState("10");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isInvalidId) return;

    let cancelled = false;
    Promise.all([
      getCamp(id),
      listClasses(id),
      listMemberships(id),
      getLeaderboard(id),
      listPointEvents(id),
      listCalendars(id),
    ])
      .then(async ([campData, classData, memberData, boardData, eventData, calendars]) => {
        const blockLists = await Promise.all(
          calendars.map((cal) => listTimeBlocks(id, cal.id)),
        );
        if (cancelled) return;
        setCamp(campData);
        setClasses(classData);
        setMemberships(memberData);
        setLeaderboard(boardData);
        setEvents(eventData);
        setTimeBlocks(blockLists.flat());
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load points");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isInvalidId]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = Number(amount);
    if (!Number.isInteger(parsedAmount) || parsedAmount === 0) {
      setFormError("Amount must be a non-zero whole number (use negative to deduct).");
      return;
    }

    try {
      const created = await createPointEvent(id, {
        class_id: Number(classId),
        awarded_by: Number(awardedBy),
        time_block_id: timeBlockId ? Number(timeBlockId) : null,
        amount: parsedAmount,
        reason,
      });
      const updatedBoard = await getLeaderboard(id);
      setEvents((prev) => [created, ...prev]);
      setLeaderboard(updatedBoard);
      setTimeBlockId("");
      setAmount("10");
      setReason("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to record points");
    }
  }

  if (isInvalidId) return <p>Invalid camp ID.</p>;
  if (loading) return <p>Loading points...</p>;
  if (error) return <p>Error: {error}</p>;
  if (!camp) return <p>Camp not found.</p>;

  const canAward = classes.length > 0 && memberships.length > 0;

  return (
    <main style={{ padding: "2rem", fontFamily: "system-ui" }}>
      <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
        <Link to={`/camps/${id}`}>← Back to camp</Link>
        <Link to={`/camps/${id}/leaderboard`}>Open Big-Screen Leaderboard ↗</Link>
      </div>
      <h1>{camp.name} — Points</h1>

      <section style={{ marginTop: "1.5rem" }}>
        <h2>Award or Adjust Points</h2>
        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}
        >
          <select
            aria-label="Class"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            disabled={!canAward}
            required
          >
            <option value="">Select class...</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Awarded by"
            value={awardedBy}
            onChange={(e) => setAwardedBy(e.target.value)}
            disabled={!canAward}
            required
          >
            <option value="">Awarded by...</option>
            {memberships.map((m) => (
              <option key={m.leader_id} value={m.leader_id}>
                {m.leader_name} ({m.role})
              </option>
            ))}
          </select>
          <select
            aria-label="Activity or time block"
            value={timeBlockId}
            onChange={(e) => setTimeBlockId(e.target.value)}
            disabled={!canAward}
          >
            <option value="">General (no block)</option>
            {timeBlocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <input
            type="number"
            aria-label="Points amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={!canAward}
            style={{ width: "6rem" }}
            required
          />
          <input
            placeholder="Reason (e.g. Great teamwork at Crafts)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={!canAward}
            required
          />
          <button type="submit" disabled={!canAward}>
            Record Points
          </button>
        </form>
        {!canAward && (
          <p>Add at least one class and one leader in the camp roster before awarding points.</p>
        )}
        {formError && <p style={{ color: "red" }}>{formError}</p>}
      </section>

      <section style={{ marginTop: "2rem" }}>
        <h2>Current Standings</h2>
        {leaderboard.length === 0 ? (
          <p>No classes yet.</p>
        ) : (
          <ol>
            {leaderboard.map((entry) => (
              <li key={entry.class_id} style={{ marginBottom: "0.35rem" }}>
                <strong>{entry.class_name}</strong>: {entry.total_points} pts
              </li>
            ))}
          </ol>
        )}
      </section>

      <section style={{ marginTop: "2rem" }}>
        <h2>Points Ledger</h2>
        {events.length === 0 ? (
          <p>No point events yet.</p>
        ) : (
          <ul>
            {events.map((ev) => (
              <li key={ev.id} style={{ marginBottom: "0.4rem" }}>
                <strong>{ev.class_name}</strong>{" "}
                <span style={{ color: ev.amount > 0 ? "green" : "crimson", fontWeight: "bold" }}>
                  {ev.amount > 0 ? `+${ev.amount}` : ev.amount}
                </span>{" "}
                — {ev.reason} (by {ev.awarded_by_name},{" "}
                {new Date(ev.created_at).toLocaleString([], {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
                )
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
