import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { DatedGroup } from '../../core/module';
import { dropDrafts, unsavedNames } from '../../core/drafts';
import { useAddress } from '../../core/navigation';
import { testDatabase } from '../../testing/database';
import module from '.';
import official from './official.json';
import { CALENDARS, cycleStarted, entryYear, KINDS, milestones, planTerms, scoreWarning, suggestionsFor, termAt, type Milestone, type PlanFields } from './plan';

const NOW = '2026-12-22';
const none: PlanFields = { graduated: 0, calendar: null, current_term: null, graduation_term: null, gap_years: null, graduated_on: null, entry_year: null };
const student = (calendar: string, graduation_term: string, gap_years: number): PlanFields => ({ ...none, calendar, current_term: '2026-fall', graduation_term, gap_years });
const graduate = (entry_year: number): PlanFields => ({ ...none, graduated: 1, graduated_on: '2024', entry_year });
const dates = (plan: PlanFields, id: string, now = NOW) => {
  const m = milestones(plan, [], now).shown.find((x) => x.id === id);
  return m && [m.start, m.end, m.basis];
};

describe('dates', () => {
  test.each([
    [0, 2028, '2027-01', '2027-04', '2027-05'],
    [1, 2029, '2028-01', '2028-04', '2028-05'],
    [2, 2030, '2029-01', '2029-04', '2029-05'],
  ])('%i gap years after graduating in spring 2028', (gap, entry, testFrom, testTo, submit) => {
    const plan = student('semester', '2028-spring', gap);
    expect(entryYear(plan)).toBe(entry);
    expect(dates(plan, 'mcat-late')).toEqual([testFrom, testTo, 'suggested']);
    expect(dates(plan, 'amcas-submit')).toEqual([submit, null, 'expected']);
    expect(dates(plan, 'aacomas-opens')).toEqual([submit, null, 'expected']);
    expect(dates(plan, 'amcas-sent')).toEqual([`${entry - 1}-06`, null, 'expected']);
    expect(dates(plan, 'entry')).toEqual([`${entry}-07`, `${entry}-08`, 'suggested']);
  });

  test('someone who already graduated picks the year', () => {
    const plan = graduate(2028);
    expect(entryYear(plan)).toBe(2028);
    expect(dates(plan, 'mcat-late')).toEqual(['2027-01', '2027-04', 'suggested']);
    expect(planTerms(plan)).toEqual([]);
  });

  test('only the published year has exact days', () => {
    const of = (id: string) => suggestionsFor(2027).find((s) => s.id === id);
    expect(['aacomas-opens', 'amcas-opens', 'amcas-submit', 'amcas-sent'].map((id) => [of(id)?.start, of(id)?.basis])).toEqual([
      ['2026-05-04', 'official'], ['2026-05-05', 'official'], ['2026-05-28', 'official'], ['2026-06-26', 'official'],
    ]);
    for (const s of suggestionsFor(2031)) expect(s.start, s.id).toMatch(/^\d{4}-\d\d$/);
    expect(suggestionsFor(2031).filter((s) => s.basis === 'official')).toEqual([]);
  });

  // The last month of a term decides whether medical school can start the same summer.
  test.each([
    ['semester', '2028-spring', 2028], ['semester', '2028-summer', 2029], ['semester', '2027-fall', 2028],
    ['quarter', '2028-winter', 2028], ['quarter', '2028-spring', 2028], ['quarter', '2028-summer', 2029], ['quarter', '2027-fall', 2028],
    ['trimester', '2028-winter', 2028], ['trimester', '2028-spring', 2029], ['trimester', '2027-fall', 2028],
  ])('%s: graduating after %s without a gap year starts in %i', (calendar, term, entry) => {
    expect(entryYear(student(calendar, term, 0))).toBe(entry);
  });

  test('terms run from now to graduation, with summers only where picked', () => {
    const names = (plan: PlanFields) => planTerms(plan).map((t) => t.name);
    expect(names(student('semester', '2027-fall', 0))).toEqual(['Fall 2026', 'Spring 2027', 'Fall 2027']);
    expect(names(student('quarter', '2027-summer', 0))).toEqual(['Fall 2026', 'Winter 2027', 'Spring 2027', 'Summer 2027']);
    expect(names(student('trimester', '2027-fall', 0))).toEqual(['Fall 2026', 'Winter 2027', 'Spring/summer 2027', 'Fall 2027']);
    for (const c of CALENDARS) for (let m = 1; m <= 12; m++) expect(termAt(c.id, `2026-${String(m).padStart(2, '0')}-01`), `${c.id} ${m}`).toBeTruthy();
  });

  test('the earlier MCAT window is offered only while it is ahead', () => {
    expect(dates(student('semester', '2028-spring', 1), 'mcat-early')).toEqual(['2027-08', '2027-09', 'suggested']);
    expect(dates(student('semester', '2028-spring', 0), 'mcat-early')).toBeUndefined();
  });

  test('every suggestion explains itself, has a known kind, and keeps MCAT dates in test months', () => {
    const [from = '', to = ''] = official.mcat.testMonths;
    for (const s of suggestionsFor(2030)) {
      expect(s.why.length, s.id).toBeGreaterThan(20);
      expect(s.why).not.toMatch(/[{}]/);
      expect(KINDS.map((k) => k.value)).toContain(s.kind);
      if (s.kind === 'mcat') expect(s.start.slice(5) >= from && (s.end ?? '').slice(5) <= to, s.id).toBe(true);
    }
    expect(suggestionsFor(2030)).toHaveLength(11);
  });

  test('an old MCAT score is flagged, and the suggested windows are not', () => {
    const taken = (start: string, kind: Milestone['kind'] = 'mcat') => scoreWarning({ id: 'x', kind, title: 'x', note: null, start, end: null, basis: 'own' }, 2028);
    expect(taken('2026-07-01')).toBeNull();
    expect(taken('2026-06-26')).toContain('more than 2 years old');
    expect(taken('2025-01')).toContain('more than 3 years old');
    expect(taken('2024', 'other')).toBeNull();
    for (const m of milestones(graduate(2030), [], NOW).shown) expect(scoreWarning(m, 2030)).toBeNull();
  });

  test('a year whose applications began is recognized', () => {
    expect([cycleStarted(2027, '2026-05-28'), cycleStarted(2027, '2026-05-29'), cycleStarted(2028, NOW)]).toEqual([false, true, false]);
  });
});

