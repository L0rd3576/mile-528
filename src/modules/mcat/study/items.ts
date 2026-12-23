import type { StudyTopic } from '../library';
import type { Activities, Item, Made } from './activity';

const found = import.meta.glob<Activities[string]>('../activities/*/index.tsx', { eager: true, import: 'default' });
/** Every activity, by the name of its folder. */
export const activities: Activities = Object.fromEntries(Object.entries(found).map(([file, a]) => [file.split('/').at(-2)!, a]));

/** An item together with where it came from. */
export type Candidate = { key: string; activity: string; topic: string; concepts: string[]; item: Item<unknown> };
export type Refusal = { activity: string; from: string; why: string };

/** Everything the activities can make of a topic, in reading order, and everything they refuse. */
export function itemsOf(topic: StudyTopic, all: Activities = activities): { items: Candidate[]; refused: Refusal[] } {
  const items: Candidate[] = [];
  const refused: Refusal[] = [];
  for (const [id, a] of Object.entries(all)) {
    const add = (from: string, made: Made<unknown>) => {
      refused.push(...made.refused.map((why) => ({ activity: id, from, why })));
      items.push(...made.items.map((item) => ({
        key: `${id}/${item.id}`, activity: id, topic: topic.entry.id, concepts: [...new Set(item.stages.flatMap((s) => s.concepts))], item,
      })));
    };
    const no = (why: string): Made<unknown> => ({ items: [], refused: [why] });
    for (const c of a.fromConcept ? topic.lessons : []) {
      if (!c.uses.includes(a.use)) add(c.id, no(`not approved for ${a.use}`));
      else if (a.types && !a.types.includes(c.type)) add(c.id, no(`cannot use the type ${c.type}`));
      else add(c.id, a.fromConcept!(c, topic));
    }
    for (const q of a.fromQuestion ? topic.questions : []) {
      add(q.id, q.uses.includes(a.use) ? a.fromQuestion!(q, topic) : no(`not approved for ${a.use}`));
    }
  }
  const place = (c: Candidate) => topic.lessons.findIndex((l) => l.id === c.concepts[0]);
  return { items: items.sort((a, b) => place(a) - place(b)), refused };
}

/** A short number for a text. The same text always gives the same one. */
export function hash(text: string) {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** The same order for the same seed. */
export const shuffled = <T>(list: T[], seed: string, id: (x: T) => string) => {
  const place = new Map(list.map((x) => [x, hash(`${seed} ${id(x)}`)]));
  return [...list].sort((x, y) => (place.get(x)! < place.get(y)! ? -1 : 1));
};
