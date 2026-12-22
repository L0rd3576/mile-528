import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { DataStatus, SecondFolder } from '../core/data';
import type { ListedModule } from '../core/module';
import { APP_NAME } from '../core/name';
import { loadSettings } from '../core/settings';
import { dropDrafts, useDraft } from '../core/drafts';
import { testDatabase } from '../testing/database';
import { Page } from '../ui';
import { App } from './App';
import { modules } from './modules';

const daily = { name: 'premed-a-daily.db', madeAt: '2026-12-20T15:00:00.000Z', kind: 'daily' } as const;
const good: DataStatus = { problem: null, backupProblem: null, backupFolder: 'C:/backups', backups: [daily], offer: null };

/** Stands in for the saved data. It outlives the app, so a test can restart it. */
let status: DataStatus;
let second: SecondFolder;
let db: ReturnType<typeof testDatabase>;
let calls: [string, unknown][];
/** What closing the window would ask about. */
let unsaved: string[];
let answer: (cmd: string) => unknown;
/** The style on the page at the moment the window was shown. */
let shownIn: (string | undefined)[];

beforeEach(() => {
  status = good;
  second = { folder: null, problem: null };
  db = testDatabase();
  calls = [];
  unsaved = [];
  answer = () => true;
  shownIn = [];
  modules.length = 0;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  dropDrafts();
  clearMocks();
  location.hash = '';
});

async function start(address = '') {
  cleanup();
  location.hash = address;
  mockIPC((cmd, args) => {
    if (cmd === 'data_status') return status;
    if (cmd === 'second_folder') return second;
    if (cmd === 'show_window') return void shownIn.push(document.documentElement.dataset.style);
    if (cmd === 'list_records') return db.answer(cmd, args);
    if (cmd === 'set_unsaved') return void (unsaved = (args as { names: string[] }).names);
    calls.push([cmd, args]);
    const result = answer(cmd);
    return cmd === 'save_record' ? db.answer(cmd, args) : result;
  });
  await loadSettings();
  render(<App />);
  await act(async () => {});
}
const settings = () => start('#/settings');
const click = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

const sample = (id: string, filled: boolean): ListedModule => ({
  id, name: `The ${id}`,
  Page: ({ path }) => <main><h1>{id} page {path.join('+')}</h1></main>,
  cards: [() => <p>{id} card</p>],
  Settings: () => <p>{id} settings</p>,
  start: { title: `Start ${id}`, text: 'Do this first.', action: `Open ${id}` },
  hasData: async () => filled,
});

test('the app shows its name and moves between screens', async () => {
  modules.push(sample('log', false));
  await start();
  expect(screen.getByText(APP_NAME, { selector: 'span' })).toBeTruthy();
  expect(document.title).toBe(`Home - ${APP_NAME}`);
  expect(heading()).toBe('Home');
  const open = (name: string) => act(async () => {
    location.hash = screen.getByRole('link', { name }).getAttribute('href') ?? '';
    window.dispatchEvent(new Event('hashchange'));
  });
  await open('The log');
  expect(heading()).toBe('log page ');
  document.documentElement.scrollTop = 600;
  await open('Settings');
  expect(heading()).toBe('Settings');
  expect(document.title).toBe(`Settings - ${APP_NAME}`);
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  expect(document.documentElement.scrollTop).toBe(0);
  expect(screen.getByText('log settings')).toBeTruthy();
  await start('#/no-such-place');
  expect(heading()).toBe('Home');
});

test('home without data says what to do, and shows only the cards of modules with data', async () => {
  await start();
  expect(screen.getByRole('button', { name: 'Open settings' })).toBeTruthy();
  modules.push(sample('log', false), sample('exam', false));
  await start();
  expect(screen.getByText('Start exam')).toBeTruthy();
  await click('Open log');
  expect(location.hash).toBe('#/log');
  modules[1] = sample('exam', true);
  await start();
  expect(screen.getByText('exam card')).toBeTruthy();
  expect(screen.queryByText('log card')).toBeNull();
  expect(screen.queryByText('Start log')).toBeNull();
});

