export class RequestError extends Error {}
export function check(ok, message = "Проверьте данные", status = 400) {
  if (!ok) throw Object.assign(new RequestError(message), { status });
}
export const validDate = (s) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  !s.startsWith("0000") &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
