// The plan, its terms, and every suggestion worked out from it. No screens and no database here.
import type { Saved } from '../../core/data';
import { firstDay, lastDay } from '../../core/dates';
import calendarList from './calendars.json';
import official from './official.json';
import suggestionList from './suggestions.json';

export type Kind = 'school' | 'mcat' | 'application' | 'other';
export const KINDS: { value: Kind; label: string }[] = [
  { value: 'school', label: 'School' },
  { value: 'mcat', label: 'MCAT' },
  { value: 'application', label: 'Application' },
  { value: 'other', label: 'Other' },
];

export type PlanFields = {
  graduated: number;
  calendar: string | null;
  current_term: string | null;
  graduation_term: string | null;
  gap_years: number | null;
  graduated_on: string | null;
  entry_year: number | null;
};
export type EventFields = { kind: Kind; title: string; start_on: string | null; end_on: string | null; note: string | null; hidden: number };
export type Plan = Saved<PlanFields>;
export type Event = Saved<EventFields>;

type CalendarTerm = { id: string; name: string; short: string; start: string; end: string; optional?: boolean };
export const CALENDARS: { id: string; name: string; terms: CalendarTerm[] }[] = calendarList;

/** `start` and `end` are months. Optional terms, such as summer, are shown only when the user picks them. */
export type Term = { id: string; name: string; short: string; start: string; end: string; optional: boolean };

export const termsOf = (calendar: string | null, from: number, to: number): Term[] => {
  const terms = CALENDARS.find((c) => c.id === calendar)?.terms ?? [];
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).flatMap((year) =>
    terms.map((t) => ({ id: `${year}-${t.id}`, name: `${t.name} ${year}`, short: t.short, start: `${year}-${t.start}`, end: `${year}-${t.end}`, optional: !!t.optional })));
};
export const findTerm = (calendar: string | null, id: string | null) => {
  const year = Number(id?.slice(0, 4));
  return year ? termsOf(calendar, year, year).find((t) => t.id === id) : undefined;
};
/** The term on a day, or the last one before it. */
export const termAt = (calendar: string, now: string) => termsOf(calendar, +now.slice(0, 4), +now.slice(0, 4)).filter((t) => firstDay(t.start) <= now).at(-1);

/** The terms from the current one at setup to graduation. */
export function planTerms(plan: PlanFields) {
  const [first, last] = [findTerm(plan.calendar, plan.current_term), findTerm(plan.calendar, plan.graduation_term)];
  if (!first || !last) return [];
  return termsOf(plan.calendar, +first.id.slice(0, 4), +last.id.slice(0, 4))
    .filter((t) => t.start >= first.start && t.start <= last.start && (!t.optional || t.id === first.id || t.id === last.id));
}

type Suggested = { years: number; month: string };
type SuggestionData = { id: string; kind: string; title: string; why: string; start?: Suggested; end?: Suggested; official?: { service: string; date: string }; onlyAhead?: boolean };
const SUGGESTIONS: SuggestionData[] = suggestionList;
type Service = { name: string; source: string; checked: string; cycles: { entry: number; dates: Record<string, string | undefined> }[] };
const SERVICES: Record<string, Service | undefined> = { amcas: official.amcas, aacomas: official.aacomas };
export const SOURCES = [
  ...[official.amcas, official.aacomas].map((s) => ({ name: s.name, from: s.source, checked: s.checked })),
  { name: official.mcat.name, from: official.mcat.source, checked: official.mcat.checked },
];

/** The month most schools start, from the suggestion with the id 'entry'. */
const SCHOOL_STARTS = SUGGESTIONS.find((s) => s.id === 'entry')?.start?.month ?? '07';

/** Whether the last term ends too late for medical school the same summer. */
export const endsLate = (plan: PlanFields) => (findTerm(plan.calendar, plan.graduation_term)?.end.slice(5) ?? '') >= SCHOOL_STARTS;

/** The year medical school starts. Null while the plan is incomplete. */
export function entryYear(plan: PlanFields): number | null {
  if (plan.graduated) return plan.entry_year;
  const last = findTerm(plan.calendar, plan.graduation_term);
  return last ? +last.id.slice(0, 4) + (endsLate(plan) ? 1 : 0) + (plan.gap_years ?? 0) : null;
}