let db: ReturnType<typeof testDatabase>;
let groups: () => Promise<DatedGroup[]>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 12) });
  db = testDatabase();
  groups = async () => [];
  mockIPC(db.answer);
});
afterEach(() => {
  cleanup();
  dropDrafts();
  clearMocks();
  vi.useRealTimers();
  location.hash = '';
});

const read = () => groups();
const App = () => <module.Page path={useAddress().slice(1)} dated={read} />;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
async function open(...path: string[]) {
  cleanup();
  location.hash = `#/${['timeline', ...path].join('/')}`;
  render(<App />);
  await settle();
}
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};
const fill = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input, select, textarea' }), { target: { value } });
const date = (label: RegExp, value: string) => {
  const box = within(screen.getByRole('group', { name: label }));
  const [year = '', month = '', day = ''] = value.split('-');
  fireEvent.change(box.getByLabelText('Year'), { target: { value: year } });
  fireEvent.change(box.getByLabelText('Month'), { target: { value: month } });
  if (month) fireEvent.change(box.getByLabelText('Day'), { target: { value: day } });
};
const page = () => document.querySelector('main')!.textContent!;
const row = (title: string) => within(screen.getByRole('table', { name: 'Milestones' })).getByText(title).closest('tr')?.textContent;
async function setUp(gap = '0') {
  await open();
  fill('Last term before you graduate', '2028-spring');
  fill('Years off before medical school', gap);
  await click('Make my timeline');
}

