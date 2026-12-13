import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface DateRangeValue {
  startDate: Date | null;
  endDate: Date | null;
}

export interface DateRangeChange extends DateRangeValue {
  days: number;
}

export interface DateRangePickerProps {
  value?: DateRangeValue;
  defaultValue?: DateRangeValue;
  onChange?: (range: DateRangeChange) => void;
  minDate?: Date;
  maxDate?: Date;
  disabledDates?: Date[] | ((date: Date) => boolean);
  minDays?: number;
  maxDays?: number;
  includeWeekends?: boolean;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MS_PER_DAY = 86_400_000;

const monthYearFmt = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

const shortDateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

const fullAriaFmt = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

function addMonths(d: Date, months: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + months, 1);
}

function diffDays(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / MS_PER_DAY);
}

function isWeekend(d: Date): boolean {
  const dow = d.getDay();
  return dow === 0 || dow === 6;
}

function countActiveDays(a: Date, b: Date, includeWeekends: boolean): number {
  const start = a.getTime() <= b.getTime() ? startOfDay(a) : startOfDay(b);
  const end = a.getTime() <= b.getTime() ? startOfDay(b) : startOfDay(a);
  if (includeWeekends) {
    return diffDays(start, end) + 1;
  }
  let count = 0;
  const total = diffDays(start, end);
  for (let i = 0; i <= total; i++) {
    if (!isWeekend(addDays(start, i))) count += 1;
  }
  return count;
}

function isSameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildMonthGrid(year: number, month: number): (Date | null)[][] {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks: (Date | null)[][] = [];
  let currentWeek: (Date | null)[] = Array(firstDayOfWeek).fill(null);

  for (let day = 1; day <= daysInMonth; day++) {
    currentWeek.push(new Date(year, month, day));
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }
  while (weeks.length < 6) {
    weeks.push(Array(7).fill(null));
  }
  return weeks;
}

