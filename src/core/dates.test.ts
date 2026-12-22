import { expect, test } from 'vitest';
import { firstDay, isDate, lastDay, lastWeek, pieces, showDate, today } from './dates';

test('a span is drawn only as far as it is known', () => {
  const now = '2026-12-22';
  const drawn = (start: string | null, end: string | null, going = false) => pieces({ start, end, going }, now).map((p) => `${p.from} ${p.to}${p.rough ? ' rough' : ''}`);
  expect(drawn(null, null, true)).toEqual([]);
  expect(drawn('2025', null)).toEqual(['2025-01-01 2025-12-31 rough']);
  expect(drawn(null, '2025-05')).toEqual(['2025-05-01 2025-05-31']);
  expect(drawn('2025-06', null, true)).toEqual(['2025-06-01 2026-12-22']);
  expect(drawn('2024', '2026-03')).toEqual(['2024-01-01 2024-12-31 rough', '2024-12-31 2026-03-31']);
  expect(drawn('2024-05', '2026')).toEqual(['2024-05-01 2026-01-01', '2026-01-01 2026-12-31 rough']);
  expect(drawn('2025', '2026')).toEqual(['2025-01-01 2025-12-31 rough', '2025-12-31 2026-01-01', '2026-01-01 2026-12-31 rough']);
  expect(drawn('2026', null, true)).toEqual(['2026-01-01 2026-12-22 rough']);
  // Starts in the future although it is called current.
  expect(drawn('2027-02', null, true)).toEqual(['2027-02-01 2027-02-28']);
});

test('last week is the Monday to Sunday before this one, across months, years and clock changes', () => {
  const cases = {
    '2026-12-20': ['2026-12-07', '2026-12-13'], // a Sunday: its own week is not over
    '2026-12-21': ['2026-12-14', '2026-12-20'], // the Monday after
    '2027-01-01': ['2026-12-21', '2026-12-27'],
    '2027-01-04': ['2026-12-28', '2027-01-03'],
    '2024-03-04': ['2024-02-26', '2024-03-03'], // leap year
    '2026-03-09': ['2026-03-02', '2026-03-08'], // US clocks go forward on the 8th
    '2026-11-02': ['2026-10-26', '2026-11-01'], // and back on the 1st
  };
  for (const [now, [start, end]] of Object.entries(cases)) {
    expect(lastWeek(now), now).toEqual({ start, end });
    // The first and last minute of the day, on this computer's clock.
    const [y = 0, m = 0, d] = now.split('-').map(Number);
    for (const time of [[0, 1], [23, 59]] as const) expect(lastWeek(today(new Date(y, m - 1, d, ...time))), now).toEqual({ start, end });
  }
});

test('a date can be a year, a month or a day', () => {
  for (const good of ['2025', '2025-06', '2024-02-29']) expect(isDate(good), good).toBe(true);
  for (const bad of ['', '25', '-06', '2025-13', '2025-00', '2025-02-29', '2025-06-31', '2025-6']) expect(isDate(bad), bad).toBe(false);
});

test('a vague date covers its whole year or month', () => {
  expect([firstDay('2025'), lastDay('2025')]).toEqual(['2025-01-01', '2025-12-31']);
  expect([firstDay('2024-02'), lastDay('2024-02')]).toEqual(['2024-02-01', '2024-02-29']);
  expect([firstDay('2025-06-14'), lastDay('2025-06-14')]).toEqual(['2025-06-14', '2025-06-14']);
  expect(['2025', '2025-06', '2025-06-14'].map(showDate)).toEqual(['2025', 'Jun 2025', 'Jun 14, 2025']);
});

test('a date that cannot exist is shown as it is saved', () => {
  expect(showDate('2026-19-39')).toBe('2026-19-39');
});
