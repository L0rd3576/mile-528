import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { lastWeek, rangeProblems } from '../../core/dates';
import { dropDrafts, unsavedNames } from '../../core/drafts';
import { useAddress } from '../../core/navigation';
import { loadSettings } from '../../core/settings';
import { testDatabase, type Row } from '../../testing/database';
import module from '.';
import guides from './guides.json';
import { categories, hoursWhen, isOverdue, periodTexts, readHours, totals, typeOf, TYPES, weekHours, type Hours, type HoursFields, type Period } from './log';

/** Outlives the screens, so a test can restart them. */
let db: ReturnType<typeof testDatabase>;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 12) });
  db = testDatabase();
  mockIPC(db.answer);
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
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
async function open(...path: string[]) {
  cleanup();
  location.hash = `#/${['experiences', ...path].join('/')}`;
  render(<App />);
  await settle();
}
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};
const fill = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input, select, textarea' }), { target: { value } });
const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
/** Fills in a date as year, month and day, as far as given. */
const date = (label: RegExp, value: string) => {
  const box = within(screen.getByRole('group', { name: label }));
  const [year = '', month, day] = value.split('-');
  fireEvent.change(box.getByLabelText('Year'), { target: { value: year } });
  if (month) fireEvent.change(box.getByLabelText('Month'), { target: { value: month } });
  if (day) fireEvent.change(box.getByLabelText('Day'), { target: { value: day } });
};
const page = () => document.querySelector('main')!.textContent!;
const stat = (label: RegExp) => screen.getByText(label, { selector: 'dt' }).nextSibling?.textContent;
const live = (table: string) => db.live(table);

async function add(type: string, name: string, more: () => void = () => {}) {
  await open('new');
  fill('Type', type);
  fill(/^(Your role|Name)$/, name);
  more();
  await click('Save experience');
  await settle();
}

describe('calculations', () => {
  const h = (kind: 'done' | 'planned', hours: number, more: Partial<HoursFields> = {}): HoursFields =>
    ({ experience_id: 'e', kind, hours, estimated: 0, start_on: null, end_on: null, note: null, ...more });

  test('completed, estimated and planned hours are kept apart', () => {
    const hours = [h('done', 0.1), h('done', 0.2), h('done', 40, { estimated: 1 }), h('planned', 100, { estimated: 1 })];
    expect(totals(hours, '2026-12-21')).toEqual({ done: 40.3, estimated: 40, planned: 100 });
    expect(totals([], '2026-12-21')).toEqual({ done: 0, estimated: 0, planned: 0 });
  });

  test('planned hours count until the last day their date could mean', () => {
    const plan = [h('planned', 10, { end_on: '2026' })];
    expect(totals(plan, '2026-12-31').planned).toBe(10);
    expect(totals(plan, '2027-01-01')).toEqual({ done: 0, estimated: 0, planned: 0 });
  });

  test('a plan with only a start never counts as past', () => {
    const plan = h('planned', 100, { start_on: '2027-01-10' });
    for (const now of ['2027-01-10', '2027-01-11', '2030-01-01']) {
      expect(isOverdue(plan, now), now).toBe(false);
      expect(totals([plan], now).planned, now).toBe(100);
    }
    expect(hoursWhen(plan)).toBe('From Jan 10, 2027');
    expect(hoursWhen({ ...plan, kind: 'done' })).toBe('Jan 10, 2027');
  });

  test('hours are read as typed or refused', () => {
    expect(['40', ' 7.5 ', '.5', '1,200', '1,200.5'].map(readHours)).toEqual([40, 7.5, 0.5, 1200, 1200.5]);
    for (const bad of ['', '1,5', 'ten', '-3', '1e3', '5h']) expect(readHours(bad), bad).toBeNaN();
  });

  test('ranges are checked only as far as the dates are known', () => {
    expect(rangeProblems('2025-06', '2025')).toEqual({});
    expect(rangeProblems('2025-06', '2025-05').end).toContain('before');
    expect(rangeProblems('-06', '').start).toContain('year');
    expect(rangeProblems('2026', '2026-12-22', '2026-12-21')).toEqual({ start: undefined, end: 'This is in the future.' });
  });

  test('only the last stretch of current work is still going', () => {
    const p = (start_on: string | null, end_on: string | null) => ({ start_on, end_on }) as Period;
    const texts = (...all: Period[]) => periodTexts('current', all).map((t) => t.text);
    expect(texts(p('2026-05', null), p('2024', null), p(null, null))).toEqual(['Dates unknown', '2024, end unknown', 'May 2026 to now']);
  });
});

