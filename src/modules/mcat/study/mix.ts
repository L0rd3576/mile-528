// How to study: which style each item is in, and the recipes that hold a session's choices. The shipped ones are in recipes.json.
import type { Activities, Thinking } from './activity';
import { choose, type Choices, type Place } from './content';
import type { Candidate } from './items';
import data from './recipes.json';

/** By activity. A style that is missing or 0 is never used. */
export type Weights = Record<string, number>;
export const MOST = 10;
export type Length = { unit: 'items' | 'minutes' | 'open'; amount: number };
export type Recipe = { styles: Weights; choices: Choices; length: Length };
export type NamedRecipe = Recipe & { id: string; name: string; about?: string };

/** Shipped recipes give weights to kinds of thinking, so they include every style that is ever installed. */
type Shipped = Omit<NamedRecipe, 'styles'> & { kinds: Record<Thinking, number> };
export const shipped = (activities: Activities): NamedRecipe[] => (data.recipes as Shipped[]).map(({ kinds, ...r }) => ({
  ...r, styles: Object.fromEntries(Object.entries(activities).map(([id, a]) => [id, kinds[a.thinking]])),
}));
export const LENGTHS = data.lengths as Length[];

export const weightOf = (styles: Weights, id: string) => Math.max(0, styles[id] ?? 0);
export const inMix = (items: Candidate[], styles: Weights) => items.filter((c) => weightOf(styles, c.activity) > 0);

/** A style by weight among those that have an item here, then its first item. A style that does not fit leaves its turn to the others. */
export function mix(fits: Candidate[], styles: Weights, chance: () => number): Candidate | null {
  const able = [...new Set(inMix(fits, styles).map((c) => c.activity))];
  let at = chance() * able.reduce((sum, id) => sum + weightOf(styles, id), 0);
  const style = able.find((id) => (at -= weightOf(styles, id)) < 0) ?? able.at(-1);
  return fits.find((c) => c.activity === style) ?? null;
}

/** The next item of a session, or null when the choices leave nothing. */
export const nextItem = (items: Candidate[], { styles, choices }: Recipe, place: Place) => mix(choose(inMix(items, styles), choices, place), styles, place.chance);

/** Each style's part of the items, from 0 to 1. */
export function shares(styles: Weights, activities: Activities): Weights {
  const total = Object.keys(activities).reduce((sum, id) => sum + weightOf(styles, id), 0);
  return Object.fromEntries(Object.keys(activities).map((id) => [id, total && weightOf(styles, id) / total]));
}

/** How many items a session of this length needs. */
export function needed({ styles, length }: Recipe, activities: Activities) {
  if (length.unit !== 'minutes') return length.unit === 'items' ? length.amount : Infinity;
  const each = Object.entries(shares(styles, activities)).reduce((sum, [id, share]) => sum + share * activities[id]!.seconds, 0);
  return each ? Math.ceil((length.amount * 60) / each) : 1;
}
export const isOver = ({ unit, amount }: Length, items: number, minutes: number) =>
  (unit === 'items' && items >= amount) || (unit === 'minutes' && minutes >= amount);

export type Looser = { label: string; recipe: Recipe };
/** Every single choice that could be loosened, and all of them together. */
export function looser(recipe: Recipe, activities: Activities): { single: Looser[]; all: Looser } {
  const { choices, styles } = recipe;
  const ids = Object.keys(activities);
  const least = Math.min(MOST, ...ids.map((id) => weightOf(styles, id)).filter((w) => w > 0));
  const every = Object.fromEntries(ids.map((id) => [id, weightOf(styles, id) || least]));
  const single: Looser[] = [];
  const add = (label: string, change: Partial<Recipe>) => single.push({ label, recipe: { ...recipe, ...change } });
  if (choices.sections.length || choices.topics.length) add('Include every topic', { choices: { ...choices, sections: [], topics: [] } });
  if (choices.which !== 'any') add('Include everything, due or not', { choices: { ...choices, which: 'any' } });
  if (choices.hard) add('Include what is not hard for you', { choices: { ...choices, hard: false } });
  if (ids.some((id) => !weightOf(styles, id))) add('Use every style', { styles: every });
  return { single, all: { label: 'Loosen all of these choices', recipe: { ...recipe, styles: every, choices: { sections: [], topics: [], which: 'any', hard: false } } } };
}

export const WHICH: Record<Choices['which'], string> = {
  both: 'What is due, then new', due: 'Only what is due', new: 'Only new', any: 'Anything, in random order',
};
export const THINKING: Record<Thinking, string> = { recognise: 'Recognising', recall: 'Recalling', apply: 'Applying' };
export const lengthText = ({ unit, amount }: Length) => (unit === 'open' ? 'Until I stop' : `${amount} ${unit}`);
export const percent = (share: number) => `${Math.round(share * 100)}%`;
export function timeText(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return seconds < 60 ? 'under a minute each' : `about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} each`;
}
/** A recipe in one line, for those without a description. */
export function describe({ styles, choices, length }: Recipe, activities: Activities) {
  const used = Object.entries(shares(styles, activities)).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
  const what = [WHICH[choices.which], choices.hard && 'what is hard for you', choices.sections.length + choices.topics.length > 0 && 'chosen topics'];
  return `${used.map(([id, s]) => `${activities[id]!.name} ${percent(s)}`).join(', ') || 'No style'}. ${what.filter(Boolean).join(', ')}. ${lengthText(length)}.`;
}
/** A saved recipe. What another version of the app did not write is filled in. */
export function parseRecipe(text: string, base: Recipe): Recipe {
  const r = JSON.parse(text) as Partial<Recipe>;
  return { styles: r.styles ?? base.styles, choices: { ...base.choices, ...r.choices }, length: r.length ?? base.length };
}
