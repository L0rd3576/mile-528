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

/** Nobody using this app did anything before this year, so an earlier one is a typing mistake. */
const FIRST_YEAR = 1950;

/** What is wrong with one date that is filled in, if anything. With `now`, it may not lie after it. */
export function dateProblem(date: string, now?: string) {
  if (!isDate(date)) return 'Type the year with four digits.';
  if (+date.slice(0, 4) < FIRST_YEAR) return `This is before ${FIRST_YEAR}. Check the year.`;
  return now && firstDay(date) > now ? 'This is in the future.' : undefined;
}

/** What is wrong with a start and end, if anything. With `now`, neither may lie after it. */
export function rangeProblems(start: string, end: string, now?: string): { start?: string; end?: string } {
  const problem = (d: string) => {
    if (d && !isDate(d)) return 'Give at least a four-digit year, or clear this date.';
    return d ? dateProblem(d, now) : undefined;
  };
  const found = { start: problem(start), end: problem(end) };
  if (!found.start && !found.end && start && end && lastDay(end) < firstDay(start)) found.end = 'This is before the start.';
  return found;
}

/** A stretch of time. `going` means it has not ended yet. */
export type Span = { start: string | null; end: string | null; going?: boolean };
/** Days to draw. A rough piece only says the time lies somewhere inside it. */
export type Piece = { from: string; to: string; rough: boolean };

/** What is known about a span, as pieces to draw. Only a year without a month counts as rough. An unknown end is never made up. */
export function pieces({ start, end, going }: Span, now: string): Piece[] {
  const whole = (d: string): Piece[] => [{ from: firstDay(d), to: lastDay(d), rough: d.length === 4 }];
  const until = end ?? (going ? now : null);
  const one = start ?? end;
  if (!one) return [];
  if (!start || !until || start === until || lastDay(until) < firstDay(start)) return whole(one);
  const [from, to] = [firstDay(start), lastDay(until)];
  // The first and last day it surely covers.
  const sureFrom = start.length === 4 ? lastDay(start) : from;
  const sureTo = until.length === 4 ? firstDay(until) : to;
  if (sureFrom >= sureTo) return [{ from, to, rough: true }];
  return [{ from, to: sureFrom, rough: true }, { from: sureFrom, to: sureTo, rough: false }, { from: sureTo, to, rough: true }]
    .filter((p) => !p.rough || p.from < p.to);
}

/** "Jan 2027 to Apr 2027", or one date. */
export const showRange = (start: string, end: string | null) => (end && end !== start ? `${showDate(start)} to ${showDate(end)}` : showDate(start));

/** A date that cannot exist, from a file changed in another program, is shown as it is. */
export function showDate(date: string) {
  if (!isDate(date)) return date;
  const parts = date.split('-').length;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC', year: 'numeric', month: parts > 1 ? 'short' : undefined, day: parts > 2 ? 'numeric' : undefined,
  }).format(new Date(`${firstDay(date)}T00:00:00Z`));
}
