// What a study activity is. Each folder in ../activities is one, and nothing outside its folder names it.
import type { ComponentType } from 'react';
import type { Figure, Lesson, StudyQuestion, StudyTopic } from '../library';
import type { Block, ConceptType, Use } from '../pack';

export const CONFIDENCE = [
  { value: 'guessing', label: 'Guessing' },
  { value: 'unsure', label: 'Unsure' },
  { value: 'confident', label: 'Confident' },
] as const;
export type Confidence = (typeof CONFIDENCE)[number]['value'];

/** Recognising an answer among others counts less than recalling it, and recalling less than applying it. */
export type Thinking = 'recognise' | 'recall' | 'apply';

/** What was on screen, in words alone. It is saved with the answer and must make sense without the content or the activity. */
export type Shown = {
  title: string;
  body: Block[];
  passage?: { title: string; body: Block[] };
  choices?: string[];
  /** The right answer. */
  answer: string;
  why?: string;
};

/** One answer. `data` is whatever the activity's own screens need. */
export type Stage<D> = { id: string; concepts: string[]; thinking: Thinking; shown: Shown; data: D };
/** Ids must stay the same from one version to the next: the history and unfinished items are found by them. */
export type Item<D> = { id: string; stages: Stage<D>[]; passage?: string };
/** What an activity makes of one concept or question, and why it refused the rest of it. */
export type Made<D> = { items: Item<D>[]; refused: string[] };

export type AskProps<D, G> = {
  data: D;
  given: G | null;
  give: (given: G) => void;
  /** Null until the answer is checked. From then on nothing can be changed. */
  correct: boolean | null;
  /** The same for one time through an item, and different the next time. For shuffling. */
  seed: string;
};
export type AfterProps<D, G> = { data: D; given: G | null; correct: boolean | null };

export type Activity<D, G> = {
  name: string;
  /** One short sentence for the menu. */
  about: string;
  /** What most of its steps ask for. */
  thinking: Thinking;
  /** How long one item usually takes. */
  seconds: number;
  /** Only content approved for this use is offered to it. */
  use: Use;
  /** The concept types it can use. Others are refused without asking it. */
  types?: ConceptType[];
  fromConcept?: (concept: Lesson, topic: StudyTopic) => Made<D>;
  fromQuestion?: (question: StudyQuestion, topic: StudyTopic) => Made<D>;
  /** The item before it is answered, and with `correct`, marked. */
  Ask: ComponentType<AskProps<D, G>>;
  /** What is shown once it is answered. */
  After: ComponentType<AfterProps<D, G>>;
  /** Left out when the user compares and rates their own answer. */
  check?: (data: D, given: G) => boolean;
  /** An answer that is there from the start, such as a form that is already filled in. */
  first?: (data: D) => G;
  /** The user's answer in words, for the history. */
  say?: (data: D, given: G) => string;
};
/** An activity as the rest of the app sees it. */
export type AnyActivity = Activity<unknown, unknown>;
export type Activities = Record<string, AnyActivity>;

/** Its own types matter only inside its folder. */
export const defineActivity = <D, G>(activity: Activity<D, G>) => activity as unknown as AnyActivity;

/** Content blocks for the history. A figure is kept as its description, because image files change. */
export const inWords = (body: Block[], figures: Figure[]): Block[] => body.map((b) => {
  if (b.kind !== 'figure') return b;
  const figure = figures.find((f) => f.id === b.figure);
  return { kind: 'text', text: `Figure: ${figure?.alt ?? b.figure}` };
});
