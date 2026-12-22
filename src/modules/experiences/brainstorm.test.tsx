import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { dropDrafts, unsavedNames } from '../../core/drafts';
import { useAddress } from '../../core/navigation';
import { testDatabase } from '../../testing/database';
import module from '.';
import { TYPES } from './log';
import { questionsFor, TOPICS } from './questions';
import data from './questions.json';

let db: ReturnType<typeof testDatabase>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 12) });
  db = testDatabase();
  mockIPC(db.answer);
  db.save('experiences', { id: 'job', type: 'work', title: 'Barista', status: 'current' });
});
afterEach(() => {
  cleanup();
  dropDrafts();
  clearMocks();
  vi.useRealTimers();
  location.hash = '';
});

const App = () => <module.Page path={useAddress().slice(1)} dated={async () => []} />;
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
async function open(...path: string[]) {
  cleanup();
  location.hash = `#/${['experiences', ...path].join('/')}`;
  render(<App />);
  await wait(5);
}
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await wait(10);
};
const box = () => screen.getByRole<HTMLTextAreaElement>('textbox');
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const page = () => document.querySelector('main')!.textContent!;
const answers = () => db.live('experience_answers').map((a) => a.answer);
const quick = questionsFor('work', 'quick');
const deep = questionsFor('work', 'deep');
/** Longer than typing has to pause before it is saved. */
const PAUSE = 600;

describe('the questions', () => {
  test('every type has its own quick and deep set, and every question is used', () => {
    expect(Object.keys(data.sets).sort()).toEqual(TYPES.map((t) => t.id).sort());
    for (const { id } of TYPES) {
      const all = questionsFor(id, 'deep');
      expect(questionsFor(id, 'quick'), id).toHaveLength(5);
      expect(all.length, id).toBeGreaterThan(10);
      expect(all.slice(0, 5)).toEqual(questionsFor(id, 'quick'));
      expect(new Set(all.map((q) => q.id)).size, id).toBe(all.length);
      expect(all.filter((q) => !q.ask), id).toEqual([]);
      // Even the quick set brings something for each kind of note.
      for (const t of TOPICS) expect(questionsFor(id, 'quick').some((q) => q.topic === t.value), `${id} ${t.value}`).toBe(true);
    }
    const used = new Set(Object.values(data.sets).flatMap((s) => [...s.quick, ...s.deep]));
    expect(Object.keys(data.questions).filter((q) => !used.has(q))).toEqual([]);
  });

  test('questions are short, end as questions, and never ask for growth', () => {
    for (const [id, q] of Object.entries(data.questions)) {
      expect(q.ask.length, id).toBeLessThanOrEqual(80);
      expect(q.ask.endsWith('?'), id).toBe(true);
      expect(JSON.stringify(q), id).not.toMatch(/\bgr[eo]w|journey|passion|shaped you/i);
    }
  });

  test('things that happen once are not asked about days, shifts or a first week', () => {
    const ongoing = ['usual-day', 'first-week', 'hard-day', 'busiest', 'trusted-with', 'without-you', 'paycheck', 'why-start', 'unfixed'];
    for (const t of TYPES.filter((x) => x.once || x.id === 'certification' || x.id === 'conference')) {
      expect(questionsFor(t.id, 'deep').map((q) => q.id).filter((id) => ongoing.includes(id)), t.id).toEqual([]);
    }
  });
});

