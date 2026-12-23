import { expect, test, vi } from 'vitest';
import { described, fit, statable } from '../features';
import { loadTopic, topics, type Lesson } from '../library';
import { activities, itemsOf, shuffled } from './items';

vi.mock('../installed', () => import('../testing/installed'));
vi.mock('../activities/which-one/clues.json', () => import('../testing/clues.json'));

const topic = await loadTopic(topics[0]!);
const { items, refused } = itemsOf(topic);

test('each activity refuses what would make a weak item, and says why', () => {
  const why = (activity: string, from: string) => refused.filter((r) => r.activity === activity && r.from === from).map((r) => r.why).join('; ');
  expect(why('flashcard', 'c-even')).toMatch(/\d{3} words, too many/);
  expect(why('which-one', 'c-half')).toMatch(/no named features/);
  expect(why('which-one', 'c-flow')).toMatch(/only 2 concepts to choose from/);
  expect(why('which-one', 'c-outside')).toMatch(/"Half crowd: increases" can also be true of Uneven blocker/);
  expect(why('which-one', 'c-outside')).toMatch(/"Stands at: the outside only" has no sentence/);
  expect(why('flip', 'q-prediction')).toMatch(/does not state two or more named features/);
  expect(why('flip', 'q-plot')).toMatch(/does not state two or more named features/);
  expect(why('flip', 'q-kind')).toBe('');
});

test('"Which one is it?" says first what its sentences take for granted', () => {
  const body = items.find((c) => c.key === 'which-one/c-outside/top_flow')!.item.stages[0]!.shown.body;
  expect(body).toEqual([
    { kind: 'text', text: 'Here, uneven means that one side is preferred. A blocked opening lets nobody through.' },
    { kind: 'text', text: 'This is true of only one of these: The top flow stays the same.' },
  ]);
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
  const stage = (key: string) => items.find((c) => c.key === 'flip/q-kind/edit')!.item.stages.find((s) => s.id === `edit-${key}`)!.data;
  const right = (key: string, Km: string, Vmax: string) => check!(stage(key), { half_crowd: Km, top_flow: Vmax });
  const both = 'decreases, by the same factor as half crowd';
  expect(right('A', 'increases', 'unchanged')).toBe(true);
  expect(right('B', 'increases', 'decreases')).toBe(true);
  expect(right('D', 'decreases', 'decreases')).toBe(true);
  expect(right('D', 'decreases', both)).toBe(true);
  // B prefers the outside, so a lower half crowd makes D right and not B.
  expect(right('B', 'decreases', 'decreases')).toBe(false);
  expect(right('A', 'unchanged', 'unchanged')).toBe(false);
  for (const key of ['A', 'B', 'D']) expect(right(key, 'unchanged', 'decreases'), 'as it stands').toBe(false);
});

test('features are compared by what they say', () => {
  expect([fit('decreases, by the same factor as half crowd', 'decreases'), fit('increases if E is preferred, decreases if ES is preferred', 'decreases'), fit('unchanged', 'decreases')]).toEqual([2, 1, 0]);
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