/** 'official' is a published day. 'expected' is only the month, from the newest year published. */
export type Basis = 'official' | 'expected' | 'suggested';
export type Suggestion = { id: string; kind: Kind; title: string; why: string; start: string; end: string | null; basis: Basis; checked?: string; from?: string };

/** Every suggestion for a year of entry, also ones whose time has passed. */
export const suggestionsFor = (entry: number): Suggestion[] =>
  SUGGESTIONS.flatMap((s) => {
    const base = { id: s.id, kind: s.kind as Kind, title: s.title, why: s.why.replace('{scoreDays}', official.mcat.scoreDays.join(' to ')) };
    if (s.start && s.end) {
      const month = (d: Suggested) => `${entry + d.years}-${d.month}`;
      return { ...base, start: month(s.start), end: month(s.end), basis: 'suggested' as const };
    }
    const service = SERVICES[s.official?.service ?? ''];
    const dateIn = (cycle?: Service['cycles'][number]) => cycle?.dates[s.official?.date ?? ''];
    const known = dateIn(service?.cycles.find((c) => c.entry === entry));
    if (service && known) return { ...base, start: known, end: null, basis: 'official' as const, checked: service.checked };
    const newest = service?.cycles.toSorted((a, b) => a.entry - b.entry).at(-1);
    const last = dateIn(newest);
    if (!service || !newest || !last) return [];
    return { ...base, start: `${+last.slice(0, 4) + entry - newest.entry}-${last.slice(5, 7)}`, end: null, basis: 'expected' as const, checked: service.checked, from: last.slice(0, 4) };
  });

/** Something on the timeline. `suggestion` is there when it started as one, with the dates it would have now. */
export type Milestone = {
  id: string; kind: Kind; title: string; note: string | null; start: string; end: string | null;
  basis: Basis | 'changed' | 'own';
  suggestion?: Suggestion;
};

/** Suggestions nobody touched, the user's changed ones, and their own events, in order. A saved one always wins over its suggestion. */
export function milestones(plan: PlanFields, events: Event[], now: string): { shown: Milestone[]; hidden: Event[] } {
  const entry = entryYear(plan);
  const suggestions = entry ? suggestionsFor(entry) : [];
  const saved = new Set(events.map((e) => e.id));
  const onlyAhead = new Set(SUGGESTIONS.filter((s) => s.onlyAhead).map((s) => s.id));
  const untouched = suggestions
    .filter((s) => !saved.has(s.id) && !(onlyAhead.has(s.id) && lastDay(s.end ?? s.start) < now))
    .map((s): Milestone => ({ id: s.id, kind: s.kind, title: s.title, note: null, start: s.start, end: s.end, basis: s.basis, suggestion: s }));
  const own = events.flatMap((e): Milestone[] => {
    if (e.hidden || !e.start_on) return [];
    const suggestion = suggestions.find((s) => s.id === e.id);
    return [{ id: e.id, kind: e.kind, title: e.title, note: e.note, start: e.start_on, end: e.end_on, basis: suggestion ? 'changed' : 'own', suggestion }];
  });
  const order = (m: Milestone) => firstDay(m.start) + lastDay(m.end ?? m.start);
  return { shown: [...untouched, ...own].sort((a, b) => order(a).localeCompare(order(b))), hidden: events.filter((e) => e.hidden) };
}

export const isPast = (m: Milestone, now: string) => lastDay(m.end ?? m.start) < now;

/** A warning when an MCAT score could be too old for some schools by the start of medical school. */
export function scoreWarning(m: Milestone, entry: number | null) {
  if (m.kind !== 'mcat' || !entry) return null;
  const taken = firstDay(m.start);
  const older = (years: number) => `${+taken.slice(0, 4) + years}${taken.slice(4)}` < `${entry}-${SCHOOL_STARTS}-01`;
  const age = official.mcat.scoreYears.filter(older).at(-1);
  return age
    ? `This score could be more than ${age} years old when medical school starts in ${entry}. Schools commonly accept scores ${official.mcat.scoreYears.join(' to ')} years old. Each sets its own limit, so check yours.`
    : null;
}

/** Whether applying for this year of entry has already begun. */
export const cycleStarted = (entry: number, now: string) => {
  const submit = suggestionsFor(entry).find((s) => s.id === 'amcas-submit');
  return !!submit && lastDay(submit.start) < now;
};
