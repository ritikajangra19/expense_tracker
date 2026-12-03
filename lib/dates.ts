/** Today as YYYY-MM-DD in Indian time, whatever timezone the server uses. */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) && value >= "2000-01-01";
}

export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= "2000-01";
}

export function addMonths(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

/** "2026-12" -> "December 2026". Use this wherever there is room. */
export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

/** "2026-12-03" -> "3 December 2026", or "Thu, 3 December 2026" with the weekday. Never show raw dates. */
export function dateLabel(date: string, withWeekday = false): string {
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
    ...(withWeekday && { weekday: "short" }),
  };
  return new Intl.DateTimeFormat("en-IN", options).format(new Date(`${date}T00:00:00Z`));
}

/** Short label for tight spaces like chart axes: "Dec", or "Jan 2027" when the year changes. */
export function monthShortLabel(month: string, showYear = false): string {
  const options: Intl.DateTimeFormatOptions = { month: "short", timeZone: "UTC", ...(showYear && { year: "numeric" }) };
  return new Intl.DateTimeFormat("en-IN", options).format(new Date(`${month}-01T00:00:00Z`));
}
