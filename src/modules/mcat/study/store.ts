import { query, records, saveAll } from '../../../core/data';
import { findConcept, type Lesson } from '../library';
import { inWords, type Confidence, type Shown, type Stage } from './activity';
import { hash, type Candidate } from './items';
import type { Recipe } from './mix';
import { outcomeOf, reviewed, type Past, type Review, type ReviewFields } from './review';

type AttemptFields = {
  topic: string; activity: string; item: string; run: string; stage: string; stage_no: number; stages: number; shown_id: string;
  answer: string; correct: boolean; self_rated: boolean; confidence: Confidence; thinking: Stage<unknown>['thinking']; concepts: string;
};
export type ReportFields = { kind: 'concept' | 'item'; topic: string; target: string; reason: string; note: string };
const tables = {
  shown: records<{ body: string }>('mcat_shown'),
  // Never list these: they are read with queries.
  attempts: records<AttemptFields>('mcat_attempts'),
  reviews: records<ReviewFields>('mcat_reviews'),
  recipes: records<{ name: string; recipe: string }>('mcat_recipes'),
  reports: records<ReportFields & { shown_id: string }>('mcat_reports'),
};

export const readReviews = async () => new Map<string, Review>((await tables.reviews.list()).map((r) => [r.id, r]));
export const readPast = async (topics: string[]) =>
  new Map((await Promise.all(topics.map((topic) => query<Past>('mcat_items', { topic })))).flat().map((p) => [p.item, p]));

/** The newest answer of all. */
export const readLast = async () => (await query<Past & { topic: string }>('mcat_last', {}))[0];

/** What was on screen, under an id that is the same for the same screen. */
const shownRecord = (place: string, screen: Shown) => {
  const body = JSON.stringify(screen);
  return { id: `${place}@${hash(body)}`, body };
};

export type Answer = { candidate: Candidate; at: number; run: string; answer: string; correct: boolean; selfRated: boolean; confidence: Confidence };

/** Saves one stage with what was shown and when its concepts come back, all or none. Gives the concepts' new reviews. */
export async function saveAnswer(a: Answer, reviews: Map<string, Review>, now: Date): Promise<Review[]> {
  const { key, activity, topic, item } = a.candidate;
  const stage = item.stages[a.at]!;
  const shown = shownRecord(`${key}/${stage.id}`, stage.shown);
  const outcome = outcomeOf(a.correct, a.confidence);
  const next = stage.concepts.map((id) => reviewed(reviews.get(id), { id, topic, activity, run: a.run, outcome }, now));
  await saveAll([
    tables.shown.change(shown),
    tables.attempts.change({
      topic, activity, item: key, run: a.run, stage: stage.id, stage_no: a.at + 1, stages: item.stages.length, shown_id: shown.id,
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

export const readRecipes = () => tables.recipes.list();
/** Without an id it is a new one. */
export const saveRecipe = (name: string, recipe: Recipe, id?: string) => tables.recipes.save({ id, name, recipe: JSON.stringify(recipe) });
export const removeRecipe = tables.recipes.remove;
export const bringBackRecipe = (id: string) => tables.recipes.save({ id });

/** A concept's page in words, for a report. */
export const conceptShown = (l: Lesson): Shown => ({
  title: l.title,
  body: [
    ...inWords(l.body, l.figures),
    ...[
      ...l.switches.map((s) => `It would be ${findConcept(s.then)?.title} if ${s.if}.`), `Common mistake: ${l.mistake}`, ...l.conditions.map((c) => `Condition: ${c}`),
      ...Object.entries(l.features ?? {}).map(([name, value]) => `${name.replaceAll('_', ' ')}: ${value}`),
    ].map((text) => ({ kind: 'text' as const, text })),
  ],
  answer: '',
});
export type Reported = Pick<ReportFields, 'kind' | 'topic' | 'target'> & { shown: Shown };
export async function saveReport({ shown, ...about }: Reported, said: Pick<ReportFields, 'reason' | 'note'>) {
  const screen = shownRecord(about.target, shown);
  await saveAll([tables.shown.change(screen), tables.reports.change({ ...about, ...said, shown_id: screen.id })]);
}
export type Report = ReportFields & { id: string; created_at: string; shown: Shown };
export const readReports = async (): Promise<Report[]> =>
  (await query<Omit<Report, 'shown'> & { shown: string }>('mcat_reports', {})).map((r) => ({ ...r, shown: JSON.parse(r.shown) as Shown }));
export const removeReport = tables.reports.remove;
export const bringBackReport = (id: string) => tables.reports.save({ id });
