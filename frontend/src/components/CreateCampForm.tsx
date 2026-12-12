import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { createCamp } from "../api/client";
import { formatDate } from "../dates";
import type { Camp } from "../types";
import { DateRangePicker, type DateRangeChange, type DateRangeValue } from "./DateRangePicker";

interface Props {
  onCreated: (camp: Camp) => void;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function CreateCampForm({ onCreated }: Props) {
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [range, setRange] = useState<DateRangeValue>({ startDate: null, endDate: null });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pickerWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (pickerWrapRef.current && !pickerWrapRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setPickerOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [pickerOpen]);

  function handleRangeChange(next: DateRangeChange) {
    setRange({ startDate: next.startDate, endDate: next.endDate });
    if (next.startDate && next.endDate) {
      setError(null);
      setPickerOpen(false);
    }
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!range.startDate || !range.endDate) {
      setError("Select start and end dates.");
      setPickerOpen(true);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const camp = await createCamp({
        name,
        join_code: joinCode,
        start_date: toIsoDate(range.startDate),
        end_date: toIsoDate(range.endDate),
      });
      onCreated(camp);
      setName("");
      setJoinCode("");
      setRange({ startDate: null, endDate: null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create camp");
    } finally {
      setSubmitting(false);
    }
  }

  const startLabel = range.startDate ? formatDate(toIsoDate(range.startDate)) : "Add date";
  const endLabel = range.endDate ? formatDate(toIsoDate(range.endDate)) : "Add date";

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

      <div className="drp-trigger-wrap" ref={pickerWrapRef}>
        <button
          type="button"
          className="drp-trigger"
          aria-expanded={pickerOpen}
          aria-haspopup="dialog"
          onClick={() => setPickerOpen((v) => !v)}
        >
          <span className="drp-trigger-cell">
            <span className="drp-trigger-label">Start date</span>
            <span className={range.startDate ? "drp-trigger-value" : "drp-trigger-value placeholder"}>
              {startLabel}
            </span>
          </span>
          <span className="drp-trigger-divider" aria-hidden="true" />
          <span className="drp-trigger-cell">
            <span className="drp-trigger-label">End date</span>
            <span className={range.endDate ? "drp-trigger-value" : "drp-trigger-value placeholder"}>
              {endLabel}
            </span>
          </span>
        </button>

        {pickerOpen && (
          <div className="drp-popover" role="dialog" aria-label="Select camp dates">
            <DateRangePicker value={range} onChange={handleRangeChange} minNights={1} />
          </div>
        )}
      </div>

      <button type="submit" disabled={submitting} style={{ marginTop: "0.2rem" }}>
        {submitting ? "Creating..." : "Create Camp"}
      </button>
      {error && <p style={{ color: "var(--danger)", margin: 0 }}>{error}</p>}
    </form>
  );
}
