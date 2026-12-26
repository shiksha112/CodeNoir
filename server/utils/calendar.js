export const clock = { now: () => new Date() };
export const timezone = () => process.env.DAILY_TZ || "UTC";
const formats = new Map();
export function dateKey(date, tz = timezone()) {
  if (!formats.has(tz))
    formats.set(
      tz,
      new Intl.DateTimeFormat("sv-SE", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: tz,
      }),
    );
  return formats.get(tz).format(date);
}
export const shift = (key, n) =>
  new Date(Date.parse(key) + 86400000 * n).toISOString().slice(0, 10);
export const monday = (key) =>
  shift(key, -((new Date(key).getUTCDay() + 6) % 7));
// Find the first instant of the civil date, including midnight offset changes.
export function midnight(key, tz = timezone()) {
  let lo = Date.parse(key) - 86400000,
    hi = lo + 172800000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (dateKey(mid, tz) < key) lo = mid + 1;
    else hi = mid;
  }
  return new Date(lo);
}

export const dailyZone = "Asia/Kolkata";
export const getDailyKey = (now = clock.now()) => dateKey(now, dailyZone);
