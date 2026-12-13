import { useState, type SubmitEvent } from "react";
import { createCamp } from "../api/client";
import type { Camp } from "../types";
import { DateRangeField } from "./DateRangeField";

interface Props {
  onCreated: (camp: Camp) => void;
}

export function CreateCampForm({ onCreated }: Props) {
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [includeWeekends, setIncludeWeekends] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!startDate || !endDate) {
      setError("Select start and end dates.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const camp = await createCamp({
        name,
        join_code: joinCode,
        start_date: startDate,
        end_date: endDate,
        include_weekends: includeWeekends,
      });
      onCreated(camp);
      setName("");
      setJoinCode("");
      setStartDate("");
      setEndDate("");
      setIncludeWeekends(true);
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
        maxLength={120}
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        placeholder="Join code"
        maxLength={64}
        value={joinCode}
        onChange={(e) => setJoinCode(e.target.value)}
        required
      />

      <DateRangeField
        startDate={startDate}
        endDate={endDate}
        includeWeekends={includeWeekends}
        onChange={(s, e) => {
          setStartDate(s);
          setEndDate(e);
          if (s && e) setError(null);
        }}
      />

      <label
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          fontSize: "0.875rem",
          color: "var(--text-muted)",
          cursor: "pointer",
        }}
      >
        <input
          type="checkbox"
          checked={includeWeekends}
          style={{ minHeight: "auto", width: "16px", height: "16px", margin: 0 }}
          onChange={(e) => setIncludeWeekends(e.target.checked)}
        />
        <span>Include weekends</span>
      </label>

      <button type="submit" disabled={submitting} style={{ marginTop: "0.2rem" }}>
        {submitting ? "Creating..." : "Create Camp"}
      </button>
      {error && <p style={{ color: "var(--danger)", margin: 0 }}>{error}</p>}
    </form>
  );
}
