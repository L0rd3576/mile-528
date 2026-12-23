// When concepts come back, and what to study next. The numbers are in review.json.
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
/** What comes back first: mistakes the user was sure of, then whatever has waited longest. */
export const dueFirst = (a: Review, b: Review) =>
  Number(b.outcome === 'misconception') - Number(a.outcome === 'misconception') || (a.due_at < b.due_at ? -1 : a.due_at > b.due_at ? 1 : 0);

export type Place = {
  reviews: Map<string, Review>;
  /** By item. */
  past: Map<string, Past>;
  /** Items finished in this session, in order. */
  done: string[];
  now: Date;
};

/** An item that was left in the middle, if any. */
export const unfinished = (items: Candidate[], past: Map<string, Past>) => items
  .filter((c) => { const p = past.get(c.key); return p && p.stage_no < p.stages && p.stages === c.item.stages.length; })
  .sort((a, b) => (past.get(a.key)!.id > past.get(b.key)!.id ? -1 : 1))[0];

/**
 * The next item: the rest of an open passage, then concepts that are due, then new ones in reading order.
 * With `early`, concepts that are not due yet too. Null when there is nothing.
 */
export function pick(items: Candidate[], { reviews, past, done, now }: Place, early = false): Candidate | null {
  const last = items.find((c) => c.key === done.at(-1));
  const open = last?.item.passage && items.find((c) => c.item.passage === last.item.passage && c.activity === last.activity && !past.has(c.key) && !done.includes(c.key));
  if (open) return open;

  const best = (concept: string, avoid: string | undefined): Candidate | undefined => {
    const all = items.filter((c) => c.concepts.includes(concept) && c.key !== last?.key);
    const fresh = all.filter((c) => !done.includes(c.key));
    // Another activity first, then nothing that needs concepts not met yet, then the one not seen for longest.
    const order = (c: Candidate) => [
      Number(c.activity === avoid), c.concepts.filter((x) => x !== concept && !reviews.has(x)).length, past.get(c.key)?.id ?? '',
    ] as const;
    return (fresh.length ? fresh : all).sort((a, b) => {
      const [x, y] = [order(a), order(b)];
      return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0);
    })[0];
  };

  const known = [...reviews.values()].sort(dueFirst);
  for (const r of known.filter((x) => isDue(x, now))) {
    const c = best(r.id, r.activity);
    if (c) return c;
  }
  for (const concept of new Set(items.flatMap((c) => c.concepts))) {
    const c = !reviews.has(concept) && best(concept, last?.activity);
    if (c) return c;
  }
  if (early) {
    for (const r of known) {
      const c = best(r.id, r.activity);
      if (c && !done.includes(c.key)) return c;
    }
  }
  return null;
}
