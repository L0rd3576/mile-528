import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useAddress } from '../../../core/navigation';
import { testDatabase } from '../../../testing/database';
import module from '..';
import { forStudy, loadTopic, topics, type Part, type StudyTopic } from '../library';
import type { TopicFile } from '../pack';
import { defineActivity, type Activities, type AnyActivity } from './activity';
import { activities, itemsOf, type Candidate } from './items';
import { nextItem, shipped } from './mix';
import { type Past, type Review, whenBack } from './review';
import { Session } from './Session';
import { readPast, readReviews, saveAnswer } from './store';

vi.mock('../installed', () => import('../testing/installed'));
vi.mock('../activities/which-one/clues.json', () => import('../testing/clues.json'));

const topic = await loadTopic(topics[0]!);
const TOPIC = topic.entry.id;
const START = new Date(2026, 11, 22, 12);
let db: ReturnType<typeof testDatabase>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: START });
  db = testDatabase();
  mockIPC(db.answer);
});
afterEach(() => {
  cleanup();
  clearMocks();
  vi.useRealTimers();
  location.hash = '';
});

const App = () => <module.Page path={useAddress().slice(1)} dated={async () => []} />;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 10)); });
async function open(...path: string[]) {
  cleanup();
  location.hash = `#/${['mcat', ...path].join('/')}`;
  render(<App />);
  await settle();
}
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const page = () => document.querySelector('main')!.textContent!;
const click = async (name: string | RegExp) => { fireEvent.click(screen.getByRole('button', { name })); await settle(); };
/** A key as the browser sends it: Enter also presses the button that has the keyboard. */
const press = async (key: string) => {
  const at = document.activeElement ?? document.body;
  if (fireEvent.keyDown(at, { key }) && key === 'Enter' && at instanceof HTMLButtonElement) fireEvent.click(at);
  await settle();
};
const later = (hours: number) => vi.setSystemTime(new Date(Date.now() + hours * 3_600_000));
const attempts = () => db.live('mcat_attempts');
const review = (id: string) => db.live('mcat_reviews').find((r) => r.id === id);

/** Opens a session with only some items, over the same saved data. */
async function session(use: Activities, of: StudyTopic = topic) {
  cleanup();
  const start = { reviews: await readReviews(), past: await readPast([of.entry.id]) };
  render(<Session items={itemsOf(of, use).items} recipe={shipped(use)[0]!} activities={use} start={start} save={saveAnswer} leave={() => {}} />);
  await settle();
}
/** The same activity, but with only one of its items. */
const only = (id: string, key: string): Activities => {
  const a = activities[id]!;
  const cut = (make: AnyActivity['fromConcept']) => make && ((...args: Parameters<NonNullable<typeof make>>) => {
    const made = make(...args);
    return { ...made, items: made.items.filter((i) => i.id === key) };
  });
  return { [id]: { ...a, fromConcept: cut(a.fromConcept), fromQuestion: cut(a.fromQuestion as AnyActivity['fromConcept']) as AnyActivity['fromQuestion'] } };
};

test('a whole session works with the keyboard alone, from the topic to the end', async () => {
  await open(TOPIC);
  // The first read of a topic's file can take longer than settle() waits.
  fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
  expect(location.hash).toBe(`#/mcat/study/${TOPIC}`);
  await open('study', TOPIC);
  let items = 0;
  for (let i = 0; i < 80 && heading() !== 'Session finished'; i++) {
    if (screen.queryByRole('button', { name: 'Next item' })) { items++; await press('Enter'); continue; }
    if (screen.queryByRole('button', { name: 'Next' })) { await press('Enter'); continue; }
    if (!screen.queryByRole('button', { name: 'Show the answer' }) && !document.querySelector('select')) await press(document.querySelector('.ui-choice-letter')!.textContent![0]!.toLowerCase());
    await press('3');
    await press('Enter');
    if (screen.queryByRole('button', { name: /^Yes/ })) await press('y');
  }
  expect(heading()).toBe('Session finished');
  expect(items).toBeGreaterThan(3);
  // Every concept was met, and nothing was asked without a confidence.
  expect(db.live('mcat_reviews').map((r) => r.id).sort()).toEqual(topic.lessons.map((l) => l.id).sort());
  expect(document.activeElement?.textContent).toBe('Done');
});

