import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { DataStatus, SecondFolder } from '../core/data';
import type { ListedModule } from '../core/module';
import { APP_NAME } from '../core/name';
import { loadSettings } from '../core/settings';
import { App } from './App';
import { modules } from './modules';

const daily = { name: 'premed-a-daily.db', madeAt: '2026-12-20T15:00:00.000Z', kind: 'daily' } as const;
const good: DataStatus = { problem: null, backupProblem: null, backupFolder: 'C:/backups', backups: [daily], offer: null };

/** Stands in for the saved data. It outlives the app, so a test can restart it. */
let status: DataStatus;
let second: SecondFolder;
let saved: Record<string, string>;
let calls: [string, unknown][];
let answer: (cmd: string) => unknown;
/** The style on the page at the moment the window was shown. */
let shownIn: (string | undefined)[];

beforeEach(() => {
  status = good;
  second = { folder: null, problem: null };
  saved = {};
  calls = [];
  answer = () => true;
  shownIn = [];
  modules.length = 0;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  clearMocks();
  location.hash = '';
});

async function start(address = '') {
  cleanup();
  location.hash = address;
  mockIPC((cmd, args) => {
    const { table, fields } = (args ?? {}) as { table?: string; fields?: { id: string; value: string } };
    if (cmd === 'data_status') return status;
    if (cmd === 'second_folder') return second;
    if (cmd === 'show_window') return void shownIn.push(document.documentElement.dataset.style);
    if (cmd === 'list_records' && table === 'settings') return Object.entries(saved).map(([id, value]) => ({ id, value }));
    calls.push([cmd, args]);
    const result = answer(cmd);
    if (cmd === 'save_record' && fields) saved[fields.id] = fields.value;
    return result;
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
  expect(document.title).toBe(APP_NAME);
  expect(heading()).toBe('Home');
  const open = (name: string) => act(async () => {
    location.hash = screen.getByRole('link', { name }).getAttribute('href') ?? '';
    window.dispatchEvent(new Event('hashchange'));
  });
  await open('The log');
  expect(heading()).toBe('log page ');
  await open('Settings');
  expect(heading()).toBe('Settings');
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
  saved = { style: '"gone"', effects: '"loud"' };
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
    saved = { style: '"dark"' };
    modules[0]!.hasData = async () => true;
    return true;
  };
  await click('Restore this backup');
  expect(await screen.findByText('log card')).toBeTruthy();
  expect(calls).toEqual([['restore_data', { backup: daily.name }]]);
  expect(screen.queryByText(/The app is empty/)).toBeNull();
  expect(document.documentElement.dataset.style).toBe('dark');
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

test('failing backups are reported on home and in settings', async () => {
  status = { ...good, backupProblem: 'The disk is full.' };
  await start();
  expect(screen.getByText('Backups are not working')).toBeTruthy();
  await settings();
  expect(screen.getByText('Backups are not working')).toBeTruthy();
});
