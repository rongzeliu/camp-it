import { useState, type SubmitEvent } from "react";
import { createCamp } from "../api/client";
import type { Camp } from "../types";

interface Props {
  onCreated: (camp: Camp) => void;
}

export function CreateCampForm({ onCreated }: Props) {
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const camp = await createCamp({
        name,
        join_code: joinCode,
        start_date: startDate,
        end_date: endDate,
      });
      onCreated(camp);
      setName("");
      setJoinCode("");
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create camp");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form-stack">
      <input
        placeholder="Camp name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        placeholder="Join code"
        value={joinCode}
        onChange={(e) => setJoinCode(e.target.value)}
        required
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "0.55rem" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.82rem", color: "var(--text-muted)" }}>
          <span>Start date</span>
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.82rem", color: "var(--text-muted)" }}>
          <span>End date</span>
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </label>
      </div>
      <button type="submit" disabled={submitting} style={{ marginTop: "0.2rem" }}>
        {submitting ? "Creating..." : "Create Camp"}
      </button>
      {error && <p style={{ color: "var(--danger)", margin: 0 }}>{error}</p>}
    </form>
  );
}
