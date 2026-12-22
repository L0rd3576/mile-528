// What an experience is, and every calculation on it. No screens and no database here.
import type { Saved } from '../../core/data';
import { firstDay, lastDay, showDate, today, type Span, type Week } from '../../core/dates';
import type { Dated } from '../../core/module';
import { href } from '../../core/navigation';
import guides from './guides.json';
import type { Depth, Topic } from './questions';
import typeList from './types.json';

export type Status = 'planned' | 'current' | 'finished';
export const STATUSES: { value: Status; label: string }[] = [
  { value: 'planned', label: 'Not started' },
  { value: 'current', label: 'Current' },
  { value: 'finished', label: 'Finished' },
];

export type ExperienceFields = {
  type: string;
  title: string;
  organization: string | null;
  status: Status;
  location: string | null;
  contact_name: string | null;
  contact_details: string | null;
  issuer: string | null;
  received_on: string | null;
  expires_on: string | null;
  notes: string | null;
};
export type PeriodFields = { experience_id: string; start_on: string | null; end_on: string | null };
export type HoursFields = PeriodFields & { kind: 'done' | 'planned'; hours: number; estimated: number; note: string | null };

/** One run through the questions. `question_id` is the one to continue with. */
export type SessionFields = { experience_id: string; depth: Depth; question_id: string; done: number };
/** `question` holds the words as they were asked. */
export type AnswerFields = { experience_id: string; session_id: string; question_id: string; question: string; topic: Topic; answer: string };

export type Experience = Saved<ExperienceFields>;
export type Period = Saved<PeriodFields>;
export type Hours = Saved<HoursFields>;
export type Session = Saved<SessionFields>;
export type Answer = Saved<AnswerFields>;
export type Log = { experiences: Experience[]; periods: Period[]; hours: Hours[]; sessions: Session[]; answers: Answer[] };

export type Type = {
  id: string;
  name: string;
  amcas: string | null;
  aacomas: string | null;
  /** The label of its one date, for things that are received or finished on a day. */
  received?: string;
  /** Can run out, and can be granted by someone other than the teacher. */
  expires?: boolean;
  /** Happens once, so it has no hours, status or start and end. */
  once?: boolean;
};
export const TYPES: Type[] = typeList;
/** A type that was removed from the list keeps its id as its name. */
export const typeOf = (id: string): Type => TYPES.find((t) => t.id === id) ?? { id, name: id, amcas: null, aacomas: null };

type Guides = Record<'amcas' | 'aacomas', { name: string; checked: string | null }>;
/** Application categories, only from guides whose names were checked. */
export const categories = (type: Type, from: Guides = guides) =>
  (['amcas', 'aacomas'] as const).flatMap((g) => {
    const category = type[g];
    return from[g].checked && category ? [{ guide: from[g].name, category }] : [];
  });

/** Hours still to come whose last day has passed. They are not counted until the user says what happened. Without a last day, a plan stays open. */
export const isOverdue = (h: HoursFields, now: string) => h.kind === 'planned' && !!h.end_on && lastDay(h.end_on) < now;

/** Completed and planned are never added together. `estimated` is the part of `done` that is an estimate. */
export function totals(hours: HoursFields[], now: string) {
  const sum = (use: (h: HoursFields) => boolean) => Math.round(hours.filter(use).reduce((s, h) => s + h.hours, 0) * 100) / 100;
  return {
    done: sum((h) => h.kind === 'done'),
    estimated: sum((h) => h.kind === 'done' && !!h.estimated),
    planned: sum((h) => h.kind === 'planned' && !isOverdue(h, now)),
  };
}

export const showHours = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

export const hoursText = (n: number) => `${showHours(n)} ${n === 1 ? 'hour' : 'hours'}`;

/** Current experiences that can have hours, the one added or logged last first. */
export function recent(log: Log) {
  const last = (e: Experience) =>
    log.hours.filter((h) => h.experience_id === e.id && h.kind === 'done').reduce((at, h) => (h.created_at > at ? h.created_at : at), e.created_at);
  return log.experiences.filter((e) => e.status === 'current' && !typeOf(e.type).once).sort((a, b) => last(b).localeCompare(last(a)));
}

