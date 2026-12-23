import { expect, test } from 'vitest';
import { described, fit, statable } from '../features';
import { loadTopic, topics, type Lesson } from '../library';
import type { Block } from '../pack';
import type { Shown } from './activity';
import { activities, itemsOf, shuffled } from './items';

const topic = await loadTopic(topics[0]!);
const { items, refused } = itemsOf(topic);

const plain = (body: Block[]) => body.map((b) => (b.kind === 'text' ? b.text : b.kind === 'table' ? [b.head, ...b.rows].map((r) => `| ${r.join(' | ')} |`).join('\n') : `[${b.figure}]`)).join('\n');
const print = (s: Shown) => [
  `**${s.title}** ${plain(s.body)}`, ...(s.choices ?? []).map((c) => `- ${c}`), `Answer: ${s.answer}`, ...(s.why ? [`Why: ${s.why}`] : []),
].join('\n');

// The file is the list a person has read. When content or wording changes, this fails: read what changed, then run vitest with -u.
test('every item the topic can produce, and everything refused, was read by a person', async () => {
  const text = [
    '# Every study item of the topic, as read and approved',
    'Made by `src/modules/mcat/study/items.test.ts`. Read every change before accepting it.',
    ...Object.keys(activities).flatMap((id) => [
      `## ${activities[id]!.name}`,
      ...items.filter((c) => c.activity === id).flatMap((c) => [`### ${c.key}`, ...c.item.stages.map((s) => `Step ${s.id} (${s.thinking}; ${s.concepts.join(', ')})\n${print(s.shown)}`)]),
      '### Refused',
      refused.filter((r) => r.activity === id).map((r) => `- ${r.from}: ${r.why}`).join('\n') || 'Nothing.',
    ]),
  ].join('\n\n');
  await expect(`${text}\n`).toMatchFileSnapshot('../../../../docs/mcat-items.md');
});

test('each activity refuses what would make a weak item, and says why', () => {
  const why = (activity: string, from: string) => refused.filter((r) => r.activity === activity && r.from === from).map((r) => r.why).join('; ');
  expect(why('flashcard', 'c-noncompetitive')).toMatch(/122 words, too many/);
  expect(why('which-one', 'c-km')).toMatch(/no named features/);
  expect(why('which-one', 'c-mm-equation')).toMatch(/only 2 concepts to choose from/);
  expect(why('which-one', 'c-competitive')).toMatch(/"Apparent Km: increases" can also be true of Mixed inhibition/);
  expect(why('which-one', 'c-competitive')).toMatch(/"Relative affinity: binds E only" has no sentence/);
  expect(why('flip', 'q-rate-prediction')).toMatch(/does not state two or more named features/);
  expect(why('flip', 'q-plot-pattern')).toMatch(/does not state two or more named features/);
  expect(why('flip', 'q-binding-mode')).toBe('');
});

test('every concept can come back in a second activity, and ids are unique', () => {
  for (const l of topic.lessons) expect(new Set(items.filter((c) => c.concepts.includes(l.id)).map((c) => c.activity)).size, l.id).toBeGreaterThan(1);
  expect(new Set(items.map((c) => c.key)).size).toBe(items.length);
  for (const { item } of items) expect(new Set(item.stages.map((s) => s.id)).size).toBe(item.stages.length);
});

test('content approved for another use is refused', () => {
  const only = { ...topic, lessons: topic.lessons.map((l) => ({ ...l, uses: ['teach' as const] })), questions: topic.questions.map((q) => ({ ...q, uses: ['feed' as const] })) };
  const made = itemsOf(only);
  expect(made.items).toEqual([]);
  expect(made.refused.every((r) => r.why.startsWith('not approved for'))).toBe(true);
});

test('editing a question accepts every change that works, and no other', () => {
  const { check } = activities.flip!;
  const stage = (key: string) => items.find((c) => c.key === 'flip/q-binding-mode/edit')!.item.stages.find((s) => s.id === `edit-${key}`)!.data;
  const right = (key: string, Km: string, Vmax: string) => check!(stage(key), { apparent_Km: Km, apparent_Vmax: Vmax });
  const both = 'decreases, by the same factor as Km';
  expect(right('A', 'increases', 'unchanged')).toBe(true);
  expect(right('B', 'increases', 'decreases')).toBe(true);
  expect(right('D', 'decreases', 'decreases')).toBe(true);
  expect(right('D', 'decreases', both)).toBe(true);
  // B prefers E, so a lower Km makes D right and not B.
  expect(right('B', 'decreases', 'decreases')).toBe(false);
  expect(right('A', 'unchanged', 'unchanged')).toBe(false);
  for (const key of ['A', 'B', 'D']) expect(right(key, 'unchanged', 'decreases'), 'as it stands').toBe(false);
});

test('features are compared by what they say', () => {
  expect([fit('decreases, by the same factor as Km', 'decreases'), fit('increases if E is preferred, decreases if ES is preferred', 'decreases'), fit('unchanged', 'decreases')]).toEqual([2, 1, 0]);
  const c = (id: string, Km: string) => ({ id, features: { Km } }) as unknown as Lesson & { features: Record<string, string> };
  const two = [c('a', 'decreases'), c('b', 'increases if x, decreases if y')];
  expect(statable(two, 'Km')).toEqual(['decreases', 'increases']);
  expect(described(two, { Km: 'decreases' })?.id).toBe('a');
  expect(described([...two, c('d', 'decreases')], { Km: 'decreases' })).toBeNull();
  expect(described(two, { Km: 'vanishes' })).toBeNull();
});

test('shuffling depends only on the seed', () => {
  const list = ['a', 'b', 'c', 'd'];
  const by = (seed: string) => shuffled(list, seed, (x) => x).join('');
  expect(by('one')).toBe(by('one'));
  expect(new Set(['1', '2', '3', '4', '5', '6'].map(by)).size).toBeGreaterThan(2);
});
