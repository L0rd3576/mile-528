// What to study: topics, exam sections, new or due, what is hard for this person. It knows no screens and no styles,
// so anything that needs items can ask it. For a set that several people share, leave `reviews` and `past` empty.
import { outline, topics } from '../library';
import type { Candidate } from './items';
import { dueFirst, isDue, isHard, type Past, type Review } from './review';

export type Which = 'both' | 'due' | 'new' | 'any';
export type Choices = {
  /** Exam sections and topics. Both add to the scope, and with neither chosen it is everything. */
  sections: string[];
  topics: string[];
  /** Due and then new, only one of them, or anything in random order. */
  which: Which;
  /** Only concepts this person got wrong or guessed the last time. */
  hard: boolean;
};
export type Place = {
  reviews: Map<string, Review>;
  /** By item. */
  past: Map<string, Past>;
  /** Items finished in this session, in order. */
  done: string[];
  now: Date;
  /** Like Math.random. The same numbers give the same items. */
  chance: () => number;
};

const sections = new Map(topics.map((t) => [t.id, outline.sections.find((s) => s.concepts.some((c) => c.categories.some((k) => k.id === t.category)))?.id ?? '']));
export const sectionOf = (topic: string) => sections.get(topic) ?? '';

export const inScope = (topic: string, choices: Pick<Choices, 'sections' | 'topics'>) =>
  (!choices.sections.length && !choices.topics.length) || choices.topics.includes(topic) || choices.sections.includes(sectionOf(topic));

/** Whether a concept is wanted now. */
export function wants(concept: string, { which, hard }: Choices, { reviews, now }: Pick<Place, 'reviews' | 'now'>) {
  const r = reviews.get(concept);
  if (hard && !(r && isHard(r))) return false;
  if (which === 'any') return true;
  return r ? which !== 'new' && isDue(r, now) : which !== 'due';
}

/** Items by concept, in reading order. */
function byConcept(items: Candidate[]) {
  const all = new Map<string, Candidate[]>();
  for (const c of items) {
    for (const id of c.concepts) {
      const list = all.get(id);
      if (list) list.push(c);
      else all.set(id, [c]);
    }
  }
  return all;
}

/** About how many items the choices leave. Except with `any`, a concept that was answered waits until it is due again. */
export function supply(items: Candidate[], choices: Choices, place: Pick<Place, 'reviews' | 'now'>) {
  const mine = items.filter((c) => inScope(c.topic, choices));
  const fitting = mine.filter((c) => c.concepts.some((id) => wants(id, choices, place))).length;
  return choices.which === 'any' ? fitting : Math.min(fitting, [...byConcept(mine).keys()].filter((id) => wants(id, choices, place)).length);
}

/**
 * The items for the next concept, best first, or the next one of an open passage. Empty when nothing is left.
 * What is due comes first, then what is new, in reading order.
 */
export function choose(items: Candidate[], choices: Choices, place: Place): Candidate[] {
  const { reviews, past, chance } = place;
  const done = new Set(place.done);
  const mine = items.filter((c) => inScope(c.topic, choices));
  const last = mine.find((c) => c.key === place.done.at(-1));
  const open = last?.item.passage && mine.find((c) => c.item.passage === last.item.passage && c.activity === last.activity && !past.has(c.key) && !done.has(c.key));
  if (open) return [open];

  const any = choices.which === 'any';
  const all = byConcept(mine.filter((c) => (any ? !done.has(c.key) : c !== last)));
  const wanted = [...all.keys()].filter((id) => wants(id, choices, place));
  const due = wanted.flatMap((id) => reviews.get(id) ?? []).sort(dueFirst)[0]?.id;
  // Every concept once before any of them twice.
  const met = new Set(any ? mine.filter((c) => done.has(c.key)).flatMap((c) => c.concepts) : []);
  const unmet = wanted.filter((id) => !met.has(id));
  const from = unmet.length ? unmet : wanted;
  const concept = any ? from[Math.floor(chance() * from.length)] : due ?? wanted[0];
  if (concept === undefined) return [];

  const found = all.get(concept)!;
  // A lucky guess is asked in another form, to see whether it holds.
  const review = reviews.get(concept);
  const other = review?.outcome === 'lucky' ? found.filter((c) => c.activity !== review.activity) : [];
  // Not done yet, then fewest concepts not met yet, then the one not seen for longest.
  const order = (c: Candidate) => [Number(done.has(c.key)), c.concepts.filter((x) => x !== concept && !reviews.has(x)).length, past.get(c.key)?.id ?? ''] as const;
  return (other.length ? other : found).map((c) => ({ c, at: order(c) }))
    .sort(({ at: x }, { at: y }) => x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0)).map(({ c }) => c);
}
