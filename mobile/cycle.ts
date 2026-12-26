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
export function forecast(list: Period[], today: string) {
  const gaps = list
    .slice(1, 7)
    .map((p, i) => days(list[i].start, p.start))
    .sort((a, b) => a - b);
  if (gaps.length < 3) return null;
  const n = gaps.length;
  const median = Math.round(
    (gaps[Math.floor((n - 1) / 2)] + gaps[Math.floor(n / 2)]) / 2,
  );
  if (gaps[n - 1] - gaps[0] > 7 || shift(list[0].start, median) < today)
    return null;
  return shift(list[0].start, median);
}