test('the timeline gets every experience with its dates as they are known', async () => {
  db.save('experiences', { id: 'a', type: 'research', title: 'Lab', status: 'current' });
  db.save('experiences', { id: 'b', type: 'work', title: 'Barista', status: 'finished' });
  db.save('experiences', { id: 'c', type: 'award', title: 'Prize', status: 'finished', received_on: '2024' });
  db.save('experience_periods', { experience_id: 'a', start_on: '2025-06' });
  expect((await module.dated!()).map((d) => [d.title, d.text, d.spans])).toEqual([
    ['Prize', 'Date received: 2024', [{ start: '2024', end: null }]],
    ['Lab', 'Jun 2025 to now', [{ start: '2025-06', end: null, going: true }]],
    ['Barista', 'Dates unknown', []],
  ]);
});

test('a deleted experience is not on the timeline, though its dates stay in the file', async () => {
  await add('research', 'Lab', () => date(/^Started/, '2025-06'));
  await click('Delete this experience');
  expect(live('experience_periods')).toHaveLength(1);
  expect(await module.dated!()).toEqual([]);
  await click('Undo');
  expect((await module.dated!()).map((d) => d.title)).toEqual(['Lab']);
});

describe('types and application categories', () => {
  test('every type has its own id and points only to categories its guide lists', () => {
    expect(new Set(TYPES.map((t) => t.id)).size).toBe(TYPES.length);
    for (const g of ['amcas', 'aacomas'] as const) {
      const unknown = TYPES.map((t) => t[g]).filter((c) => c && !(guides[g].categories as string[]).includes(c));
      expect(unknown).toEqual([]);
    }
  });

  test('names from a guide nobody checked are not shown', () => {
    const type = { ...typeOf('research'), amcas: 'A', aacomas: 'B' };
    const from = { amcas: { name: 'AMCAS', checked: '2026-12-21' }, aacomas: { name: 'AACOMAS', checked: null } };
    expect(categories(type, from)).toEqual([{ guide: 'AMCAS', category: 'A' }]);
  });

  // Fails until someone reads the official guide, corrects guides.json and types.json, and fills in the date.
  test.each(['amcas', 'aacomas'] as const)('%s names were checked against the official guide', (g) => {
    expect(guides[g].checked, `read ${guides[g].source}`).toMatch(/^20\d\d-\d\d-\d\d$/);
    expect(guides[g].categories.length).toBeGreaterThan(0);
    expect(TYPES.filter((t) => !t[g]).map((t) => t.id)).toEqual([]);
  });
});

