export type Period = { id?: string; start: string; finish: string | null };
export const shift = (s: string, n: number) =>
  new Date(Date.parse(s) + 86400000 * n).toISOString().slice(0, 10);
export const days = (a: string, b: string) =>
  Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
export const label = (s: string) =>
  new Date(s).toLocaleDateString("ru-RU", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export type Tracking = {
  today: string;
  enabled: boolean;
  revision: number;
  cycleDays: number | null;
  remind: boolean;
  hasPeriods: boolean;
};
export function forecast(
  list: Period[],
  today: string,
  average?: number | null,
) {
  const last = list[0];
  if (!last) return null;
  const gaps = list
    .slice(1, 7)
    .map((p, i) => days(list[i].start, p.start))
    .sort((a, b) => a - b);
  const n = gaps.length;
  // Personal estimate until three complete intervals. Don't extrapolate skipped entries.
  if (n && (gaps[0] < 2 || gaps[n - 1] - gaps[0] > 7)) return null;
  const duration =
    n < 3
      ? average
      : Math.round(
          (gaps[Math.floor((n - 1) / 2)] + gaps[Math.floor(n / 2)]) / 2,
        );
  if (!duration || duration < 2 || duration > 365) return null;
  const next = shift(last.start, duration);
  if (next < today || (last.finish && last.finish >= next)) return null;
  return next;
}
export function reminderAt(next: string | null, now: Date) {
  if (!next) return null;
  // Same local wall time on the preceding calendar day, including DST changes.
  const at = new Date(shift(next, -1) + "T09:00:00");
  return at.getTime() > now.getTime() ? at : null;
}
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
