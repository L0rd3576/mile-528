// Dates as exact as the user remembers: '2025', '2025-06' or '2025-06-14'. Unknown is null.

const pad = (n: number) => String(n).padStart(2, '0');
const monthEnd = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export function isDate(value: string) {
  const [, year, month, day] = /^([12]\d{3})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value) ?? [];
  if (!year) return false;
  if (month && !(+month >= 1 && +month <= 12)) return false;
  return !day || (+day >= 1 && +day <= monthEnd(+year, +(month ?? 0)));
}

/** The day on this computer's clock, not UTC's, now or at another moment. */
export const today = (now = new Date()) => {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** The first and last day a date could mean. */
export const firstDay = (date: string) => `${date}-01-01`.slice(0, 10);
export function lastDay(date: string) {
  const [year = 0, month = 12, day] = date.split('-').map(Number);
  return `${year}-${pad(month)}-${pad(day ?? monthEnd(year, month))}`;
}

/** The day `days` after a day. It counts calendar days, so clock changes cannot shift it. */
const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export type Week = { start: string; end: string };
/** The newest week that is over, Monday to Sunday. */
export function lastWeek(now: string): Week {
  const sinceMonday = (new Date(`${now}T00:00:00Z`).getUTCDay() + 6) % 7;
  return { start: addDays(now, -sinceMonday - 7), end: addDays(now, -sinceMonday - 1) };
}

export function showDate(date: string) {
  const parts = date.split('-').length;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC', year: 'numeric', month: parts > 1 ? 'short' : undefined, day: parts > 2 ? 'numeric' : undefined,
  }).format(new Date(`${firstDay(date)}T00:00:00Z`));
}
