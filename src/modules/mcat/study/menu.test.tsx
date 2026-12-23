import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { dropDrafts, unsavedNames } from '../../../core/drafts';
import { useAddress } from '../../../core/navigation';
import { loadSettings } from '../../../core/settings';
import { testDatabase } from '../../../testing/database';
import module from '..';
import { loadTopic, topics } from '../library';
import { defineActivity, type Activities } from './activity';
import { choose, supply, wants, type Choices, type Place } from './content';
import { activities, itemsOf, type Candidate } from './items';
import { isOver, mix, needed, nextItem, shares, shipped, type Recipe } from './mix';
import { advise, gather, type Person } from './pool';
import { reviewed, type Outcome, type Past, type Review } from './review';
import { Study } from './Study';

vi.mock('../installed', () => import('../testing/installed'));
vi.mock('../activities/which-one/clues.json', () => import('../testing/clues.json'));

const topic = await loadTopic(topics[0]!);
const TOPIC = topic.entry.id;
const { items } = itemsOf(topic);
const today = shipped(activities)[0]!;
const START = new Date(2026, 11, 22, 12);
const open: Choices = { sections: [], topics: [], which: 'any', hard: false };

/** Repeatable, and even enough to count with. */
function dice(seed = 1) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const review = (id: string, outcome: Outcome, activity = 'flashcard', at = START): Review =>
  reviewed(undefined, { id, topic: TOPIC, activity, run: 'r', outcome }, at);
const person = (reviews: Review[] = [], now = START): Person => ({ reviews: new Map(reviews.map((r) => [r.id, r])), now, chance: dice() });

/** A long time of practice, so everything keeps coming back. Gives how often each style was used. `size` splits it into sessions. */
function simulate(from: Candidate[], recipe: Recipe, turns: number, outcome: Outcome = 'known', size = Infinity) {
  const place: Place = { reviews: new Map(), past: new Map<string, Past>(), done: [], now: START, chance: dice() };
  const used: Record<string, number> = {};
  for (let i = 0; i < turns; i++) {
    if (place.done.length >= size) place.done = [];
    const c = nextItem(from, recipe, place);
    place.now = new Date(place.now.getTime() + 12 * 3_600_000);
    if (!c) continue;
    used[c.activity] = (used[c.activity] ?? 0) + 1;
    for (const id of c.concepts) place.reviews.set(id, reviewed(place.reviews.get(id), { id, topic: c.topic, activity: c.activity, run: String(i), outcome }, place.now));
    place.past.set(c.key, { item: c.key, run: String(i), stage_no: 1, stages: 1, id: String(i).padStart(6, '0') });
    place.done.push(c.key);
  }
  const total = Object.values(used).reduce((a, b) => a + b, 0);
  return { total, share: (id: string) => (used[id] ?? 0) / total };
}
/** Styles that all fit every concept, with one item each. */
const fitting = (styles: string[], concepts = 40): Candidate[] => Array.from({ length: concepts }, (_, n) => styles.map((activity): Candidate => ({
  key: `${activity}/${n}`, activity, topic: 't', concepts: [`c${n}`], item: { id: String(n), stages: [] },
}))).flat();