export function DateRangePicker({
  value,
  defaultValue,
  onChange,
  minDate,
  maxDate,
  disabledDates,
  minDays = 1,
  maxDays,
  includeWeekends = true,
}: DateRangePickerProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<DateRangeValue>(() => ({
    startDate: defaultValue?.startDate ? startOfDay(defaultValue.startDate) : null,
    endDate: defaultValue?.endDate ? startOfDay(defaultValue.endDate) : null,
  }));

  const currentRange: DateRangeValue = useMemo(
    () =>
      isControlled
        ? {
            startDate: value.startDate ? startOfDay(value.startDate) : null,
            endDate: value.endDate ? startOfDay(value.endDate) : null,
          }
        : internalValue,
    [isControlled, value, internalValue],
  );

  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const base = currentRange.startDate ?? minDate ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const [isDragging, setIsDragging] = useState(false);
  const [dragAnchor, setDragAnchor] = useState<Date | null>(null);
  const [dragMoved, setDragMoved] = useState(false);
  const [hadOpenStart, setHadOpenStart] = useState(false);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [focusedDate, setFocusedDate] = useState<Date>(
    () => currentRange.startDate ?? startOfDay(new Date()),
  );

  const dragStateRef = useRef({
    isDragging: false,
    dragAnchor: null as Date | null,
    dragMoved: false,
    hoverDate: null as Date | null,
    hadOpenStart: false,
  });

  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const disabledSet = useMemo(() => {
    if (!Array.isArray(disabledDates)) return null;
    return new Set(disabledDates.map((d) => dateKey(startOfDay(d))));
  }, [disabledDates]);

  const minBound = useMemo(() => (minDate ? startOfDay(minDate) : null), [minDate]);
  const maxBound = useMemo(() => (maxDate ? startOfDay(maxDate) : null), [maxDate]);

  const isDateDisabled = useCallback(
    (date: Date): boolean => {
      const d = startOfDay(date);
      if (minBound && d.getTime() < minBound.getTime()) return true;
      if (maxBound && d.getTime() > maxBound.getTime()) return true;
      if (disabledSet && disabledSet.has(dateKey(d))) return true;
      if (typeof disabledDates === "function" && disabledDates(d)) return true;
      return false;
    },
    [minBound, maxBound, disabledSet, disabledDates],
  );

  const clampTargetAcrossDisabled = useCallback(
    (anchor: Date, target: Date): Date => {
      const step = target.getTime() >= anchor.getTime() ? 1 : -1;
      const totalSteps = Math.abs(diffDays(anchor, target));
      let lastValid = anchor;
      for (let i = 1; i <= totalSteps; i++) {
        const candidate = addDays(anchor, i * step);
        if (isDateDisabled(candidate)) {
          break;
        }
        lastValid = candidate;
      }
      return lastValid;
    },
    [isDateDisabled],
  );

  const emitRange = useCallback(
    (startDate: Date | null, endDate: Date | null) => {
      const next: DateRangeValue = { startDate, endDate };
      if (!isControlled) {
        setInternalValue(next);
      }
      const days = startDate && endDate ? countActiveDays(startDate, endDate, includeWeekends) : 0;
      onChange?.({ startDate, endDate, days });
    },
    [isControlled, onChange, includeWeekends],
  );

  const computeOrderedRange = useCallback(
    (a: Date, b: Date): { start: Date; end: Date; days: number } => {
      const clamped = clampTargetAcrossDisabled(a, b);
      if (clamped.getTime() < a.getTime()) {
        return { start: clamped, end: a, days: countActiveDays(clamped, a, includeWeekends) };
      }
      return { start: a, end: clamped, days: countActiveDays(a, clamped, includeWeekends) };
    },
    [clampTargetAcrossDisabled, includeWeekends],
  );

  const getLimitViolation = useCallback(
    (days: number): string | null => {
      if (days < minDays) {
        return `Minimum length is ${minDays} ${minDays === 1 ? "day" : "days"}`;
      }
      if (maxDays !== undefined && days > maxDays) {
        return `Maximum length is ${maxDays} ${maxDays === 1 ? "day" : "days"}`;
      }
      return null;
    },
    [minDays, maxDays],
  );

  // Sync ref for global pointerup listener
  useEffect(() => {
    dragStateRef.current.isDragging = isDragging;
    dragStateRef.current.dragAnchor = dragAnchor;
    dragStateRef.current.dragMoved = dragMoved;
    dragStateRef.current.hoverDate = hoverDate;
    dragStateRef.current.hadOpenStart = hadOpenStart;
  }, [isDragging, dragAnchor, dragMoved, hoverDate, hadOpenStart]);

  useEffect(() => {
    if (!isDragging) return;

    function handleWindowPointerUp() {
      const state = dragStateRef.current;
      if (!state.isDragging || !state.dragAnchor) return;

      const anchor = state.dragAnchor;
      const target = state.hoverDate ?? anchor;

      setIsDragging(false);
      setDragAnchor(null);
      setDragMoved(false);

      if (state.dragMoved && !isSameDay(anchor, target)) {
        const { start, end, days } = computeOrderedRange(anchor, target);
        if (!getLimitViolation(days)) {
          emitRange(start, end);
        } else {
          emitRange(anchor, null);
        }
        return;
      }

      // Single click release (no drag across cells)
      if (state.hadOpenStart && currentRange.startDate && !currentRange.endDate) {
        if (isSameDay(currentRange.startDate, anchor)) {
          if (minDays <= 1) {
            emitRange(anchor, anchor);
          } else {
            emitRange(anchor, null);
          }
          return;
        }
        const { start, end, days } = computeOrderedRange(currentRange.startDate, anchor);
        if (!getLimitViolation(days)) {
          emitRange(start, end);
        } else {
          emitRange(anchor, null);
        }
      } else {
        emitRange(anchor, null);
      }
    }

    window.addEventListener("pointerup", handleWindowPointerUp);
    window.addEventListener("pointercancel", handleWindowPointerUp);
    return () => {
      window.removeEventListener("pointerup", handleWindowPointerUp);
      window.removeEventListener("pointercancel", handleWindowPointerUp);
    };
  }, [
    isDragging,
    currentRange.startDate,
    currentRange.endDate,
    computeOrderedRange,
    getLimitViolation,
    emitRange,
    minDays,
  ]);

  function handleDayPointerDown(date: Date, e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 || isDateDisabled(date) || (!includeWeekends && isWeekend(date))) return;
    e.preventDefault();
    const openStart = Boolean(currentRange.startDate && !currentRange.endDate);
    setHadOpenStart(openStart);
    dragStateRef.current.hadOpenStart = openStart;
    setFocusedDate(date);
    setDragAnchor(date);
    setHoverDate(date);
    setDragMoved(false);
    setIsDragging(true);

    if (!openStart) {
      emitRange(date, null);
    }
  }

  function handleDayPointerEnter(date: Date) {
    if (isDateDisabled(date) && !isDragging) return;
    if (isDragging && dragAnchor) {
      const clamped = clampTargetAcrossDisabled(dragAnchor, date);
      if (!isSameDay(clamped, dragAnchor)) {
        setDragMoved(true);
      }
      setHoverDate(clamped);
    } else if (currentRange.startDate && !currentRange.endDate) {
      setHoverDate(clampTargetAcrossDisabled(currentRange.startDate, date));
    } else {
      setHoverDate(date);
    }
  }

  function handleKeyboardSelect(date: Date) {
    if (isDateDisabled(date) || (!includeWeekends && isWeekend(date))) return;
    if (!currentRange.startDate || currentRange.endDate) {
      emitRange(date, null);
      return;
    }
    const { start, end, days } = computeOrderedRange(currentRange.startDate, date);
    if (!getLimitViolation(days)) {
      emitRange(start, end);
    } else {
      emitRange(date, null);
    }
  }

  function handleDayKeyDown(date: Date, e: React.KeyboardEvent<HTMLButtonElement>) {
    let next: Date | null = null;
    if (e.key === "ArrowLeft") next = addDays(date, -1);
    else if (e.key === "ArrowRight") next = addDays(date, 1);
    else if (e.key === "ArrowUp") next = addDays(date, -7);
    else if (e.key === "ArrowDown") next = addDays(date, 7);
    else if (e.key === "PageUp") next = addMonths(date, -1);
    else if (e.key === "PageDown") next = addMonths(date, 1);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleKeyboardSelect(date);
      return;
    }

    if (!next) return;
    e.preventDefault();
    setFocusedDate(next);
    setHoverDate(next);

    // Ensure focused month is visible
    const leftStart = viewMonth.getTime();
    const rightEnd = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 2, 0).getTime();
    if (next.getTime() < leftStart) {
      setViewMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    } else if (next.getTime() > rightEnd) {
      setViewMonth(new Date(next.getFullYear(), next.getMonth() - 1, 1));
    }

    requestAnimationFrame(() => {
      cellRefs.current.get(dateKey(next!))?.focus();
    });
  }

  // Compute active display range (committed vs live drag/hover preview)
  const displayState = useMemo(() => {
    if (isDragging && dragAnchor) {
      const target = hoverDate ?? dragAnchor;
      if (dragMoved && !isSameDay(dragAnchor, target)) {
        const { start, end, days } = computeOrderedRange(dragAnchor, target);
        return {
          start,
          end,
          days,
          isPreview: true,
          violation: getLimitViolation(days),
        };
      }
      if (hadOpenStart && currentRange.startDate && !currentRange.endDate) {
        const { start, end, days } = computeOrderedRange(currentRange.startDate, dragAnchor);
        return {
          start,
          end,
          days,
          isPreview: true,
          violation: getLimitViolation(days),
        };
      }
      return { start: dragAnchor, end: null, days: 0, isPreview: true, violation: null };
    }

    if (currentRange.startDate && !currentRange.endDate && hoverDate) {
      if (!isSameDay(currentRange.startDate, hoverDate)) {
        const { start, end, days } = computeOrderedRange(currentRange.startDate, hoverDate);
        return {
          start,
          end,
          days,
          isPreview: true,
          violation: getLimitViolation(days),
        };
      }
      return {
        start: currentRange.startDate,
        end: null,
        days: 0,
        isPreview: false,
        violation: null,
      };
    }

    const days =
      currentRange.startDate && currentRange.endDate
        ? countActiveDays(currentRange.startDate, currentRange.endDate, includeWeekends)
        : 0;
    return {
      start: currentRange.startDate,
      end: currentRange.endDate,
      days,
      isPreview: false,
      violation: null,
    };
  }, [
    isDragging,
    dragAnchor,
    dragMoved,
    hadOpenStart,
    hoverDate,
    currentRange.startDate,
    currentRange.endDate,
    computeOrderedRange,
    getLimitViolation,
    includeWeekends,
  ]);

  const leftMonth = viewMonth;
  const rightMonth = addMonths(viewMonth, 1);

  const renderMonth = (monthDate: Date, isSecond: boolean) => {
    const weeks = buildMonthGrid(monthDate.getFullYear(), monthDate.getMonth());
    const label = monthYearFmt.format(monthDate);

    return (
      <div className={isSecond ? "drp-month drp-month-second" : "drp-month"}>
        <div className="drp-month-header">
          {!isSecond ? (
            <button
              type="button"
              className="drp-nav-btn"
              aria-label="Previous month"
              onClick={() => setViewMonth((m) => addMonths(m, -1))}
            >
              ‹
            </button>
          ) : (
            <span className="drp-nav-spacer" aria-hidden="true" />
          )}

          <div className="drp-month-title">{label}</div>

          {isSecond ? (
            <button
              type="button"
              className="drp-nav-btn"
              aria-label="Next month"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
            >
              ›
            </button>
          ) : (
            <button
              type="button"
              className="drp-nav-btn drp-nav-mobile-next"
              aria-label="Next month"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
            >
              ›
            </button>
          )}
        </div>

        <div className="drp-grid" role="grid" aria-label={label}>
          <div className="drp-row drp-weekdays" role="row">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="drp-weekday" role="columnheader" aria-label={wd}>
                {wd}
              </div>
            ))}
          </div>

          {weeks.map((week, wi) => (
            <div key={wi} className="drp-row" role="row">
              {week.map((day, di) => {
                if (!day) {
                  return <div key={`empty-${wi}-${di}`} className="drp-cell drp-empty" role="gridcell" />;
                }

                const key = dateKey(day);
                const weekendExcluded = !includeWeekends && isWeekend(day);
                const disabled = isDateDisabled(day) || weekendExcluded;
                const isStart = isSameDay(day, displayState.start);
                const isEnd = isSameDay(day, displayState.end);
                const hasSpan = Boolean(
                  displayState.start &&
                    displayState.end &&
                    !isSameDay(displayState.start, displayState.end),
                );
                const inRange = Boolean(
                  !weekendExcluded &&
                    hasSpan &&
                    displayState.start &&
                    displayState.end &&
                    day.getTime() > displayState.start.getTime() &&
                    day.getTime() < displayState.end.getTime(),
                );
                const isToday = isSameDay(day, new Date());
                const isFocused = isSameDay(day, focusedDate);

                const cellClasses = [
                  "drp-cell",
                  hasSpan && isStart ? "drp-range-start" : "",
                  hasSpan && isEnd ? "drp-range-end" : "",
                  inRange ? "drp-in-range" : "",
                  displayState.isPreview && (isStart || isEnd || inRange) ? "drp-preview" : "",
                  displayState.violation && (isStart || isEnd || inRange) ? "drp-invalid" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                const btnClasses = [
                  "drp-day-btn",
                  isStart || isEnd ? "drp-selected" : "",
                  isToday ? "drp-today" : "",
                  disabled ? "drp-disabled" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <div key={key} className={cellClasses} role="gridcell">
                    <button
                      ref={(el) => {
                        if (el) cellRefs.current.set(key, el);
                        else cellRefs.current.delete(key);
                      }}
                      type="button"
                      className={btnClasses}
                      disabled={disabled}
                      aria-disabled={disabled}
                      aria-selected={isStart || isEnd || inRange}
                      aria-label={fullAriaFmt.format(day)}
                      tabIndex={isFocused ? 0 : -1}
                      onPointerDown={(e) => handleDayPointerDown(day, e)}
                      onPointerEnter={() => handleDayPointerEnter(day)}
                      onKeyDown={(e) => handleDayKeyDown(day, e)}
                    >
                      {day.getDate()}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const summaryText = useMemo(() => {
    if (displayState.start && displayState.end) {
      const rangeLabel = isSameDay(displayState.start, displayState.end)
        ? shortDateFmt.format(displayState.start)
        : `${shortDateFmt.format(displayState.start)} – ${shortDateFmt.format(displayState.end)}`;
      const unit = includeWeekends
        ? displayState.days === 1
          ? "day"
          : "days"
        : displayState.days === 1
          ? "weekday"
          : "weekdays";
      return `${rangeLabel} · ${displayState.days} ${unit}`;
    }
    if (displayState.start) {
      return `${shortDateFmt.format(displayState.start)} – Select end date`;
    }
    return "Select start and end dates";
  }, [displayState, includeWeekends]);

  return (
    <div
      className={`drp-root${isDragging ? " drp-dragging" : ""}`}
      onPointerLeave={() => {
        if (!isDragging) setHoverDate(null);
      }}
    >
      <div className="drp-months">
        {renderMonth(leftMonth, false)}
        {renderMonth(rightMonth, true)}
      </div>

      <div className="drp-footer">
        <div className="drp-summary">
          <span className={displayState.violation ? "drp-summary-error" : "drp-summary-text"}>
            {displayState.violation ?? summaryText}
          </span>
        </div>
        <button
          type="button"
          className="btn-compact btn-ghost"
          disabled={!currentRange.startDate && !currentRange.endDate}
          onClick={() => {
            setHoverDate(null);
            emitRange(null, null);
          }}
        >
          Clear dates
        </button>
      </div>
    </div>
  );
}
