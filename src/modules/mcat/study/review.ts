// When concepts come back. The numbers are in review.json.
import type { Confidence } from './activity';
import type { Candidate } from './items';
import rules from './review.json';

/** Worst first: the worst answer of a run decides. */
const OUTCOMES = ['misconception', 'missed', 'lucky', 'shaky', 'known'] as const;
export type Outcome = (typeof OUTCOMES)[number];
export type ReviewFields = { topic: string; due_at: string; outcome: Outcome; days: number; days_before: number; run: string; activity: string };
/** The id is the concept's. */
export type Review = ReviewFields & { id: string };
/** The last answer to an item. Ids made later sort later. */
export type Past = { item: string; run: string; stage_no: number; stages: number; id: string };

export function outcomeOf(correct: boolean, confidence: Confidence): Outcome {
  if (!correct) return confidence === 'confident' ? 'misconception' : 'missed';
  return confidence === 'confident' ? 'known' : confidence === 'unsure' ? 'shaky' : 'lucky';
}
const worse = (a: Outcome, b: Outcome) => (OUTCOMES.indexOf(a) < OUTCOMES.indexOf(b) ? a : b);

/** A concept's review after one more answer. */
export function reviewed(before: Review | undefined, answer: { id: string; topic: string; activity: string; run: string; outcome: Outcome }, now: Date): Review {
  const sameRun = before?.run === answer.run;
  const right = answer.outcome === 'known' || answer.outcome === 'shaky';
  // Right before it was due proves little, and must not clear a mistake made minutes ago.
  if (before && !sameRun && right && before.due_at > now.toISOString()) return before;
  const outcome = sameRun ? worse(before.outcome, answer.outcome) : answer.outcome;
  const daysBefore = sameRun ? before.days_before : before?.days ?? 0;
  let days: number;
  let due: Date;
  if (outcome === 'known' || outcome === 'shaky') {
    days = Math.min(rules.longestDays, Math.max(rules.firstDays[outcome], daysBefore * rules.growth[outcome]));
    // From the start of that day, so studying a little earlier than last time still finds it.
    due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.round(days));
  } else {
    days = 0;
    due = new Date(now.getTime() + rules.hoursUntilBack[outcome] * 3_600_000);
  }
  const { id, topic, activity, run } = answer;
  return { id, topic, activity, run, outcome, days, days_before: daysBefore, due_at: due.toISOString() };
}

/** "tomorrow", for a sentence such as "Comes back tomorrow". */
export function whenBack(due: string, now: Date) {
  const at = new Date(due);
  if (at.getTime() - now.getTime() < 3_600_000) return 'in a few minutes';
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((day(at) - day(now)) / 86_400_000);
  return days < 1 ? 'later today' : days === 1 ? 'tomorrow' : `in ${days} days`;
}

export const isDue = (r: Review, now: Date) => r.due_at <= now.toISOString();
/** Got wrong or guessed the last time. */
export const isHard = (r: Review) => r.outcome !== 'known' && r.outcome !== 'shaky';
/** What comes back first: mistakes the user was sure of, then whatever has waited longest. */
export const dueFirst = (a: Review, b: Review) =>
  Number(b.outcome === 'misconception') - Number(a.outcome === 'misconception') || (a.due_at < b.due_at ? -1 : a.due_at > b.due_at ? 1 : 0);

/** An item that was left in the middle, if any. */
export const unfinished = (items: Candidate[], past: Map<string, Past>) => items
  .filter((c) => { const p = past.get(c.key); return p && p.stage_no < p.stages && p.stages === c.item.stages.length; })
  .sort((a, b) => (past.get(a.key)!.id > past.get(b.key)!.id ? -1 : 1))[0];