describe('a session', () => {
  test('typing is in the database before anything is pressed, and the next start continues there', async () => {
    await open('job');
    await click('Quick: 5 questions');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(quick[0]!.ask);
    expect(document.activeElement).toBe(box());
    type('Opened at five.');
    await click('Next');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(quick[1]!.ask);
    expect(document.activeElement).toBe(box());
    type('The man with the dog');
    expect(unsavedNames()).toEqual(['Brainstorm: Barista']);
    await wait(PAUSE);
    // Read while the screen is still open: a killed program never closes it.
    expect(answers()).toEqual(['Opened at five.', 'The man with the dog']);
    expect(unsavedNames()).toEqual([]);

    await open('job');
    await click('Continue at question 2 of 5');
    expect(box().value).toBe('The man with the dog');
    type('The man with the dog, every day.');
    await click('Back');
    expect(box().value).toBe('Opened at five.');
    expect(answers()).toEqual(['Opened at five.', 'The man with the dog, every day.']);
  });

  test('leaving right after typing saves too', async () => {
    await open('job');
    await click('Quick: 5 questions');
    type('Half a');
    await open();
    expect(answers()).toEqual(['Half a']);
    expect(unsavedNames()).toEqual([]);
  });

  test('a save that fails stays on the question, and trying again adds the answer once', async () => {
    await open('job');
    await click('Quick: 5 questions');
    db.failing = (action, table) => action === 'save' && table === 'experience_answers';
    type('Opened at five.');
    await click('Next');
    expect(page()).toContain('The disk is full.');
    expect(page()).toContain('Question 1 of 5');
    expect(box().value).toBe('Opened at five.');
    // Leaving does not lose it either.
    await open();
    expect(unsavedNames()).toEqual(['Brainstorm: Barista']);
    db.failing = () => false;
    await open('job');
    await click('Continue at question 1 of 5');
    expect(box().value).toBe('Opened at five.');
    await click('Next');
    expect(answers()).toEqual(['Opened at five.']);
    expect(page()).toContain('Question 2 of 5');
  });

  test('one vague memory is enough to finish, and going deeper continues the same session', async () => {
    await open('job');
    await click('Quick: 5 questions');
    await click('Skip');
    type('Something about a broken machine');
    await click('Next');
    await click('Skip');
    await click('Skip');
    await click('Finish');
    expect(page()).toContain('What you wrote down');
    expect(page()).toContain('Something about a broken machine');
    expect(answers()).toHaveLength(1);
    await click(`Go deeper: ${deep.length - 5} more questions`);
    expect(page()).toContain(`Question 6 of ${deep.length}`);
    expect(db.live('experience_sessions')).toHaveLength(1);
  });

  test('the privacy reminder comes once', async () => {
    await open('job');
    await click('Quick: 5 questions');
    expect(page()).toContain('could identify a patient');
    await click('Skip');
    expect(page()).not.toContain('could identify a patient');
  });

  test('repeating later keeps the earlier answers, each with its own date', async () => {
    for (const [day, text] of [[21, 'First answer'], [28, 'Second answer']] as const) {
      vi.setSystemTime(new Date(2026, 11, day, 12));
      await open('job');
      await click('Quick: 5 questions');
      type(text);
      await click('Next');
      for (let i = 0; i < 3; i++) await click('Skip');
      await click('Finish');
    }
    await open('job');
    for (const text of ['First answer', 'Second answer', 'Dec 21, 2026', 'Dec 28, 2026']) expect(page()).toContain(text);
    expect(answers()).toEqual(['First answer', 'Second answer']);
  });

  test('changing the type midway goes to a question without an answer', async () => {
    await open('job');
    await click('Quick: 5 questions');
    await click('Skip');
    db.save('experiences', { id: 'job', type: 'award' });
    await open('job');
    await click('Continue at question 1 of 5');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(questionsFor('award', 'quick')[0]!.ask);
  });
});

describe('on the experience', () => {
  beforeEach(async () => {
    await open('job');
    await click('Quick: 5 questions');
    type('Opened at five.');
    await click('Next');
    await click('Stop for now');
  });

  test('an answer can be edited and deleted, and both can be undone', async () => {
    await click(/^Edit the answer/);
    type(' ');
    await click('Save answer');
    expect(page()).toContain('Write something');
    type('Opened at six.');
    await click('Save answer');
    expect(answers()).toEqual(['Opened at six.']);
    expect(page()).toContain('Changed the answer');
    await click('Undo');
    expect(answers()).toEqual(['Opened at five.']);
    await click(/^Delete the answer/);
    expect(answers()).toEqual([]);
    await click('Undo');
    expect(answers()).toEqual(['Opened at five.']);
    expect(page()).toContain('Opened at five.');
  });

  test('cancelling an edit changes nothing and gives the keyboard back', async () => {
    await click(/^Edit the answer/);
    type('Something else');
    await click('Cancel');
    expect(answers()).toEqual(['Opened at five.']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Edit the answer/ }));
  });

  test('a half-changed answer is still there after leaving', async () => {
    await click(/^Edit the answer/);
    type('Opened at');
    await open();
    await open('job');
    expect(box().value).toBe('Opened at');
    expect(answers()).toEqual(['Opened at five.']);
  });

  test('deleting the experience and undoing it brings the answers back', async () => {
    await click('Delete this experience');
    await click('Undo');
    expect(page()).toContain('Opened at five.');
  });

  test('something that has not started is not asked about', async () => {
    db.save('experiences', { id: 'next', type: 'work', title: 'Next job', status: 'planned' });
    await open('next');
    expect(screen.queryByRole('button', { name: /questions/ })).toBeNull();
    expect(page()).toContain('Once this has started');
  });
});
