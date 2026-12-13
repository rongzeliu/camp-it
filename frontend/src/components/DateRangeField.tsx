import { useEffect, useMemo, useRef, useState } from "react";
import { formatDate } from "../dates";
import { DateRangePicker, type DateRangeChange, type DateRangeValue } from "./DateRangePicker";

interface Props {
  startDate: string;
  endDate: string;
  onChange: (startDate: string, endDate: string) => void;
  minDays?: number;
  includeWeekends?: boolean;
  align?: "left" | "right";
}

function parseIso(iso: string): Date | null {
  if (!iso) return null;
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function toIso(d: Date | null): string {
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function DateRangeField({
  startDate,
  endDate,
  onChange,
  minDays = 1,
  includeWeekends = true,
  align = "right",
}: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const range: DateRangeValue = useMemo(
    () => ({
      startDate: parseIso(startDate),
      endDate: parseIso(endDate),
    }),
    [startDate, endDate],
  );

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleRangeChange(next: DateRangeChange) {
    const nextStart = toIso(next.startDate);
    const nextEnd = toIso(next.endDate);
    onChange(nextStart, nextEnd);
    if (next.startDate && next.endDate) {
      setOpen(false);
    }
  }

  return (
    <div className="drp-trigger-wrap" ref={wrapRef} style={{ flex: "1 1 260px", minWidth: 0 }}>
      <button
        type="button"
        className="drp-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="drp-trigger-cell">
          <span className="drp-trigger-label">Start date</span>
          <span className={startDate ? "drp-trigger-value" : "drp-trigger-value placeholder"}>
            {startDate ? formatDate(startDate) : "Add date"}
          </span>
        </span>
        <span className="drp-trigger-divider" aria-hidden="true" />
        <span className="drp-trigger-cell">
          <span className="drp-trigger-label">End date</span>
          <span className={endDate ? "drp-trigger-value" : "drp-trigger-value placeholder"}>
            {endDate ? formatDate(endDate) : "Add date"}
          </span>
        </span>
      </button>

      {open && (
        <div
          className="drp-popover"
          role="dialog"
          aria-label="Select camp dates"
          style={align === "left" ? { left: 0, right: "auto" } : undefined}
        >
          <DateRangePicker
            value={range}
            onChange={handleRangeChange}
            minDays={minDays}
            includeWeekends={includeWeekends}
          />
        </div>
      )}
    </div>
  );
}