test('pressing Enter once too often does not rate a flashcard', async () => {
  await session(only('flashcard', 'c-half/mistake'));
  await press('3');
  await press('Enter');
  expect(page()).toContain('Did you have it?');
  await press('Enter');
  expect(attempts()).toEqual([]);
  await press('n');
  expect(attempts()).toMatchObject([{ correct: 0, self_rated: 1, thinking: 'recall' }]);
  expect(heading()).toBe('A useful one to catch');
});

test('an answer needs a confidence, and the result waits until it is saved', async () => {
  await session(only('which-one', 'c-outside/top_flow'));
  const check = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Check' });
  await press('a');
  await press('Enter');
  expect(check().disabled).toBe(true);
  expect(attempts()).toEqual([]);
  await press('2');
  db.failing = (action, table) => action === 'save' && table === 'mcat_reviews';
  await click('Check');
  expect(page()).toContain('This answer was not saved');
  expect(page()).not.toContain('Correct');
  expect([attempts().length, db.live('mcat_shown').length], 'all or nothing').toEqual([0, 0]);
  db.failing = () => false;
  await click('Check');
  expect(page()).toContain('Correct');
  expect(attempts()).toMatchObject([{ correct: 1, confidence: 'unsure', thinking: 'recognise', concepts: '["c-outside"]', answer: 'Outside blocker', self_rated: 0 }]);
});

test('a flipped question saves every step, and goes on where it was left', async () => {
  const one = only('flip', 'q-kind/edit');
  await session(one);
  expect(page()).toContain('step 1 of 4');
  await press('c');
  await press('3');
  await press('Enter');
  await press('Enter');
  expect(page()).toContain('Change these details so that option A becomes the right answer.');
  const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change('Half crowd', 'increases');
  change('Top flow', 'unchanged');
  await press('2');
  await click('Check');
  expect(page()).toContain('Outside blocker would be the case if it could not stand inside.');
  expect(attempts().map((a) => [a.stage, a.stage_no, a.correct])).toEqual([['answer', 1, 1], ['edit-A', 2, 1]]);
  expect(attempts()[1]).toMatchObject({ answer: 'Half crowd: increases; Top flow: unchanged', thinking: 'apply', concepts: '["c-even","c-outside"]' });

  // Closed in the middle of the third step.
  await click('Next');
  change('Half crowd', 'decreases');
  await session(one);
  expect(page()).toContain('step 3 of 4');
  expect(page()).toContain('option B becomes');
  await press('3');
  await click('Check');
  expect(page()).toContain('Not correct: with these details, option C is right');
  await click('Next');
  change('Half crowd', 'decreases');
  await press('3');
  await click('Check');
  expect(page()).toContain('This would work too');
  await click('Next');
  expect(page()).toContain('steps right');
  expect(new Set(attempts().map((a) => a.run)).size).toBe(1);
  expect(attempts().map((a) => a.stage)).toEqual(['answer', 'edit-A', 'edit-B', 'edit-D']);
  // A later right step does not hide the confident mistake in the same item.
  expect(review('c-even')!.outcome).toBe('misconception');
  expect(review('c-inside')!.outcome).toBe('known');
});

test('choosing the change shows the changes in another order than the options', async () => {
  await session(only('flip', 'q-prediction/choose'));
  await press('b');
  await press('3');
  await press('Enter');
  await press('Enter');
  expect(page()).toContain('Which change would make option A the right answer?');
  expect([...document.querySelectorAll('.ui-choice-letter')].map((l) => l.textContent)).toEqual(['X.', 'Y.', 'Z.']);
  fireEvent.click(screen.getByRole('radio', { name: /both crowds were tiny/ }));
  await press('1');
  await press('Enter');
  expect(page()).toContain('that change would make option D right');
});

const { items } = itemsOf(topic);
const answer = async (c: Candidate, correct: boolean, confidence: 'guessing' | 'unsure' | 'confident', at = 0) => {
  await saveAnswer({ candidate: c, at, run: `run ${attempts().length}`, answer: '', correct, selfRated: false, confidence }, await readReviews(), new Date());
};
const next = async (done: string[] = []) => nextItem(items, shipped(activities)[0]!, { reviews: await readReviews(), past: await readPast([TOPIC]), done, now: new Date(), chance: Math.random });
const item = (key: string) => items.find((c) => c.key === key)!;

test('a lucky guess returns early, in another activity', async () => {
  // Everything else is known, so only the guess can come back.
  for (const l of topic.lessons) await answer(items.find((c) => c.concepts[0] === l.id && c.activity === 'flashcard')!, true, 'confident');
  later(5 * 24);
  for (const l of topic.lessons.slice(1)) await answer(items.find((c) => c.concepts[0] === l.id && c.activity === 'flashcard')!, true, 'confident');
  await answer(item('flashcard/c-flow/mistake'), true, 'guessing');
  expect(await next()).toBeNull();
  later(9);
  const back = (await next())!;
  expect(back.concepts).toContain('c-flow');
  expect(back.activity).not.toBe('flashcard');
  expect(review('c-half')!.days, 'known twice').toBe(10);
});

