// Reads the topics that a recipe needs, and no more, and says which choice to loosen when they leave too little.
import { loadTopic, topics, type TopicEntry } from '../library';
import type { Activities } from './activity';
import { inScope, supply, wants } from './content';
import { itemsOf, type Candidate } from './items';
import { inMix, looser, needed, weightOf, type Looser, type Recipe } from './mix';
import { dueFirst, isDue, type Past, type Review } from './review';

const made = new WeakMap<Activities, Map<string, Promise<Candidate[]>>>();
/** Content does not change while the app is open, so each topic's items are made once. */
function itemsIn(entry: TopicEntry, activities: Activities) {
  const all = made.get(activities) ?? new Map<string, Promise<Candidate[]>>();
  made.set(activities, all);
  const items = all.get(entry.id) ?? loadTopic(entry).then((t) => itemsOf(t, activities).items);
  all.set(entry.id, items);
  // A failed read must be tried again.
  items.catch(() => all.delete(entry.id));
  return items;
}

export type Person = {
  reviews: Map<string, Review>;
  /** Their newest answer. */
  last?: Past & { topic: string };
  now: Date;
  chance: () => number;
};
export type Pool = { items: Candidate[]; topics: string[]; count: number };

/** The items of enough topics for one session, the most urgent topics first. */
export async function gather(recipe: Recipe, activities: Activities, { reviews, last, now, chance }: Person): Promise<Pool> {
  const { choices, styles } = recipe;
  const any = choices.which === 'any';
  const ids = new Map(topics.map((t) => [t.id, new Set(t.concepts.map((c) => c.id))]));
  for (const r of reviews.values()) ids.get(r.topic)?.add(r.id);
  const urgent = [...new Set([...reviews.values()].filter((r) => isDue(r, now)).sort(dueFirst).map((r) => r.topic))];
  /** An item left in the middle goes on, whatever is due. */
  const isOpen = (topic: string) => last?.topic === topic && last.stage_no < last.stages && weightOf(styles, last.item.split('/')[0]!) > 0;
  const place = (topic: string) => (isOpen(topic) ? -1 : any ? chance() : urgent.includes(topic) ? urgent.indexOf(topic) : urgent.length);
  const entries = topics
    .filter((t) => inScope(t.id, choices) && (isOpen(t.id) || [...ids.get(t.id)!].some((id) => wants(id, choices, { reviews, now }))))
    .map((entry) => ({ entry, at: place(entry.id) }))
    .sort((a, b) => a.at - b.at);

  const enough = needed(recipe, activities);
  const pool: Pool = { items: [], topics: [], count: 0 };
  for (const { entry } of entries) {
    // Twice as many, because one item can use up several concepts. Random order also needs many topics to choose from.
    if (pool.count >= enough * 2 && (!any || pool.topics.length >= enough)) break;
    const items = inMix(await itemsIn(entry, activities), styles);
    if (!items.length) continue;
    pool.items.push(...items);
    pool.topics.push(entry.id);
    pool.count = supply(pool.items, choices, { reviews, now });
  }
  return pool;
}

export type Advice = Looser & { count: number };
/** Which choices to loosen to get more than `count` items, the best first. If no single one helps, all of them. */
export async function advise(recipe: Recipe, count: number, activities: Activities, person: Person): Promise<Advice[]> {
  const { single, all } = looser(recipe, activities);
  const counted = async (l: Looser) => ({ ...l, count: (await gather(l.recipe, activities, person)).count });
  const better = (await Promise.all(single.map(counted))).filter((a) => a.count > count).sort((a, b) => b.count - a.count);
  return better.length ? better : [await counted(all)].filter((a) => a.count > count);
}
