import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Experiences } from './Experiences';
import { Mcat } from './Mcat';

afterEach(cleanup);
const click = (role: string, name: string) => fireEvent.click(screen.getByRole(role, { name }));

test('a question needs an answer and a confidence before it can be checked', () => {
  render(<Mcat />);
  click('button', 'Start');
  const check = screen.getByRole<HTMLButtonElement>('button', { name: 'Check answer' });
  fireEvent.click(screen.getByLabelText(/200 mM/));
  expect(check.disabled).toBe(true);
  click('radio', 'Guessing');
  expect(check.disabled).toBe(false);
  fireEvent.click(check);
  expect(screen.getByRole('status').textContent).toContain('Correct');
  click('button', 'Back to today');
  expect(screen.getByText('75 minutes left')).toBeTruthy();
});

test('misses can be logged and filtered by confidence', () => {
  render(<Mcat />);
  const rows = () => screen.getByRole('table', { name: 'Missed questions' }).querySelectorAll('tbody tr').length;
  click('radio', 'Guessing');
  expect(rows()).toBe(1);
  click('radio', 'All');
  click('button', 'Log a missed question');
  click('button', 'Save');
  expect(screen.getByText('Pick how sure you were.')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: 'Topic' }), { target: { value: 'Optics' } });
  fireEvent.click(screen.getAllByRole('radio', { name: 'Unsure' })[0]!);
  click('button', 'Save');
  expect(rows()).toBe(8);
});

test('logging hours rejects nonsense, then updates the total', () => {
  render(<Experiences />);
  click('button', 'Log hours');
  fireEvent.change(screen.getByLabelText('Hours'), { target: { value: 'x' } });
  click('button', 'Save hours');
  expect(screen.getByText('Enter hours between 0 and 24.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Hours'), { target: { value: '7' } });
  click('button', 'Save hours');
  expect(screen.getByText('970')).toBeTruthy();
});
