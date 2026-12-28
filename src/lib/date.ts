/**
 * Calendar helpers. Project dates are plain calendar days (YYYY-MM-DD), so all
 * arithmetic happens in UTC to stay immune to daylight-saving shifts.
 */

export const INITIAL_TODAY = "2026-12-28";

const DAY_MS = 86_400_000;

const WEEKDAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] as const;
const WEEKDAYS_LONG = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;
const MONTHS_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function toISO(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidISO(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO_RE.exec(value);
  if (!match) return false;
  const date = parseISO(value);
  return toISO(date) === value;
}

/** Today's local calendar date, independent of the build/server timezone. */
export function localTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(iso: string, amount: number): string {
  return toISO(new Date(parseISO(iso).getTime() + amount * DAY_MS));
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function diffDays(from: string, to: string): number {
  return Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / DAY_MS);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(iso: string): number {
  return (parseISO(iso).getUTCDay() + 6) % 7;
}

export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export function endOfWeek(iso: string): string {
  return addDays(startOfWeek(iso), 6);
}

export function isWeekend(iso: string): boolean {
  return weekdayIndex(iso) >= 5;
}

export function minISO(a: string, b: string): string {
  return a <= b ? a : b;
}

export function maxISO(a: string, b: string): string {
  return a >= b ? a : b;
}

export function weekdayShort(iso: string): string {
  return WEEKDAYS_SHORT[parseISO(iso).getUTCDay()];
}

export function weekdayLong(iso: string): string {
  return WEEKDAYS_LONG[parseISO(iso).getUTCDay()];
}

export function dayNumber(iso: string): number {
  return parseISO(iso).getUTCDate();
}

/** e.g. "28 Des" */
export function formatShort(iso: string): string {
  const date = parseISO(iso);
  return `${date.getUTCDate()} ${MONTHS_SHORT[date.getUTCMonth()]}`;
}

/** e.g. "28 Des 2026" */
export function formatMedium(iso: string): string {
  const date = parseISO(iso);
  return `${date.getUTCDate()} ${MONTHS_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** e.g. "Senin, 28 Desember 2026" */
export function formatLong(iso: string): string {
  const date = parseISO(iso);
  return `${weekdayLong(iso)}, ${date.getUTCDate()} ${MONTHS_LONG[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** Compact range for tight task rows: "7–11 Des" or "28 Des – 5 Jan". */
export function formatRange(start: string, end: string): string {
  if (start === end) return formatShort(start);
  const startDate = parseISO(start);
  const endDate = parseISO(end);
  if (
    startDate.getUTCFullYear() === endDate.getUTCFullYear() &&
    startDate.getUTCMonth() === endDate.getUTCMonth()
  ) {
    return `${startDate.getUTCDate()}–${endDate.getUTCDate()} ${MONTHS_SHORT[endDate.getUTCMonth()]}`;
  }
  return `${formatShort(start)} – ${formatShort(end)}`;
}

export function monthShortUpper(iso: string): string {
  const date = parseISO(iso);
  return `${MONTHS_SHORT[date.getUTCMonth()].toUpperCase()} ${date.getUTCFullYear()}`;
}

/** Inclusive list of ISO days from `start` to `end`. */
export function enumerateDays(start: string, end: string): string[] {
  const total = diffDays(start, end);
  const days: string[] = [];
  for (let index = 0; index <= total; index += 1) {
    days.push(addDays(start, index));
  }
  return days;
}