describe('screens', () => {
  test('setup asks, says what follows, and makes the timeline', async () => {
    await open();
    expect(await module.hasData()).toBe(false);
    await click('Make my timeline');
    expect(page()).toContain('Pick a term.');
    fill('Last term before you graduate', '2027-spring');
    expect(page()).toContain('apply in summer 2026 and start medical school in summer 2027');
    expect(page()).toContain('add a gap year');
    fill('Years off before medical school', '1');
    expect(page()).not.toContain('already begun');
    await click('Make my timeline');
    expect(page()).toContain('Applying in summer 2027 to start medical school in summer 2028, after 1 gap year.');
    expect(row('First day to submit AMCAS')).toContain('May 2027, expected');
    expect(row('MCAT, final window')).toContain('Scores take 30 to 35 days');
    expect(await module.hasData()).toBe(true);
  });

  test('setup for someone who graduated starts at the next year still open', async () => {
    await open();
    fireEvent.click(screen.getByRole('radio', { name: 'Already graduated' }));
    expect(screen.getByLabelText<HTMLSelectElement>('Start medical school in').value).toBe('2028');
    date(/^Graduated/, '2024');
    await click('Make my timeline');
    expect(db.live('timeline_plans')).toMatchObject([{ id: 'plan', graduated: 1, graduated_on: '2024', entry_year: 2028, calendar: null }]);
    expect(screen.getByText('Graduated').textContent).toBe('Graduated2024');
  });

  test('another calendar keeps terms it also has, and asks again for ones it lacks', async () => {
    await open();
    fill('Last term before you graduate', '2028-spring');
    fill('Your school uses', 'quarter');
    expect(screen.getByLabelText<HTMLSelectElement>('Last term before you graduate').value).toBe('2028-spring');
    fill('Last term before you graduate', '2028-winter');
    fill('Your school uses', 'semester');
    expect(screen.getByLabelText<HTMLSelectElement>('Last term before you graduate').value).toBe('');
  });

  test('a moved suggestion stays when the setup changes, and the others follow', async () => {
    await setUp();
    await click('Change MCAT, final window');
    date(/^When/, '2027-03-13');
    date(/^Until/, '');
    await click('Save changes');
    expect(row('MCAT, final window')).toContain('Mar 13, 2027Changed by you');
    await open('setup');
    fill('Years off before medical school', '2');
    await click('Save changes');
    expect(row('MCAT, final window')).toContain('Mar 13, 2027');
    expect(row('MCAT, final window')).toContain('The suggestion is Jan 2029 to Apr 2029');
    expect(row('MCAT, final window')).toContain('more than 3 years old');
    expect(row('First day to submit AMCAS')).toContain('May 2029');
    await click('Use the suggestion for MCAT, final window');
    expect(row('MCAT, final window')).toContain('Jan 2029 to Apr 2029');
    await click('Undo');
    expect(row('MCAT, final window')).toContain('Mar 13, 2027');
  });

  test('a removed suggestion stays away until it is brought back, and is worked out again', async () => {
    await setUp();
    await click('Remove Interviews');
    expect(screen.getByText('Removed Interviews')).toBeTruthy();
    await click('Undo');
    expect(row('Interviews')).toContain('Sep 2027 to Feb 2028');
    await click('Remove Interviews');
    await open('setup');
    fill('Years off before medical school', '1');
    await click('Save changes');
    expect(within(screen.getByRole('table', { name: 'Milestones' })).queryByText('Interviews')).toBeNull();
    await click('Bring back Interviews');
    expect(row('Interviews')).toContain('Sep 2028 to Feb 2029Suggested');
  });

  test('a changed suggestion that was removed comes back as the user left it', async () => {
    await setUp();
    await click('Change Interviews');
    date(/^When/, '2027-10');
    await click('Save changes');
    await click('Remove Interviews');
    await click('Bring back Interviews');
    expect(row('Interviews')).toContain('Oct 2027 to Feb 2028Changed by you');
  });

  test('an own event needs a name and a year, and can be removed and brought back', async () => {
    await setUp();
    await click('Add an event');
    await click('Add event');
    expect(page()).toContain('Give it a name.');
    expect(page()).toContain('Fill in at least a year.');
    fill('Name', 'Move closer to family');
    date(/^When/, '2028');
    await click('Add event');
    expect(row('Move closer to family')).toContain('2028Added by you');
    await click('Remove Move closer to family');
    expect(screen.queryByRole('table', { name: 'Removed suggestions' })).toBeNull();
    await click('Undo');
    expect(row('Move closer to family')).toContain('2028');
  });

  test('a failed save keeps what was typed, and a failed removal says so', async () => {
    await setUp();
    db.failing = (action) => action !== 'list';
    await click('Remove Interviews');
    expect(page()).toContain('The disk is full. Nothing was changed.');
    await open('new');
    fill('Name', 'Trip');
    date(/^When/, '2028');
    await click('Add event');
    expect(page()).toContain('This was not saved');
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Trip');
  });

  test('experiences show their dates as they are known, and draw nothing that is not', async () => {
    groups = async () => [{
      name: 'Experiences',
      items: [
        { id: 'a', title: 'Lab', text: '2025, end unknown', href: '#/a', spans: [{ start: '2025', end: null }] },
        { id: 'b', title: 'Club', text: 'Dates unknown', href: '#/b', spans: [{ start: null, end: null }] },
      ],
    }];
    await setUp();
    const lane = (name: string) => screen.getByRole('link', { name }).closest('li')!;
    expect(lane('Lab').textContent).toContain('2025, end unknown');
    expect(lane('Lab').querySelectorAll('.ui-span')).toHaveLength(1);
    expect(lane('Lab').querySelectorAll('.is-rough')).toHaveLength(1);
    expect(lane('Club').textContent).toContain('Dates unknown');
    expect(lane('Club').querySelectorAll('.ui-span, .ui-dot')).toHaveLength(0);
  });

  test('experiences that cannot be read do not hide the timeline', async () => {
    groups = async () => { throw 'no table'; };
    await setUp();
    expect(page()).toContain('Some entries are missing here');
    expect(row('Interviews')).toBeTruthy();
  });

  test('half-filled forms survive leaving, and a removed event takes its form along', async () => {
    await open();
    fill('Last term before you graduate', '2028-spring');
    await open();
    expect(screen.getByLabelText<HTMLSelectElement>('Last term before you graduate').value).toBe('2028-spring');
    await click('Make my timeline');
    await open('new');
    fill('Name', 'Trip');
    await open();
    await open('new');
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Trip');
    await click('Cancel');
    await click('Change Interviews');
    fill('Name', 'My interviews');
    expect(unsavedNames()).toEqual(['Interviews']);
    await open();
    await click('Remove Interviews');
    expect(unsavedNames()).toEqual([]);
  });

  test('an unknown address says so', async () => {
    await setUp();
    await open('gone');
    await click('See the timeline');
    expect(row('Interviews')).toBeTruthy();
  });
});
