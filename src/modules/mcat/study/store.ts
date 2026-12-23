import { query, records, saveAll } from '../../../core/data';
import type { Confidence, Shown, Stage } from './activity';
import { hash, type Candidate } from './items';
import { outcomeOf, reviewed, type Past, type Review, type ReviewFields } from './review';

type AttemptFields = {
  topic: string; activity: string; item: string; run: string; stage: string; stage_no: number; stages: number; shown_id: string;
  answer: string; correct: boolean; self_rated: boolean; confidence: Confidence; thinking: Stage<unknown>['thinking']; concepts: string;
};
const tables = {
  shown: records<{ body: string }>('mcat_shown'),
  // Never list these: they are read with queries.
  attempts: records<AttemptFields>('mcat_attempts'),
  reviews: records<ReviewFields>('mcat_reviews'),
};

export const readReviews = async () => new Map<string, Review>((await tables.reviews.list()).map((r) => [r.id, r]));
export const readPast = async (topics: string[]) =>
  new Map((await Promise.all(topics.map((topic) => query<Past>('mcat_items', { topic })))).flat().map((p) => [p.item, p]));

export type Answer = { candidate: Candidate; at: number; run: string; answer: string; correct: boolean; selfRated: boolean; confidence: Confidence };

/** Saves one stage with what was shown and when its concepts come back, all or none. Gives the concepts' new reviews. */
export async function saveAnswer(a: Answer, reviews: Map<string, Review>, now: Date): Promise<Review[]> {
  const { key, activity, topic, item } = a.candidate;
  const stage = item.stages[a.at]!;
  const body = JSON.stringify(stage.shown);
  const shown = `${key}/${stage.id}@${hash(body)}`;
  const outcome = outcomeOf(a.correct, a.confidence);
  const next = stage.concepts.map((id) => reviewed(reviews.get(id), { id, topic, activity, run: a.run, outcome }, now));
  await saveAll([
    tables.shown.change({ id: shown, body }),
    tables.attempts.change({
      topic, activity, item: key, run: a.run, stage: stage.id, stage_no: a.at + 1, stages: item.stages.length, shown_id: shown,
      answer: a.answer, correct: a.correct, self_rated: a.selfRated, confidence: a.confidence, thinking: stage.thinking, concepts: JSON.stringify(stage.concepts),
    }),
    ...next.map(({ id, topic: of, due_at, outcome: o, days, days_before, run, activity: by }) =>
      tables.reviews.change({ id, topic: of, due_at, outcome: o, days, days_before, run, activity: by })),
  ]);
  return next;
}

type Row = { id: string; created_at: string; activity: string; stage_no: number; stages: number; answer: string; correct: number; self_rated: number; confidence: Confidence; shown: string };
export type Attempt = Omit<Row, 'shown'> & { shown: Shown };
export const PAGE = 30;
/** One page of answers, newest first. `before` is the last one already read. */
export const readHistory = async (before?: Attempt): Promise<Attempt[]> =>
  (await query<Row>('mcat_history', { before: before?.id ?? '~', size: PAGE })).map((r) => ({ ...r, shown: JSON.parse(r.shown) as Shown }));
