// Turns a written question into items: answer it, then change it until each other option is the right answer.
import { described, statable } from '../../features';
import type { Lesson, StudyQuestion, StudyTopic } from '../../library';
import { inWords, type Item, type Made, type Shown, type Stage } from '../../study/activity';

type Option = StudyQuestion['options'][number];
/** A detail of the question that can be changed, by the name of the feature it states. */
export type Detail = { id: string; label: string; now: string; values: string[] };
/** What each option stands for. */
export type Meaning = { key: string; title: string; features: Record<string, string> };
export type Data =
  | { kind: 'answer'; q: StudyQuestion }
  | { kind: 'choose'; q: StudyQuestion; target: Option }
  | { kind: 'edit'; q: StudyQuestion; target: Option; details: Detail[]; meanings: Meaning[]; works: Record<string, string>[]; change?: string };

export const rightOption = (q: StudyQuestion) => q.options.find((o) => o.correct)!;
export const lettered = (o: Option) => `${o.key}. ${o.text}`;
export const inOrder = (details: Detail[], given: Record<string, string>) => details.map((d) => `${d.label}: ${given[d.id]}`).join('; ');

const shownOf = (q: StudyQuestion, topic: StudyTopic): Omit<Shown, 'answer'> => ({
  title: topic.entry.name, body: inWords(q.body, q.figures), choices: q.options.map(lettered),
  passage: q.passage && { title: q.passage.title, body: inWords(q.passage.body, q.figures) },
});
const adding = (q: StudyQuestion, topic: StudyTopic, text: string) => ({ ...shownOf(q, topic), body: [...shownOf(q, topic).body, { kind: 'text' as const, text }] });

/** Every way to pick one value for each detail. */
const ways = (details: Detail[]) => details.reduce<Record<string, string>[]>((all, d) => all.flatMap((way) => d.values.map((v) => ({ ...way, [d.id]: v }))), [{}]);

/** The stages in which the details are changed, or why the question cannot have them. */
function edits(q: StudyQuestion, topic: StudyTopic): Stage<Data>[] | string {
  const words = JSON.stringify([q.body, q.passage?.body ?? []]).toLowerCase();
  const group = topic.groups.find((g) => g.members.some((id) => q.tests.includes(id)) && g.features.some((f) => words.includes(f.label.toLowerCase())));
  const stated = group?.features.filter((f) => words.includes(f.label.toLowerCase())) ?? [];
  if (!group || stated.length < 2) return 'it does not state two or more named features that could be changed';
  const members = topic.lessons.filter((l) => group.members.includes(l.id));
  const tested = members.filter((l) => q.tests.includes(l.id));
  const start = tested[0];
  if (!start || tested.length > 1) return 'it tests several concepts of one group, so its details do not belong to one of them';

  // The reason of a wrong option names the concept it stands for.
  const meant = new Map<string, Lesson>();
  for (const o of q.options) {
    const named = o.correct ? [start] : members.filter((l) => l !== start && new RegExp(`\\b${l.title.toLowerCase().replace(/[^a-z0-9 ]/g, '\\$&')}\\b`).test(o.reason.toLowerCase()));
    if (named.length !== 1) return `the reason of option ${o.key} does not name exactly one concept it stands for`;
    meant.set(o.key, named[0]!);
  }
  if (new Set(meant.values()).size !== q.options.length) return 'two of its options stand for the same concept';
  const meanings = [...meant].map(([key, l]): Meaning => ({ key, title: l.title, features: l.features! }));

  const details = stated.map((f): Detail => ({ id: f.id, label: f.label, now: start.features![f.id]!, values: statable(members, f.id) }));
  if (details.some((d) => !d.values.includes(d.now))) return 'one of its details holds only under a condition, so there is nothing to start from';
  const all = ways(details);
  const stages: Stage<Data>[] = [];
  for (const target of q.options.filter((o) => !o.correct)) {
    const works = all.filter((way) => described(meanings, way)?.key === target.key);
    if (!works.length) return `no change of its details makes option ${target.key} right`;
    const to = meant.get(target.key)!;
    stages.push({
      id: `edit-${target.key}`, concepts: [start.id, to.id], thinking: 'apply',
      shown: {
        ...adding(q, topic, `Change the details so that option ${target.key} becomes the right answer. As it stands: ${inOrder(details, Object.fromEntries(details.map((d) => [d.id, d.now])))}`),
        answer: works.map((way) => inOrder(details, way)).join('\nor '), why: target.reason,
      },
      data: { kind: 'edit', q, target, details, meanings, works, change: start.switches.find((s) => s.then === to.id)?.if },
    });
  }
  return stages;
}

export function flips(q: StudyQuestion, topic: StudyTopic): Made<Data> {
  const right = rightOption(q);
  const others = q.options.filter((o) => !o.correct && o.correctIf);
  const first: Stage<Data> = {
    id: 'answer', concepts: q.tests, thinking: q.level === 'recall' ? 'recognise' : 'apply',
    shown: { ...shownOf(q, topic), answer: lettered(right), why: q.explanation }, data: { kind: 'answer', q },
  };
  const item = (id: string, stages: Stage<Data>[]): Item<Data> => ({ id: `${q.id}/${id}`, stages: [first, ...stages], passage: q.passage?.id });
  const items: Item<Data>[] = [];
  const refused: string[] = [];

  if (others.length < 2) refused.push('choose the change: it needs two or more wrong options that say when they would be right');
  else {
    items.push(item('choose', others.map((target) => ({
      id: `choose-${target.key}`, concepts: q.tests, thinking: 'apply',
      shown: { ...adding(q, topic, `Which change would make option ${target.key} the right answer?`), choices: others.map((o) => `If ${o.correctIf}`), answer: `If ${target.correctIf}`, why: target.reason },
      data: { kind: 'choose', q, target },
    }))));
  }
  const edited = edits(q, topic);
  if (typeof edited === 'string') refused.push(`edit the details: ${edited}`);
  else items.push(item('edit', edited));
  return { items, refused };
}
