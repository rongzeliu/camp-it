function parseLocalDate(isoDate: string): Date | null {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

const fullDateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const monthDayFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

export function formatDate(isoDate: string): string {
  const d = parseLocalDate(isoDate);
  if (!d) return isoDate;
  return fullDateFmt.format(d);
}

export function formatDateRange(startIso: string, endIso: string): string {
  const start = parseLocalDate(startIso);
  const end = parseLocalDate(endIso);
  if (!start || !end) return `${startIso} – ${endIso}`;

  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  const sameDay = sameMonth && start.getDate() === end.getDate();

  if (sameDay) {
    return fullDateFmt.format(start);
  }
  if (sameMonth) {
    return `${monthDayFmt.format(start)} – ${end.getDate()}, ${start.getFullYear()}`;
  }
  if (sameYear) {
    return `${monthDayFmt.format(start)} – ${monthDayFmt.format(end)}, ${start.getFullYear()}`;
  }
  return `${fullDateFmt.format(start)} – ${fullDateFmt.format(end)}`;
}
