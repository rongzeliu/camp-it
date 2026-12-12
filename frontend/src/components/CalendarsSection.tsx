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

export function CalendarsSection({ campId }: Props) {
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [name, setName] = useState("");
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
      const created = await createCalendar(campId, { name });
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
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <input
          placeholder="Calendar name (e.g. Training Week)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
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
                  <Link to={`/camps/${campId}/calendars/${cal.id}`} className="list-row-main">
                    {cal.name}
                  </Link>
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
