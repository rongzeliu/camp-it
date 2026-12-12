import { useEffect, useState, type SubmitEvent } from "react";
import { Link } from "react-router-dom";
import { createCalendar, listCalendars } from "../api/client";
import type { Calendar } from "../types";

interface Props {
  campId: number;
}

export function CalendarsSection({ campId }: Props) {
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [name, setName] = useState("");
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

  return (
    <section style={{ marginTop: "2rem" }}>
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
      {error && <p style={{ color: "red" }}>{error}</p>}
      {calendars.length === 0 ? (
        <p>No calendars yet.</p>
      ) : (
        <ul>
          {calendars.map((cal) => (
            <li key={cal.id}>
              <Link to={`/camps/${campId}/calendars/${cal.id}`}>{cal.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
