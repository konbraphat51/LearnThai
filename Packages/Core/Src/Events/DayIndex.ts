/**
 * Calendar-day arithmetic on local ISO timestamps (the learner's own day boundaries).
 * @packageDocumentation
 */

const MS_PER_DAY = 86400000;

/** Day index (days since epoch) of the local date written in an ISO timestamp. */
export function toDayIndex(timestamp: string): number {
  const [year, month, day] = timestamp.slice(0, 10).split('-').map(Number);
  return Math.floor(Date.UTC(year as number, (month as number) - 1, day as number) / MS_PER_DAY);
}

/** Formats a Date as an ISO timestamp with the given local offset in minutes (e.g. +540 for JST). */
export function formatLocalTimestamp(date: Date, offsetMinutes: number): string {
  const shifted = new Date(date.getTime() + offsetMinutes * 60000);
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absolute = Math.abs(offsetMinutes);
  const offset = `${sign}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(absolute % 60).padStart(2, '0')}`;
  return `${shifted.toISOString().slice(0, 19)}${offset}`;
}