describe('screens', () => {
  test('a new experience needs a type and a name, and nothing else', async () => {
    await open();
    await click('Add your first experience');
    await click('Save experience');
    expect(page()).toContain('Pick the closest type.');
    expect(page()).toContain('Give it a name.');
    fill('Type', 'shadowing');
    fill('Your role', 'Cardiology shadowing');
    await click('Save experience');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cardiology shadowing');
    expect([live('experiences').length, live('experience_periods').length, live('experience_hours').length]).toEqual([1, 0, 0]);
    expect(await module.hasData()).toBe(true);
  });

  test('every type can be saved with only its name', async () => {
    for (const t of TYPES) await add(t.id, `My ${t.id}`);
    expect(live('experiences').map((e) => e.type)).toEqual(TYPES.map((t) => t.id));
    await open();
    for (const t of TYPES) expect(screen.getByRole('link', { name: `My ${t.id}` })).toBeTruthy();
  });

  test('40 hospital lab hours without session dates, some time last year', async () => {
    await add('clinical-work', 'Hospital lab assistant', () => {
      fill('Status', 'finished');
      date(/^Started/, '2025');
      fill(/^Hours so far/, '40');
    });
    expect(stat(/hours completed, 40 of them estimated/)).toBe('40');
    expect(live('experience_hours')).toMatchObject([{ hours: 40, estimated: 1, start_on: '2025', end_on: null }]);
    expect(page()).toContain('2025, end unknown');
  });

  test('a certification earned through a course', async () => {
    await add('certification', 'EMT certification', () => {
      fill(/^Organization/, 'City College');
      fill(/^Granted by/, 'National registry');
      date(/^Date earned/, '2026-05');
      date(/^Expires/, '2028-03-31');
      date(/^Started/, '2026-01');
      date(/^Ended/, '2026-05');
      fill(/^Hours so far/, '150');
      fireEvent.click(screen.getByRole('checkbox', { name: 'These hours are an estimate' }));
    });
    expect(stat(/^hours completed$/)).toBe('150');
    for (const text of ['City College', 'National registry', 'May 2026', 'Mar 31, 2028', 'Jan 2026 to May 2026']) expect(page()).toContain(text);
  });

  test('one organization with two roles', async () => {
    await add('volunteering', 'Greeter', () => fill(/^Organization/, 'Mercy Hospital'));
    await add('leadership', 'Volunteer coordinator', () => fill(/^Organization/, 'Mercy Hospital'));
    expect(page()).toContain('Also at Mercy Hospital');
    fireEvent.click(screen.getByRole('link', { name: 'Greeter' }));
    await open(live('experiences')[0]!.id);
    expect(screen.getByRole('link', { name: 'Volunteer coordinator' })).toBeTruthy();
  });

  test('work that stopped and started again', async () => {
    await add('work', 'Barista', () => date(/^Started/, '2024-06'));
    await click('Edit Jun 2024 to now');
    date(/^Ended/, '2024-01');
    await click('Save dates');
    expect(page()).toContain('This is before the start.');
    date(/^Ended/, '2024-08');
    await click('Save dates');
    await click('Add dates');
    date(/^Started/, '2026-05-04');
    await click('Save dates');
    expect(page()).toContain('Jun 2024 to Aug 2024');
    expect(page()).toContain('May 4, 2026 to now');
    await click('Delete Jun 2024 to Aug 2024');
    expect(page()).not.toContain('Jun 2024 to Aug 2024Edit');
    await click('Undo');
    expect(screen.getByRole('button', { name: 'Edit Jun 2024 to Aug 2024' })).toBeTruthy();
  });

  test('an award has a date and no hours', async () => {
    await add('award', 'Dean’s list', () => {
      expect(screen.queryByLabelText(/^Hours so far/)).toBeNull();
      date(/^Date received/, '2026');
    });
    expect(screen.queryByRole('heading', { name: 'Hours' })).toBeNull();
    expect(page()).toContain('Date received2026');
    await open();
    expect(page()).toContain('–');
  });

  test('totals follow every edit, delete and undo, and survive a restart', async () => {
    await add('research', 'Assistant');
    const [{ id }] = live('experiences') as [Row];
    await click('Log hours');
    fill('Hours', '25');
    await click('Save hours');
    expect(page()).toContain('A day has 24 hours.');
    fill('Hours', '4.5');
    await click('Save hours');
    expect(live('experience_hours')).toMatchObject([{ start_on: '2026-12-21', estimated: 0, kind: 'done' }]);

    await click('Log hours');
    pick('Past total');
    fill('Hours', '1,200');
    await click('Save hours');
    await click('Log hours');
    pick('Planned');
    fill('Hours', '60');
    date(/^Done by/, '2027-05');
    await click('Save hours');
    expect([stat(/hours completed, 1,200 of them/), stat(/planned/)]).toEqual(['1,204.5', '60']);

    await click(/^Edit 4.5 hours/);
    fill('Hours', '6');
    await click('Save hours');
    expect(live('experience_hours')).toHaveLength(3);
    expect(stat(/hours completed/)).toBe('1,206');
    await click(/^Delete 1,200 hours/);
    expect(stat(/^hours completed$/)).toBe('6');
    await click('Undo');
    expect(stat(/hours completed, 1,200 of them/)).toBe('1,206');

    await click('Delete this experience');
    expect(page()).toContain('Deleted Assistant');
    expect(page()).toContain('No experiences yet');
    await click('Undo');
    expect(stat(/hours completed/)).toBe('1,206');
    await open(id);
    expect([stat(/hours completed/), stat(/planned/)]).toEqual(['1,206', '60']);

    await click('Delete this experience');
    await add('work', 'Barista');
    await open();
    expect(stat(/^hours completed$/)).toBe('0');
  });

  test('a plan whose time has passed stops counting until the user says it happened', async () => {
    await add('research', 'Assistant');
    const [{ id }] = live('experiences') as [Row];
    db.save('experience_hours', { experience_id: id, kind: 'planned', hours: 30, estimated: 1, end_on: '2026-11' });
    await open(id);
    expect([stat(/hours completed/), stat(/planned/)]).toEqual(['0', '0']);
    await click('Count as completed');
    expect(stat(/hours completed, 30 of them/)).toBe('30');
  });

  test('details can be edited, and changing the type loses nothing', async () => {
    await add('certification', 'CPR', () => date(/^Expires/, '2027'));
    const [{ id }] = live('experiences') as [Row];
    await open(id, 'edit');
    fill('Type', 'other');
    fill(/^Notes/, 'Renewed once.');
    await click('Save changes');
    expect(live('experiences')).toMatchObject([{ id, type: 'other', expires_on: '2027', notes: 'Renewed once.' }]);
    expect(page()).toContain('Renewed once.');
  });

  test('a save that fails halfway leaves nothing behind, and trying again adds everything once', async () => {
    const counts = () => ['experiences', 'experience_periods', 'experience_hours'].map((t) => live(t).length);
    db.failing = (action, table) => action === 'save' && table === 'experience_hours';
    await add('work', 'Barista', () => { date(/^Started/, '2024'); fill(/^Hours so far/, '40'); });
    expect(page()).toContain('The disk is full.');
    expect(document.activeElement?.textContent).toContain('This was not saved');
    expect(counts()).toEqual([0, 0, 0]);
    db.failing = () => false;
    await click('Save experience');
    expect(counts()).toEqual([1, 1, 1]);
    expect(stat(/hours completed/)).toBe('40');
  });

  test('a refused form moves the keyboard to its first problem', async () => {
    await open('new');
    screen.getByRole('button', { name: 'Save experience' }).focus();
    await click('Save experience');
    expect(document.activeElement).toBe(screen.getByLabelText('Type'));
    fill('Type', 'work');
    await click('Save experience');
    expect(document.activeElement).toBe(screen.getByLabelText('Your role'));
  });

  test('a day needs a year that can be right', async () => {
    await add('work', 'Barista');
    await click('Log hours');
    fill('Hours', '4');
    fill('Date', '0026-12-20');
    await click('Save hours');
    expect(page()).toContain('Type the year with four digits.');
    fill('Date', '1926-12-20');
    await click('Save hours');
    expect(page()).toContain('This is before 1950.');
    expect(live('experience_hours')).toEqual([]);
    fill('Date', '2026-12-20');
    await click('Save hours');
    expect(live('experience_hours')).toMatchObject([{ start_on: '2026-12-20' }]);
  });

  const value = (label: string | RegExp) => screen.getByLabelText<HTMLInputElement>(label, { selector: 'input, select, textarea' }).value;

  test('a half-filled form is still there after leaving the page, until it is saved or cancelled', async () => {
    await open('new');
    fill('Type', 'work');
    fill('Your role', 'Barista');
    fill(/^Notes/, 'Long notes');
    await open();
    await open('new');
    expect([value('Type'), value('Your role'), value(/^Notes/)]).toEqual(['work', 'Barista', 'Long notes']);
    expect(page()).toContain('not saved yet');
    await click('Cancel');
    await open('new');
    expect(value('Your role')).toBe('');
    await add('work', 'Barista');
    await open('new');
    expect(value('Your role')).toBe('');
  });

  test('half-filled hours survive leaving, and another form in between', async () => {
    await add('work', 'Barista');
    const { id } = live('experiences')[0]!;
    await click('Log hours');
    fill('Hours', '4');
    await open();
    // The form is open again, and midnight does not move the day it was started on.
    on(2026, 12, 22);
    await open(id);
    expect([value('Hours'), value('Date')]).toEqual(['4', '2026-12-21']);
    await click('Add dates');
    date(/^Started/, '2024');
    await click('Save dates');
    await click('Log hours');
    expect(value('Hours')).toBe('4');
    await click('Save hours');
    await click('Log hours');
    expect(value('Hours')).toBe('');
  });

  test('an edit kept from before changes only what was typed, and goes away with its entry', async () => {
    await add('work', 'Barista');
    const { id } = live('experiences')[0]!;
    await open(id, 'edit');
    fill(/^Location/, 'Main Street');
    await open();
    db.save('experiences', { id, notes: 'Added meanwhile' });
    await open(id, 'edit');
    await click('Save changes');
    expect(live('experiences')).toMatchObject([{ location: 'Main Street', notes: 'Added meanwhile' }]);
    await click('Log hours');
    fill('Hours', '4');
    expect(unsavedNames()).toEqual(['Hours for Barista']);
    await click('Delete this experience');
    expect(unsavedNames()).toEqual([]);
  });

  test('data that cannot be read says so, and does not look empty', async () => {
    db.failing = () => true;
    await open();
    expect(page()).toContain('The disk is full.');
    expect(page()).not.toContain('No experiences yet');
    db.failing = () => false;
    await click('Try again');
    expect(page()).toContain('No experiences yet');
    await open('gone');
    expect(page()).toContain('This experience is not here');
  });

  test('the home card shows the totals', async () => {
    await add('work', 'Barista', () => fill(/^Hours so far/, '40'));
    const Card = module.cards![0]!;
    cleanup();
    render(<main><Card /></main>);
    await settle();
    expect([stat(/hours completed/), stat(/current experiences/)]).toEqual(['40', '1']);
  });
});