/** The current experiences that had started by the end of a week. Without dates, they count as started. */
export const activeIn = (log: Log, week: Week) =>
  recent(log).filter((e) => {
    const periods = log.periods.filter((p) => p.experience_id === e.id);
    return !periods.length || periods.some((p) => !p.start_on || firstDay(p.start_on) <= week.end);
  });

/** Hours already logged inside a week, and whether a longer total may include some of it. */
export function weekHours(log: Log, experienceId: string, week: Week) {
  const done = log.hours.filter((h) => h.experience_id === experienceId && h.kind === 'done');
  const inside = (h: Hours) => !!h.start_on && firstDay(h.start_on) >= week.start && lastDay(h.end_on ?? h.start_on) <= week.end;
  const maybe = (h: Hours) => {
    const until = h.end_on ?? h.start_on;
    const overlaps = !!until && lastDay(until) >= week.start && (!h.start_on || firstDay(h.start_on) <= week.end);
    // "Until December", entered on December 5, cannot include a later week.
    return overlaps && !inside(h) && today(new Date(h.updated_at)) >= week.start;
  };
  return { logged: totals(done.filter(inside), week.end).done, maybe: done.some(maybe) };
}

/** The day a saved moment was, on this computer's clock. */
export const localDay = (moment: string) => today(new Date(moment));

/** Accepts 40, 7.5 and 1,200. A comma used as a decimal point is refused, not read as ten times more. */
export function readHours(text: string) {
  const t = text.trim();
  return t && /^(\d+|\d{1,3}(,\d{3})+)?(\.\d+)?$/.test(t) ? Number(t.replaceAll(',', '')) : NaN;
}

const order = (p: PeriodFields) => (p.start_on ? firstDay(p.start_on) : p.end_on ? firstDay(p.end_on) : '');
export const inOrder = <T extends PeriodFields>(all: T[]) => [...all].sort((a, b) => order(a).localeCompare(order(b)));

/** When hours happened, or by when they are planned. */
export function hoursWhen({ kind, start_on: start, end_on: end }: HoursFields) {
  if (start && end && start !== end) return `${showDate(start)} to ${showDate(end)}`;
  if (end && !start) return `${kind === 'planned' ? 'By' : 'Until'} ${showDate(end)}`;
  if (start) return kind === 'planned' && !end ? `From ${showDate(start)}` : showDate(start);
  return kind === 'planned' ? 'No date set' : 'Date unknown';
}

/** What the timeline shows, the earliest first and unknown dates last. */
export function dated(log: Log): Dated[] {
  const all = log.experiences.map((e) => {
    const periods = periodTexts(e.status, log.periods.filter((p) => p.experience_id === e.id));
    const received = e.received_on;
    const texts = periods.map((p) => p.text);
    if (received) texts.push(`${typeOf(e.type).received ?? 'Date received'}: ${showDate(received)}`);
    const spans: Span[] = periods.map(({ period: p }, i) => ({ start: p.start_on, end: p.end_on, going: e.status === 'current' && i === periods.length - 1 }));
    if (received) spans.push({ start: received, end: null });
    const first = spans.flatMap((s) => s.start ?? s.end ?? []).map(firstDay).sort()[0] ?? '9999';
    return { first, item: { id: e.id, title: e.title, text: texts.join('; ') || 'Dates unknown', href: href('experiences', e.id), spans } };
  });
  return all.sort((a, b) => a.first.localeCompare(b.first)).map((x) => x.item);
}

/** Each stretch of an experience in words, oldest first. Only the last one can still be going. */
export function periodTexts(status: Status, periods: Period[]) {
  return inOrder(periods).map((period, i, all) => {
    const start = period.start_on && showDate(period.start_on);
    const end = period.end_on && showDate(period.end_on);
    const going = status === 'current' && i === all.length - 1;
    let text = 'Dates unknown';
    if (start && end) text = start === end ? start : `${start} to ${end}`;
    else if (end) text = `Until ${end}`;
    else if (start) text = going ? `${start} to now` : status === 'planned' ? `From ${start}` : `${start}, end unknown`;
    return { period, text };
  });
}