describe('the mix', () => {
  test.each([{ a: 6, b: 3, c: 1 }, { a: 1, b: 1, c: 1 }, { a: 10, b: 1, c: 0 }])('over a long session the styles match the weights %o', (styles) => {
    const all = fitting(['a', 'b', 'c']);
    const sum = styles.a + styles.b + styles.c;
    for (const which of ['both', 'any'] as const) {
      // Random order ends when all items are done, so it needs several sessions.
      const { total, share } = simulate(all, { ...today, styles, choices: { ...open, which } }, 4000, 'known', which === 'any' ? 30 : undefined);
      expect(total).toBeGreaterThan(1000);
      for (const id of ['a', 'b', 'c'] as const) expect(Math.abs(share(id) - styles[id] / sum), `${which} ${id}`).toBeLessThan(0.04);
      if (!styles.c) expect(share('c')).toBe(0);
    }
  });

  test('wrong answers do not bend the weights', () => {
    const { share } = simulate(fitting(['a', 'b']), { ...today, styles: { a: 9, b: 1 } }, 2000, 'missed');
    expect(Math.abs(share('a') - 0.9)).toBeLessThan(0.04);
  });

  test('a style that does not fit leaves its turn to the others, by their weights', () => {
    const all = fitting(['a', 'b', 'c']).filter((c) => c.activity !== 'a' || c.concepts[0] === 'c0');
    const { total, share } = simulate(all, { ...today, styles: { a: 8, b: 3, c: 1 } }, 4000);
    expect(total).toBeGreaterThan(1000);
    expect(share('a')).toBeGreaterThan(0);
    expect(share('a')).toBeLessThan(0.1);
    expect(share('b') / share('c')).toBeGreaterThan(2.3);
    expect(share('b') / share('c')).toBeLessThan(3.8);
  });

  test('a style at zero, or missing from a recipe, never appears, even if nothing else fits', () => {
    expect(mix(fitting(['a'], 1), { a: 0 }, Math.random)).toBeNull();
    expect(mix(fitting(['a'], 1), {}, Math.random)).toBeNull();
    expect(mix(fitting(['a', 'b'], 1), { a: 0, b: 1 }, () => 0)!.activity).toBe('b');
    const { share, total } = simulate(items, { ...today, styles: { flashcard: 0, 'which-one': 3, flip: 1 } }, 500);
    expect(total).toBeGreaterThan(20);
    expect(share('flashcard')).toBe(0);
    expect(share('flip')).toBeGreaterThan(0);
  });

  test('a lucky guess comes back in another style, if the mix has one', () => {
    const lucky = review('c-flow', 'lucky');
    const place: Place = { reviews: new Map([[lucky.id, lucky]]), past: new Map(), done: [], now: new Date(START.getTime() + 9 * 3_600_000), chance: dice() };
    for (let i = 0; i < 50; i++) expect(nextItem(items, { ...today, styles: { flashcard: 10, flip: 1 } }, place)!.activity).toBe('flip');
    expect(nextItem(items, { ...today, styles: { flashcard: 1 } }, place)!.activity).toBe('flashcard');
  });

  test('lengths count items or minutes, and minutes use the time that the styles take', () => {
    expect([isOver({ unit: 'items', amount: 5 }, 5, 0), isOver({ unit: 'minutes', amount: 5 }, 99, 4.9), isOver({ unit: 'minutes', amount: 5 }, 0, 5), isOver({ unit: 'open', amount: 0 }, 999, 999)]).toEqual([true, false, true, false]);
    const recipe = (styles: Recipe['styles']): Recipe => ({ ...today, styles, length: { unit: 'minutes', amount: 10 } });
    expect(needed(recipe({ flip: 1 }), activities)).toBeLessThan(needed(recipe({ flashcard: 1 }), activities));
    expect(shares({ gone: 5, flip: 1 }, activities)).toEqual({ flashcard: 0, flip: 1, 'which-one': 0 });
  });
});