test('a module that cannot be read does not hide the others or look like an empty app', async () => {
  modules.push(sample('log', true), { ...sample('exam', false), hasData: async () => { throw 'no table'; } });
  await start();
  expect(screen.getByRole('status').textContent).toContain('The exam: no table');
  expect(screen.getByText('log card')).toBeTruthy();
});

test('style and effects survive a restart, and the window opens in the right style', async () => {
  const look = () => [document.documentElement.dataset.style, document.documentElement.dataset.effects];
  await settings();
  expect(look()).toEqual(['light', 'full']);
  await act(async () => { fireEvent.change(screen.getByLabelText('Style'), { target: { value: 'biomimetic' } }); });
  await act(async () => { fireEvent.click(screen.getByRole('radio', { name: 'Off' })); });
  expect(look()).toEqual(['biomimetic', 'off']);
  document.documentElement.dataset.style = '';
  shownIn = [];
  await start();
  expect(look()).toEqual(['biomimetic', 'off']);
  expect(shownIn).toEqual(['biomimetic']);
});

test('a saved style that no longer exists follows the computer, and draft styles are not offered', async () => {
  db.save('settings', { id: 'style', value: '"gone"' });
  db.save('settings', { id: 'effects', value: '"loud"' });
  await settings();
  expect(document.documentElement.dataset.style).toBe('light');
  expect(screen.getByLabelText<HTMLSelectElement>('Style').value).toBe('');
  expect(screen.queryByRole('option', { name: 'Test' })).toBeNull();
});

test('a look that cannot be saved still applies, and says so', async () => {
  answer = () => { throw 'The disk is full.'; };
  await settings();
  await act(async () => { fireEvent.change(screen.getByLabelText('Style'), { target: { value: 'dark' } }); });
  expect(document.documentElement.dataset.style).toBe('dark');
  expect(await screen.findByText('This choice was not saved')).toBeTruthy();
});

test('a missing second backup folder warns and blocks nothing', async () => {
  second = { folder: 'E:/copies', problem: 'E:/copies cannot be found.' };
  modules.push(sample('log', true));
  await start();
  expect(screen.getByText('The second backup folder is not getting copies')).toBeTruthy();
  expect(screen.getByText('log card')).toBeTruthy();
  await settings();
  expect(screen.getByText('Copies are not being made')).toBeTruthy();
  second = { folder: 'E:/copies', problem: null };
  await click('Try again');
  expect(await screen.findByText('Every backup is also copied to E:/copies')).toBeTruthy();
  expect(screen.queryByText('Copies are not being made')).toBeNull();
});

test('a second backup folder can be picked and stopped', async () => {
  answer = (cmd) => (cmd === 'choose_second_folder' ? { folder: 'E:/copies', problem: null } : { folder: null, problem: null });
  await settings();
  await click('Choose a folder');
  expect(await screen.findByText('Every backup is also copied to E:/copies')).toBeTruthy();
  await click('Stop copying');
  expect(await screen.findByRole('button', { name: 'Choose a folder' })).toBeTruthy();
  answer = () => null;
  await click('Choose a folder');
  expect(await screen.findByRole('button', { name: 'Choose a folder' })).toBeTruthy();
});

test('an empty app offers a backup, and restoring it reads everything again', async () => {
  status = { ...good, offer: daily };
  modules.push(sample('log', false));
  await start();
  answer = () => {
    status = good;
    db.save('settings', { id: 'style', value: '"dark"' });
    modules[0]!.hasData = async () => true;
    return true;
  };
  await click('Restore this backup');
  expect(await screen.findByText('log card')).toBeTruthy();
  expect(calls).toEqual([['restore_data', { backup: daily.name }]]);
  expect(screen.queryByText(/The app is empty/)).toBeNull();
  expect(document.documentElement.dataset.style).toBe('dark');
});

test('Settings lists the backups there are when it is opened', async () => {
  await start();
  status = { ...good, backups: [{ name: 'premed-b-latest.db', madeAt: '2026-12-21T15:00:00.000Z', kind: 'latest' }] };
  await act(async () => { location.hash = '#/settings'; window.dispatchEvent(new Event('hashchange')); });
  expect(screen.getByText('Latest of the day')).toBeTruthy();
});

