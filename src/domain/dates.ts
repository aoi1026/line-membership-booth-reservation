import type { ISODate } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

function parts(d: ISODate): [number, number, number] {
  const [y, m, day] = d.split("-").map(Number);
  return [y, m, day];
}

function fromUTC(t: Date): ISODate {
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Today's date in Japan time, regardless of the machine's time zone. */
export function jstToday(now: Date = new Date()): ISODate {
  return fromUTC(new Date(now.getTime() + 9 * 60 * 60 * 1000));
}

export function addDays(d: ISODate, n: number): ISODate {
  const [y, m, day] = parts(d);
  return fromUTC(new Date(Date.UTC(y, m - 1, day + n)));
}

/** Adds months, clamping to the month's last day (2028-02-29 + 12 months = 2029-02-28). */
export function addMonths(d: ISODate, n: number): ISODate {
  const [y, m, day] = parts(d);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return fromUTC(target);
}

export function diffDays(a: ISODate, b: ISODate): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86_400_000);
}

export const maxDate = (...ds: (ISODate | null | undefined)[]): ISODate | null =>
  ds.filter((d): d is ISODate => !!d).sort().at(-1) ?? null;

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export function formatDate(d: ISODate | null | undefined, withWeekday = false): string {
  if (!d) return "—";
  const [y, m, day] = parts(d);
  const w = WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return `${y}年${m}月${day}日${withWeekday ? `(${w})` : ""}`;
}

export function formatShortDate(d: ISODate): string {
  const [y, m, day] = parts(d);
  const w = WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return `${m}/${day}(${w})`;
}

export function formatDateTime(t: string): string {
  const d = new Date(new Date(t).getTime() + 9 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
