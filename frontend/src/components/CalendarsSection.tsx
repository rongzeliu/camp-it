import { useEffect, useState, type SubmitEvent } from "react";
import { Link } from "react-router-dom";
import {
  createCalendar,
  deleteCalendar,
  listCalendars,
  updateCalendar,
} from "../api/client";
import type { Calendar } from "../types";

interface Props {
  campId: number;
}

function formatHHMM(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function CalendarsSection({ campId }: Props) {
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [name, setName] = useState("");
  const [dayStartTime, setDayStartTime] = useState("08:30");
  const [dayEndTime, setDayEndTime] = useState("16:30");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listCalendars(campId)
      .then((data) => setCalendars(data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load calendars"));
  }, [campId]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      const created = await createCalendar(campId, {
        name,
        day_start_time: dayStartTime,
        day_end_time: dayEndTime,
      });
      setCalendars((prev) => [...prev, created]);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create calendar");
    }
  }

  async function handleSaveEdit(e: SubmitEvent<HTMLFormElement>, calendarId: number) {
    e.preventDefault();
    setError(null);
    try {
      const updated = await updateCalendar(campId, calendarId, { name: editName });
      setCalendars((prev) => prev.map((c) => (c.id === calendarId ? updated : c)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename calendar");
    }
  }

  async function handleDelete(calendarId: number) {
    setError(null);
    try {
      await deleteCalendar(campId, calendarId);
      setCalendars((prev) => prev.filter((c) => c.id !== calendarId));
      if (editingId === calendarId) setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete calendar");
    }
  }

  return (
    <section>
      <h2>Calendars</h2>
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginBottom: "12px" }}>
        <input
          placeholder="Calendar name"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap", fontSize: "0.875rem", color: "var(--text-muted)" }}>
          <span>Hours</span>
          <input
            type="time"
            aria-label="Daily start time"
            value={dayStartTime}
            onChange={(e) => setDayStartTime(e.target.value)}
            required
          />
          <span>to</span>
          <input
            type="time"
            aria-label="Daily end time"
            value={dayEndTime}
            onChange={(e) => setDayEndTime(e.target.value)}
            required
          />
        </label>
        <button type="submit">Add Calendar</button>
      </form>
      {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      {calendars.length === 0 ? (
        <p className="muted">No calendars yet.</p>
      ) : (
        <ul>
          {calendars.map((cal) => (
            <li key={cal.id} className="list-row">
              {editingId === cal.id ? (
                <form
                  onSubmit={(e) => handleSaveEdit(e, cal.id)}
                  style={{ display: "flex", gap: "0.5rem", alignItems: "center", width: "100%" }}
                >
                  <input
                    aria-label="Rename calendar"
                    maxLength={120}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn-compact">Save</button>
                  <button type="button" className="btn-compact" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <div className="list-row-main">
                    <Link to={`/camps/${campId}/calendars/${cal.id}`}>{cal.name}</Link>
                    <span className="muted" style={{ marginLeft: "8px", fontSize: "0.85rem" }}>
                      {formatHHMM(cal.day_start_time)} – {formatHHMM(cal.day_end_time)}
                    </span>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-compact"
                      onClick={() => {
                        setEditingId(cal.id);
                        setEditName(cal.name);
                      }}
                    >
                      Rename
                    </button>
                    <button type="button" className="btn-compact btn-ghost" onClick={() => handleDelete(cal.id)}>
                      Delete
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