test('a confident wrong answer comes back before everything else that is due', async () => {
  await answer(item('flashcard/c-half/explain'), false, 'guessing');
  await answer(item('flashcard/c-uneven/explain'), false, 'unsure');
  later(1);
  await answer(item('which-one/c-inside/top_flow'), false, 'confident');
  later(6);
  expect((await next())!.concepts).toContain('c-inside');
  // Right a moment later in something else does not clear it.
  await answer(item('which-one/c-uneven/half_crowd'), true, 'confident');
  expect(review('c-inside')!.outcome).toBe('misconception');
});

test('right answers before their time change nothing, and wrong ones always count', async () => {
  const km = item('flashcard/c-half/explain');
  await answer(km, true, 'confident');
  const before = review('c-half')!.due_at;
  later(24);
  await answer(km, true, 'confident');
  expect(review('c-half')!.due_at).toBe(before);
  await answer(km, false, 'unsure');
  expect(review('c-half')).toMatchObject({ outcome: 'missed', days: 0 });
  expect(attempts()).toHaveLength(3);
});

test('times are said the way a person would', () => {
  const at = (ms: number) => whenBack(new Date(START.getTime() + ms).toISOString(), START);
  const hour = 3_600_000;
  expect([at(0.2 * hour), at(4 * hour), at(13 * hour), at(96 * hour)]).toEqual(['in a few minutes', 'later today', 'tomorrow', 'in 4 days']);
});

test('nothing due says when the next one is, and practicing anyway is possible', async () => {
  for (const l of topic.lessons) await answer(items.find((c) => c.concepts[0] === l.id && c.activity === 'flashcard')!, true, 'confident');
  await open('study', TOPIC);
  expect(heading()).toBe('Nothing to review right now');
  expect(page()).toContain('comes back in 4 days');
  await click(/^Include everything, due or not/);
  expect(screen.getByText('How sure are you?')).toBeTruthy();
});

test('a new activity works without touching content, the app or the other activities', async () => {
  const wrongWay = defineActivity<{ title: string }, string>({
    name: 'Type the name',
    about: 'Name what is described.',
    thinking: 'recall',
    seconds: 20,
    use: 'recall',
    types: ['process'],
    fromConcept: (c) => ({ items: [{ id: c.id, stages: [{ id: 'type', concepts: [c.id], thinking: 'recall', shown: { title: 'Name it', body: c.body, answer: c.title }, data: { title: c.title } }] }], refused: [] }),
    Ask: ({ given, give }) => <input aria-label="Name" value={given ?? ''} onChange={(e) => give(e.target.value)} />,
    After: ({ data }) => <p>It is {data.title}.</p>,
    check: (d, given) => given === d.title,
    say: (_, given) => given,
  });
  const four = { ...activities, fourth: wrongWay };
  const made = itemsOf(topic, four);
  expect(made.items.filter((c) => c.activity !== 'fourth')).toHaveLength(items.length);
  expect(made.items.filter((c) => c.activity === 'fourth')).toHaveLength(4);
  expect(made.refused.filter((r) => r.activity === 'fourth').map((r) => r.why)).toEqual(['cannot use the type equation', 'cannot use the type term', 'cannot use the type experiment']);

  await session({ fourth: wrongWay });
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Outside blocker' } });
  await press('3');
  await press('Enter');
  expect(page()).toContain('It is Outside blocker.');
  expect(attempts()).toMatchObject([{ activity: 'fourth', item: 'fourth/c-outside', answer: 'Outside blocker', correct: 1 }]);
  // The history knows nothing about it and still shows it.
  await open('history');
  expect(page()).toContain('Right, confident: Name it');
});