/** Opens home as after a restart, with the settings read again. */
async function home() {
  cleanup();
  await loadSettings();
  const Card = module.cards![0]!;
  render(<main><Card /></main>);
  await settle();
}
const asks = () => screen.queryByText('Any hours to add from last week?') !== null;
const on = (year: number, month: number, day: number, hour = 12) => vi.setSystemTime(new Date(year, month - 1, day, hour));
const idOf = (title: string) => live('experiences').find((e) => e.title === title)!.id;

describe('quick log', () => {
  const rows = () => screen.queryAllByRole('button', { name: /^Log hours for/ }).map((b) => b.getAttribute('aria-label')!.replace('Log hours for ', ''));
  const key = async (more: object) => { fireEvent.keyDown(window, { altKey: true, ...more }); await settle(); };

  test('by mouse: a click, the number, and saving', async () => {
    await add('work', 'Barista');
    await add('research', 'Assistant');
    await home();
    expect(rows()).toEqual(['Assistant', 'Barista']);
    await click('Log hours for Barista');
    expect(document.activeElement).toBe(screen.getByLabelText('Hours'));
    fill('Hours', '4.5');
    await click('Save hours');
    expect(live('experience_hours')).toMatchObject([{ experience_id: idOf('Barista'), hours: 4.5, start_on: '2026-12-21', end_on: null, kind: 'done', estimated: 0 }]);
    expect(page()).toContain('Saved for Barista');
    expect(rows()).toEqual(['Barista', 'Assistant']);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Log hours for Barista');
    await click('Undo');
    expect(live('experience_hours')).toEqual([]);
    expect(page()).not.toContain('Saved for');
  });

  test('by keyboard: a shortcut, the number, and Enter', async () => {
    await add('work', 'Barista');
    await add('research', 'Assistant');
    await home();
    await key({ code: 'Digit2', ctrlKey: true });
    await key({ code: 'Digit3' });
    expect(screen.queryByLabelText('Hours')).toBeNull();
    await key({ code: 'Digit2' });
    expect(screen.getByRole('heading', { name: 'Log hours for Barista' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Hours'));
    fill('Hours', '3');
    // The open form keeps what is typed.
    await key({ code: 'Digit1' });
    fireEvent.submit(document.querySelector('form')!);
    await settle();
    expect(live('experience_hours')).toMatchObject([{ experience_id: idOf('Barista'), hours: 3 }]);
  });

  test('only current experiences that can have hours are offered, five at most', async () => {
    await add('award', 'Prize');
    await add('work', 'Old job', () => fill('Status', 'finished'));
    await home();
    expect(rows()).toEqual([]);
    expect(page()).toContain('status Current');
    for (const n of [1, 2, 3, 4, 5, 6]) await add('work', `Job ${n}`);
    await home();
    expect(rows()).toEqual(['Job 6', 'Job 5', 'Job 4', 'Job 3', 'Job 2']);
  });
});

describe('weekly catch-up', () => {
  test('several experiences are logged at once, and home stops asking until the next week', async () => {
    await add('work', 'Barista', () => fill(/^Organization/, 'Corner Cafe'));
    await add('research', 'Assistant');
    await add('club', 'Chess');
    await home();
    expect(page()).toContain('Dec 14, 2026 to Dec 20, 2026');
    expect(page()).toContain('Chess, Assistant, and Barista');
    await click('Add hours');
    expect(location.hash).toBe('#/experiences/week');
    await open('week');
    await click('Add these hours');
    expect(page()).toContain('Fill in hours for at least one');
    fill('Barista, Corner Cafe', '169');
    await click('Add these hours');
    expect(page()).toContain('A week has 168 hours.');
    fill('Barista, Corner Cafe', '12.5');
    fill('Assistant', '6');
    await click('Add these hours');
    expect(page()).toContain('Added 18.5 hours');
    const week = { start_on: '2026-12-14', end_on: '2026-12-20', kind: 'done', estimated: 0 };
    expect(live('experience_hours')).toMatchObject([{ ...week, experience_id: idOf('Assistant'), hours: 6 }, { ...week, experience_id: idOf('Barista'), hours: 12.5 }]);
    await home();
    expect(asks()).toBe(false);
    on(2026, 12, 27, 23);
    await home();
    expect(asks()).toBe(false);
    on(2026, 12, 28, 0);
    await home();
    expect(asks()).toBe(true);
  });

  test('it can be dismissed for the week, or turned off and on again', async () => {
    await add('work', 'Barista');
    await home();
    expect(screen.queryByRole('button', { name: 'Fill in last week' })).toBeNull();
    await click('Not this week');
    expect(asks()).toBe(false);
    // Still reachable for anyone who changes their mind.
    expect(screen.getByRole('button', { name: 'Fill in last week' })).toBeTruthy();
    await home();
    expect(asks()).toBe(false);
    on(2027, 1, 4);
    await home();
    expect(asks()).toBe(true);
    await click('Stop asking');
    on(2027, 1, 11);
    await home();
    expect(asks()).toBe(false);
    cleanup();
    const Settings = module.Settings!;
    render(<Settings />);
    fireEvent.click(screen.getByRole('checkbox'));
    await settle();
    await home();
    expect(asks()).toBe(true);
  });

  test('it never asks without an experience that was current that week', async () => {
    await add('award', 'Prize');
    await add('work', 'Old job', () => fill('Status', 'finished'));
    await add('work', 'Next job', () => fill('Status', 'planned'));
    await add('work', 'New job', () => date(/^Started/, '2026-12-21'));
    await home();
    expect(asks()).toBe(false);
    await open('week');
    expect(page()).toContain('No current experiences that week');
    on(2026, 12, 28);
    await home();
    expect(asks()).toBe(true);
    expect(page()).toContain('all on one screen: New job.');
  });

  test('hours that are already logged are shown, so they are not added twice', async () => {
    await add('work', 'Barista', () => fill(/^Hours so far/, '40'));
    const week = lastWeek('2026-12-21');
    const h = (more: Partial<Hours>) => ({ experience_id: 'e', kind: 'done', hours: 4, estimated: 0, start_on: null, end_on: null, updated_at: '2026-12-21T18:00:00Z', ...more }) as Hours;
    const seen = (...hours: Hours[]) => weekHours({ experiences: [], periods: [], hours, sessions: [], answers: [] }, 'e', week);
    expect(seen(h({ start_on: '2026-12-14' }), h({ start_on: '2026-12-20' }), h({ start_on: '2026-12-14', end_on: '2026-12-20' }))).toEqual({ logged: 12, maybe: false });
    expect(seen(h({ start_on: '2026-12-13' }), h({ start_on: '2026-12-21' }), h({}), h({ kind: 'planned', start_on: '2026-12-15' }))).toEqual({ logged: 0, maybe: false });
    expect(seen(h({ start_on: '2026' }))).toEqual({ logged: 0, maybe: true });
    expect(seen(h({ end_on: '2026-12', updated_at: '2026-12-05T18:00:00Z' }))).toEqual({ logged: 0, maybe: false });
    await open('week');
    expect(page()).toContain('A longer total you entered may already include this week.');
  });

  test('a week that fails halfway adds nothing, and trying again adds everything once', async () => {
    await add('work', 'Barista');
    await add('research', 'Assistant');
    await open('week');
    fill('Assistant', '5');
    fill('Barista', '7');
    let saves = 0;
    db.failing = (action, table) => action === 'save' && table === 'experience_hours' && ++saves === 2;
    await click('Add these hours');
    expect(page()).toContain('The disk is full.');
    expect(live('experience_hours')).toEqual([]);
    fill('Assistant', '');
    await click('Add these hours');
    expect(live('experience_hours')).toMatchObject([{ experience_id: idOf('Barista'), hours: 7 }]);
    expect(page()).toContain('Added 7 hours');
  });

  test('a half-filled week keeps its hours and its dates into the next week', async () => {
    await add('work', 'Barista');
    await open('week');
    fill('Barista', '7');
    on(2026, 12, 28);
    await open('week');
    await click('Add these hours');
    expect(live('experience_hours')).toMatchObject([{ hours: 7, start_on: '2026-12-14', end_on: '2026-12-20' }]);
  });
});
