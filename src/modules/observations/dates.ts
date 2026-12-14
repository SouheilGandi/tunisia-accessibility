/**
 * Observations and confirmations carry a calendar date ("2026-03-14"), not a
 * timestamp: a contributor remembers the day they were there, not the minute.
 * The pilot runs in Greater Tunis, so "today" is the date in Tunis.
 */
export type IsoDate = string;

const pattern = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: string): value is IsoDate {
  const match = pattern.exec(value);
  if (!match) return false;
  const date = startOfDate(value);
  // Rejects dates such as 2026-02-30 that Date would roll over.
  return date.getUTCMonth() + 1 === Number(match[2]) && date.getUTCDate() === Number(match[3]);
}

/** Midnight UTC on that calendar date, for arithmetic and formatting. */
export function startOfDate(date: IsoDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

export function todayInTunis(now: Date = new Date()): IsoDate {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Tunis",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** The later of two dates (ISO dates sort chronologically as strings). */
export function laterDate(a: IsoDate, b: IsoDate): IsoDate {
  return a >= b ? a : b;
}
