import { dateKey, shift } from "../utils/calendar.js";
export function streak({ lastActiveDate, streak }, now, tz) {
  const day = dateKey(now, tz),
    last = lastActiveDate && dateKey(lastActiveDate, tz);
  return last >= day ? streak : last === shift(day, -1) ? streak + 1 : 1;
}
