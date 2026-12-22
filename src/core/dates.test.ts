import { expect, test } from 'vitest';
import { firstDay, isDate, lastDay, showDate } from './dates';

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
