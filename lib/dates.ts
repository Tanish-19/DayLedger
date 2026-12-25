const zone = "Asia/Kolkata";
const localClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const dayMs = 86_400_000;

export function kolkataNow(now = new Date()) {
  const parts = Object.fromEntries(localClock.formatToParts(now).map(({ type, value }) => [type, value]));
  return { date: [parts.year, parts.month, parts.day].join("-"), time: [parts.hour, parts.minute].join(":") };
}
export const asDate = (day: string) => new Date(day + "T00:00:00Z");
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);
export const addDays = (day: string, days: number) => isoDay(new Date(+asDate(day) + days * dayMs));
export const daysBetween = (from: string, through: string) => (+asDate(through) - +asDate(from)) / dayMs;
export const monthOf = (day: string) => day.slice(0, 7);
export const monthStart = (month: string) => month + "-01";

export function shiftMonth(month: string, count: number) {
  const [year, index] = month.split("-").map(Number);
  return isoDay(new Date(Date.UTC(year, index - 1 + count, 1))).slice(0, 7);
}
export const monthEnd = (month: string) => addDays(monthStart(shiftMonth(month, 1)), -1);
export const weekStart = (day: string) => addDays(day, -((asDate(day).getUTCDay() + 6) % 7));
export function dates(from: string, to: string) {
  const length = Math.max(0, daysBetween(from, to) + 1);
  return Array.from({ length }, (_, index) => addDays(from, index));
}
export function validDay(value: string) {
  return /^(19\d{2}|20\d{2}|2100)-\d\d-\d\d$/.test(value) &&
    Number.isFinite(+asDate(value)) && isoDay(asDate(value)) === value;
}
export const validMonth = (value: string) => validDay(monthStart(value));
export const dayLabel = (day: string) => new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC", day: "numeric", month: "long", year: "numeric",
}).format(asDate(day));
export const monthLabel = (month: string) => new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC", month: "long", year: "numeric",
}).format(asDate(monthStart(month)));
export const shortDay = (day: string) => new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC", day: "numeric", month: "short",
}).format(asDate(day));
export function calendarDays(month: string) {
  const from = weekStart(monthStart(month));
  const to = addDays(weekStart(monthEnd(month)), 6);
  return dates(from, to);
}