describe('choosing content', () => {
  const place = (reviews: Review[], more: Partial<Place> = {}): Place => ({ ...person(reviews), past: new Map(), done: [], ...more });

  test('new, due and hard each keep only what they say', () => {
    const later = new Date(START.getTime() + 5 * 3_600_000);
    const at = { reviews: person([review('c-half', 'missed'), review('c-flow', 'known')]).reviews, now: later };
    const kept = (c: Partial<Choices>) => topic.lessons.map((l) => l.id).filter((id) => wants(id, { ...open, ...c }, at));
    expect(kept({ which: 'due' })).toEqual(['c-half']);
    expect(kept({ which: 'new' })).toHaveLength(5);
    expect(kept({ which: 'both' })).toHaveLength(6);
    expect(kept({ which: 'any' })).toHaveLength(7);
    expect(kept({ hard: true })).toEqual(['c-half']);
    expect(kept({ which: 'new', hard: true })).toEqual([]);
  });

  test('topics and sections add up, and unknown ones leave nothing', () => {
    const count = (c: Partial<Choices>) => supply(items, { ...open, ...c }, place([]));
    expect(count({ topics: [TOPIC] })).toBe(items.length);
    expect(count({ sections: ['bb'] })).toBe(items.length);
    expect(count({ sections: ['ps'] })).toBe(0);
    expect(count({ sections: ['ps'], topics: [TOPIC] })).toBe(items.length);
    expect(count({ topics: ['withdrawn'] })).toBe(0);
  });

  test('it works for nobody in particular, and the same chance gives the same set', () => {
    const set = (seed: number) => {
      const p = place([], { chance: dice(seed) });
      for (let i = 0; i < 8; i++) p.done.push(choose(items, open, p)[0]!.key);
      return p.done;
    };
    expect(set(1)).toEqual(set(1));
    expect(set(1)).not.toEqual(set(2));
    expect(new Set(set(1)).size).toBe(8);
  });

  test('random order ends when everything was done once', () => {
    const p = place([]);
    for (let next; (next = choose(items, open, p)[0]); p.done.push(next.key)) if (p.done.length > items.length) break;
    expect(p.done.slice().sort()).toEqual(items.map((c) => c.key).sort());
  });
});

describe('advice when little is left', () => {
  const labels = async (choices: Partial<Choices>, styles = today.styles, who = person()) => {
    const recipe: Recipe = { ...today, styles, choices: { ...today.choices, ...choices } };
    const { count } = await gather(recipe, activities, who);
    return { count, advice: (await advise(recipe, count, activities, who)).map((a) => a.label) };
  };

  test('it names the choice that is in the way', async () => {
    expect(await labels({ which: 'due' })).toEqual({ count: 0, advice: ['Include everything, due or not'] });
    expect(await labels({ sections: ['ps'] })).toEqual({ count: 0, advice: ['Include every topic'] });
    expect(await labels({ hard: true })).toEqual({ count: 0, advice: ['Include what is not hard for you'] });
    expect((await labels({}, { flip: 1 })).advice).toContain('Use every style');
  });

  test('when no single choice helps, it offers to loosen all', async () => {
    expect(await labels({ sections: ['ps'], hard: true })).toEqual({ count: 0, advice: ['Loosen all of these choices'] });
  });

  test('an item left in the middle opens its topic even when nothing is due', async () => {
    const reviews = topic.lessons.map((l) => review(l.id, 'known'));
    const last = { topic: TOPIC, item: 'flip/q-kind/edit', run: 'r', stage_no: 1, stages: 4, id: 'x' };
    expect((await gather(today, activities, person(reviews))).topics).toEqual([]);
    expect((await gather(today, activities, { ...person(reviews), last })).topics).toEqual([TOPIC]);
    expect((await gather({ ...today, styles: { flashcard: 1 } }, activities, { ...person(reviews), last })).topics).toEqual([]);
  });
});

