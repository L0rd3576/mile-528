import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { DataStatus } from '../core/data';
import { App } from './App';

const daily = { name: 'premed-a-daily.db', madeAt: '2026-12-20T15:00:00.000Z', kind: 'daily' } as const;
const good: DataStatus = { problem: null, backupProblem: null, backupFolder: 'C:/backups', backups: [daily] };

let calls: [string, unknown][] = [];
function start(status: DataStatus, answer: (cmd: string) => unknown = () => true) {
  calls = [];
  mockIPC((cmd, args) => {
    if (cmd === 'data_status') return status;
    calls.push([cmd, args]);
    return answer(cmd);
  });
  render(<App />);
}
afterEach(() => {
  cleanup();
  clearMocks();
});
const click = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));

test('the app renders its name', async () => {
  start(good);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Premed App');
  expect(await screen.findByText('Your data')).toBeTruthy();
});

test('a backup is restored only after confirming', async () => {
  start(good);
  await click(/^Restore Dec/);
  expect(calls).toEqual([]);
  await click('Cancel');
  await click(/^Restore Dec/);
  await click('Restore');
  expect(await screen.findByText('Data restored')).toBeTruthy();
  expect(calls).toEqual([['restore_data', { backup: daily.name }]]);
});

test('a failed restore says why, and closing the file window says nothing', async () => {
  start(good, () => { throw 'The file is damaged.'; });
  await click('Restore from a file');
  await click('Choose a file');
  expect(await screen.findByText('The file is damaged.')).toBeTruthy();
  cleanup();
  start(good, () => false);
  await click('Restore from a file');
  await click('Choose a file');
  expect(await screen.findByRole('button', { name: 'Save a copy' })).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
});

test('data that cannot be opened is explained, with backups to restore and nothing to export', async () => {
  start({ ...good, problem: 'The file is damaged (page 3).' });
  expect((await screen.findByRole('status')).textContent).toContain('The file is damaged (page 3).');
  expect(screen.getByRole('button', { name: /^Restore Dec/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Save a copy' })).toBeNull();
});

test('failing backups are reported', async () => {
  start({ ...good, backupProblem: 'The disk is full.' });
  expect(await screen.findByText('Backups are not working')).toBeTruthy();
});