test('a backup is restored only after confirming', async () => {
  await settings();
  await click(/^Restore Dec/);
  expect(calls).toEqual([]);
  await click('Cancel');
  await click(/^Restore Dec/);
  await click('Restore');
  expect(await screen.findByText('Data restored')).toBeTruthy();
  expect(calls).toEqual([['restore_data', { backup: daily.name }]]);
});

test('a failed restore says why, and closing the file window says nothing', async () => {
  answer = () => { throw 'The file is damaged.'; };
  await settings();
  await click('Restore from a file');
  await click('Choose a file');
  expect(await screen.findByText('The file is damaged.')).toBeTruthy();
  answer = () => false;
  await settings();
  await click('Restore from a file');
  await click('Choose a file');
  expect(await screen.findByRole('button', { name: 'Save a copy' })).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
});

test('data that cannot be opened is explained everywhere, with backups to restore and nothing to export', async () => {
  status = { ...good, problem: 'The file is damaged (page 3).' };
  modules.push(sample('log', true));
  await start('#/log');
  expect(screen.getByRole('status').textContent).toContain('The file is damaged (page 3).');
  expect(screen.queryByText('log card')).toBeNull();
  await click('See backups');
  await settings();
  expect(screen.getByRole('status').textContent).toContain('The file is damaged (page 3).');
  expect(screen.getByRole('button', { name: /^Restore Dec/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Save a copy' })).toBeNull();
});

test('a new screen of the same module starts at its top, unless a field already has the keyboard', async () => {
  modules.push({ ...sample('log', true), Page: ({ path }) => <Page key={path[0]} title={path[0] ?? 'list'}>{path[0] === 'form' && <input autoFocus aria-label="Name" />}</Page> });
  await start('#/log');
  const open = (address: string) => act(async () => { location.hash = address; window.dispatchEvent(new Event('hashchange')); });
  document.documentElement.scrollTop = 600;
  await open('#/log/one');
  expect(document.documentElement.scrollTop).toBe(0);
  expect(document.activeElement?.textContent).toBe('one');
  await open('#/log/form');
  expect(document.activeElement).toBe(screen.getByLabelText('Name'));
});

test('a screen that cannot be drawn leaves the others, Settings and restoring within reach', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  const broken = () => { throw new RangeError('Invalid time value'); };
  modules.push({ ...sample('log', true), Page: broken, Settings: broken, cards: [broken] }, sample('exam', true));
  await start('#/log');
  expect(screen.getByRole('status').textContent).toContain('Invalid time value');
  await click('Open settings');
  await act(async () => { window.dispatchEvent(new Event('hashchange')); });
  expect(heading()).toBe('Settings');
  expect(screen.getByText('exam settings')).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Restore Dec/ })).toBeTruthy();
  await start();
  expect(heading()).toBe('Home');
  expect(screen.getByText('exam card')).toBeTruthy();
  quiet.mockRestore();
});

test('the window knows what is not saved yet, and a restore clears it', async () => {
  function Draft() {
    const draft = useDraft('log/new', 'New entry', { text: '' });
    return <input aria-label="Text" value={draft.values.text} onChange={(e) => draft.set({ text: e.target.value })} />;
  }
  modules.push({ ...sample('log', true), Page: Draft });
  await start('#/log');
  const type = (value: string) => act(async () => { fireEvent.change(screen.getByLabelText('Text'), { target: { value } }); });
  await type('a');
  expect(unsaved).toEqual(['New entry']);
  await type('');
  expect(unsaved).toEqual([]);
  await type('b');
  await settings();
  expect(unsaved).toEqual(['New entry']);
  await click(/^Restore Dec/);
  await click('Restore');
  await screen.findByText('Data restored');
  expect(unsaved).toEqual([]);
});

test('failing backups are reported on home and in settings', async () => {
  status = { ...good, backupProblem: 'The disk is full.' };
  await start();
  expect(screen.getByText('Backups are not working')).toBeTruthy();
  await settings();
  expect(screen.getByText('Backups are not working')).toBeTruthy();
});