/** An invented passage, because no real one is approved yet. */
function withPassage() {
  const file = structuredClone(Object.values(import.meta.glob<TopicFile>('../testing/packs/invented/topics/*.json', { eager: true, import: 'default' }))[0]!);
  const { evidence, calculations, checked } = file.questions[0]!;
  const proof = { evidence, calculations, checked, derived: undefined };
  file.figures = [{ id: 'curves', file: 'curves.svg', alt: 'Two curves that level off at the same height', caption: undefined, source: undefined }];
  file.passages = [{ id: 'p-one', title: 'An invented experiment', body: [{ kind: 'text', text: 'A student adds compound X.' }, { kind: 'figure', figure: 'curves' }], uses: ['passage'], ...proof }];
  file.questions = ['one', 'two', 'three'].map((id) => ({ ...file.questions[0]!, id: `q-${id}`, passage: 'p-one', body: [{ kind: 'text' as const, text: `Question ${id}?` }] }));
  const parts: Part[] = [{ file, sources: [], figureUrl: (name) => `/figures/${name}` }];
  const entry = topics[0]!;
  return { file, make: () => forStudy(entry, parts.map((p) => ({ ...p, sources: [{ id: evidence[0]!.source } as never] })), new Set(entry.concepts.map((c) => c.id))) };
}

test('a passage with a figure stays open for all its questions, and the answers keep it', async () => {
  const { file, make } = withPassage();
  const flip = activities.flip!;
  // Only the plain question of each, to keep the test short.
  const plain: Activities = { flip: { ...flip, fromQuestion: (q, t) => ({ refused: [], items: flip.fromQuestion!(q, t).items.map((i) => ({ ...i, stages: i.stages.slice(0, 1) })) }) } };
  await session(plain, make());
  for (const id of ['one', 'two', 'three']) {
    expect(page()).toContain('An invented experiment');
    expect(screen.getByRole('img', { name: 'Two curves that level off at the same height' }).getAttribute('src')).toBe('/figures/curves.svg');
    expect(page()).toContain(`Question ${id}?`);
    await press('b');
    await press('3');
    await press('Enter');
    await press('Enter');
    await press('Enter');
  }
  expect(attempts()).toHaveLength(3);
  const saved = JSON.parse(db.live('mcat_shown')[0]!.body as string);
  expect(saved.passage).toEqual({ title: 'An invented experiment', body: [{ kind: 'text', text: 'A student adds compound X.' }, { kind: 'text', text: 'Figure: Two curves that level off at the same height' }] });

  file.passages[0]!.uses = ['feed'];
  expect(make().questions, 'a passage must be approved too').toEqual([]);
});

test('old answers still show what was asked after the content changes, and the same screen is kept once', async () => {
  const c = item('flashcard/c-half/explain');
  await answer(c, true, 'unsure');
  await answer(c, true, 'unsure');
  expect(db.live('mcat_shown')).toHaveLength(1);
  const changed = structuredClone(c.item.stages[0]!.shown);
  changed.answer = 'Something new.';
  await answer({ ...c, item: { ...c.item, stages: [{ ...c.item.stages[0]!, shown: changed }] } }, true, 'unsure');
  expect(db.live('mcat_shown')).toHaveLength(2);
  await open('history');
  const right = screen.getAllByText('Right answer').map((e) => e.nextElementSibling!.textContent);
  expect(right[0]).toBe('Something new.');
  expect(right[1]).toContain('Half crowd is the crowd at which');
});

test('the history is read in pages, and home counts what is due', async () => {
  for (let i = 0; i < 35; i++) await answer(item('flashcard/c-half/explain'), false, 'unsure');
  await open('history');
  const rows = () => document.querySelectorAll('main details').length;
  expect(rows()).toBe(30);
  await click('Show older answers');
  expect(rows()).toBe(35);
  expect(screen.queryByRole('button', { name: 'Show older answers' })).toBeNull();
  expect(await module.hasData()).toBe(true);
  later(5);
  cleanup();
  const Card = module.cards![0]!;
  render(<Card />);
  await settle();
  expect(document.body.textContent).toContain('1 concept is ready to come back.');
});

test('picking stays quick with many thousands of answers', async () => {
  const past = new Map<string, Past>();
  const reviews = new Map<string, Review>();
  const many = Array.from({ length: 300 }, (_, t) => items.map((c) => ({ ...c, key: `${t} ${c.key}`, concepts: c.concepts.map((x) => `${t} ${x}`) }))).flat();
  for (const c of many) {
    past.set(c.key, { item: c.key, run: 'r', stage_no: 1, stages: 1, id: c.key });
    for (const id of c.concepts) reviews.set(id, { id, topic: 't', due_at: '2027', outcome: 'known', days: 4, days_before: 0, run: 'r', activity: 'flip' });
  }
  const before = performance.now();
  expect(nextItem(many, shipped(activities)[0]!, { reviews, past, done: [], now: new Date(), chance: Math.random })).toBeNull();
  expect(performance.now() - before).toBeLessThan(500);
});