describe('the screens', () => {
  let db: ReturnType<typeof testDatabase>;
  let exported: { name: string; text: string }[];
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: START });
    db = testDatabase();
    exported = [];
    mockIPC((cmd, args) => {
      if (cmd !== 'export_text') return db.answer(cmd, args);
      exported.push(args as { name: string; text: string });
      return true;
    });
    await loadSettings();
  });
  afterEach(() => {
    cleanup();
    dropDrafts();
    clearMocks();
    vi.useRealTimers();
    location.hash = '';
  });
  const App = () => <module.Page path={useAddress().slice(1)} dated={async () => []} />;
  const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 15)); });
  async function show(...path: string[]) {
    cleanup();
    location.hash = `#/${['mcat', ...path].join('/')}`;
    render(<App />);
    await settle();
  }
  const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
  const page = () => document.body.textContent!;
  const click = async (name: string | RegExp) => { fireEvent.click(screen.getByRole('button', { name })); await settle(); };
  const slide = async (name: string, value: number) => { fireEvent.change(screen.getByRole('slider', { name }), { target: { value: String(value) } }); await settle(); };

  test('one button starts, and has the keyboard', async () => {
    await show('study');
    expect(heading()).toBe('Practice');
    expect(document.activeElement?.textContent).toBe('Start');
    fireEvent.click(document.activeElement!);
    await settle();
    expect(screen.getByText('How sure are you?')).toBeTruthy();
    await click('Stop here');
    expect(heading()).toBe('Practice');
  });

  test('one style only shows that style and no other', async () => {
    for (const a of Object.values(activities)) {
      await show('study');
      await click(`Start ${a.name}`);
      expect(heading()).toBe(a.name);
    }
  });

  test('a new activity is in the menu and the mixer without changing either', async () => {
    const extra: Activities = {
      ...activities,
      extra: defineActivity<string, string>({
        name: 'Say it backwards', about: 'An invented style.', thinking: 'recall', seconds: 20, use: 'recall',
        fromConcept: (c) => ({ refused: [], items: [{ id: c.id, stages: [{ id: 's', concepts: [c.id], thinking: 'recall', shown: { title: c.title, body: c.body, answer: '' }, data: c.title }] }] }),
        Ask: ({ data }) => <p>{data}</p>, After: () => null,
      }),
    };
    render(<Study activities={extra} />);
    await settle();
    expect(page()).toContain('An invented style. Recalling, under a minute each.');
    expect(shipped(extra)[0]!.styles.extra).toBe(1);
    await click('Start Say it backwards');
    expect(heading()).toBe('Say it backwards');
    cleanup();
    render(<Study activities={extra} mix="" />);
    await settle();
    expect(screen.getByRole('slider', { name: 'Say it backwards' }).getAttribute('aria-valuetext')).toBe('25%');
  });

  test('a mix is saved, started, changed, deleted and brought back', async () => {
    await show('study', 'mix');
    await slide('Flashcard', 3);
    await slide('Which one is it?', 0);
    await slide('Flip the question', 0);
    expect(screen.getByRole('slider', { name: 'Flashcard' }).getAttribute('aria-valuetext')).toBe('100%');
    expect(unsavedNames()).toEqual(['Your mix']);
    await click('Save');
    expect(page()).toContain('Give it a name.');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mornings' } });
    await click('Save');
    expect(unsavedNames()).toEqual([]);
    expect(location.hash).toBe('#/mcat/study');
    expect(page()).toContain('Flashcard 100%. What is due, then new. 10 items.');
    await click('Start Mornings');
    expect(heading()).toBe('Flashcard');
    await click('Stop here');

    await click('Change Mornings');
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: 'minutes 20' } });
    await click('Save');
    expect(db.live('mcat_recipes')).toHaveLength(1);
    expect(page()).toContain('20 minutes.');

    await click('Change Mornings');
    await click('Delete this mix');
    expect(page()).toContain('Deleted Mornings');
    expect(screen.queryByRole('button', { name: 'Start Mornings' })).toBeNull();
    await click('Undo');
    expect(screen.getByRole('button', { name: 'Start Mornings' })).toBeTruthy();
  });

  test('changing a shipped recipe makes a new one, and a started mix is remembered', async () => {
    await show('study', 'mix', 'short');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mine' } });
    await click('Save');
    expect(screen.getByRole('button', { name: 'Start Mine' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start Five quick ones' })).toBeTruthy();

    await show('study', 'mix');
    await slide('Flip the question', 7);
    await click('Start');
    expect(unsavedNames()).toEqual([]);
    await show('study', 'mix');
    expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Flip the question' }).value).toBe('7');
  });

  test('the mixer says when too little is left, and loosening the choice fixes it', async () => {
    await show('study', 'mix');
    expect(page()).toContain('Only about 7 items fit these choices');
    fireEvent.click(screen.getByLabelText('Only what I got wrong or guessed the last time'));
    await settle();
    expect(page()).toContain('Nothing fits these choices right now');
    await click(/^Include what is not hard for you/);
    expect(page()).toContain('Only about 7 items fit');
    await click(/^Include everything, due or not/);
    expect(page()).not.toContain('fit these choices');
    for (const a of Object.values(activities)) await slide(a.name, 0);
    expect(page()).toContain('Give at least one style a share above 0.');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Start' }).disabled).toBe(true);
    await slide('Which one is it?', 4);
    expect(page()).toContain('you could add Flashcard or Flip the question');
  });

  test('a recipe that finds nothing says so, and a loosened choice starts at once', async () => {
    await show('study');
    await click('Start What is hard for me');
    expect(page()).toContain('Nothing fits these choices');
    await click(/^Include what is not hard for you/);
    expect(screen.getByText('How sure are you?')).toBeTruthy();
  });

  test('a session in minutes ends when they are over', async () => {
    db.save('mcat_recipes', { id: 'm', name: 'Ten', recipe: JSON.stringify({ styles: { flashcard: 1 }, length: { unit: 'minutes', amount: 10 } }) });
    await show('study');
    const answer = async () => { fireEvent.click(screen.getByLabelText('Confident')); await click('Show the answer'); await click('Yes, I had it'); };
    await click('Start Ten');
    await answer();
    expect(page()).toContain('0 of 10 minutes, 1 item');
    await click('Next item');
    vi.setSystemTime(new Date(START.getTime() + 11 * 60_000));
    await answer();
    await click('Next item');
    expect(heading()).toBe('Session finished');
    await click('Keep going');
    expect(heading()).toBe('Flashcard');
  });

  test('problems with a concept and an item are kept with what was shown, listed, exported and removed', async () => {
    await show(TOPIC, 'c-inside');
    await click('Report a problem');
    fireEvent.change(screen.getByLabelText('What is the problem?'), { target: { value: 'unclear' } });
    fireEvent.change(screen.getByLabelText('Anything to add?'), { target: { value: 'Which side?' } });
    expect(unsavedNames()).toEqual(['Problem report']);
    db.failing = (_, table) => table === 'mcat_reports';
    await click('Save report');
    expect(page()).toContain('This was not saved');
    expect(db.live('mcat_shown')).toEqual([]);
    db.failing = () => false;
    await click('Save report');
    expect(page()).toContain('Report saved.');
    expect(unsavedNames()).toEqual([]);

    await show('study');
    await click('Start Which one is it?');
    await click('Report a problem');
    // Typing must not answer the question behind it.
    const note = screen.getByLabelText('Anything to add?');
    for (const key of ['a', '3', 'Enter']) fireEvent.keyDown(note, { key });
    expect(screen.queryAllByRole<HTMLInputElement>('radio').some((r) => r.checked)).toBe(false);
    await click('Save report');
    expect(db.live('mcat_attempts')).toEqual([]);
    expect(db.live('mcat_reports').map((r) => [r.kind, r.reason])).toEqual([['concept', 'unclear'], ['item', 'wrong']]);

    cleanup();
    const Settings = module.Settings!;
    render(<Settings />);
    await settle();
    expect(page()).toContain('It is hard to understand: Inside blocker');
    expect(page()).toContain('Some openings are always out of use, so the top flow falls');
    await click('Save to a file');
    const saved = JSON.parse(exported[0]!.text) as { target: string; note: string; shown: { title: string } }[];
    expect(saved).toHaveLength(2);
    expect(saved[1]).toMatchObject({ target: 'c-inside', note: 'Which side?', shown: { title: 'Inside blocker' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove this report' })[0]!);
    await settle();
    expect(db.live('mcat_reports')).toHaveLength(1);
    await click('Undo');
    expect(db.live('mcat_reports')).toHaveLength(2);
  });
});
