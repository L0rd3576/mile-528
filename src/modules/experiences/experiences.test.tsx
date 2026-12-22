import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useAddress } from '../../core/navigation';
import module from '.';
import guides from './guides.json';
import { categories, periodTexts, rangeProblems, readHours, totals, typeOf, TYPES, type HoursFields, type Period } from './log';

type Row = Record<string, unknown> & { id: string; deleted_at: string | null };
/** Stands in for the database, and outlives the screens, so a test can restart them. */
let db: Record<string, Row[]>;
let failing: (cmd: string, table: string) => boolean;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 12) });
  db = { experiences: [], experience_periods: [], experience_hours: [] };
  failing = () => false;
  let last = 0;
  mockIPC((cmd, args) => {
    const { table, fields, id } = args as { table: string; fields: Partial<Row>; id: string };
    const rows = db[table];
    if (!rows) throw `no table ${table}`;
    if (failing(cmd, table)) throw 'The disk is full.';
    if (cmd === 'list_records') return rows.filter((r) => !r.deleted_at).map((r) => ({ ...r }));
    if (cmd === 'remove_record') return void (rows.find((r) => r.id === id)!.deleted_at = 'now');
    let row = rows.find((r) => r.id === fields.id);
    if (!row) rows.push(row = { id: `${table}-${++last}`, deleted_at: null });
    Object.assign(row, { ...fields, id: row.id, updated_at: new Date().toISOString(), deleted_at: null });
    return { ...row };
  });
});
afterEach(() => {
  cleanup();
  clearMocks();
  vi.useRealTimers();
  location.hash = '';
});

const App = () => <module.Page path={useAddress().slice(1)} />;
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
const live = (table: string) => (db[table] ?? []).filter((r) => !r.deleted_at);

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
    db.experience_hours!.push({ id: 'old', deleted_at: null, experience_id: id, kind: 'planned', hours: 30, estimated: 1, start_on: null, end_on: '2026-11', note: null, updated_at: '2026-01-01T00:00:00Z' });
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

  test('trying again after a failed save keeps what was typed and adds nothing twice', async () => {
    failing = (cmd, table) => cmd === 'save_record' && table === 'experience_hours';
    await add('work', 'Barista', () => { date(/^Started/, '2024'); fill(/^Hours so far/, '40'); });
    expect(page()).toContain('The disk is full.');
    failing = () => false;
    await click('Save experience');
    expect([live('experiences').length, live('experience_periods').length, live('experience_hours').length]).toEqual([1, 1, 1]);
    expect(stat(/hours completed/)).toBe('40');
  });

  test('data that cannot be read says so, and does not look empty', async () => {
    failing = () => true;
    await open();
    expect(page()).toContain('The disk is full.');
    expect(page()).not.toContain('No experiences yet');
    failing = () => false;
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
