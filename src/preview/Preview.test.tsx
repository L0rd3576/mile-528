import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { styles, StyleRoot } from '../themes';
import { Experiences } from './Experiences';
import { Mcat } from './Mcat';
import { Preview } from './Preview';

let reduced = false;
beforeEach(() => {
  reduced = false;
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query.includes('reduced-motion'), addEventListener: () => {}, removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  location.hash = '';
});
const click = (role: string, name: string) => fireEvent.click(screen.getByRole(role, { name }));

// A style may rearrange the screen, but it must still do everything.
describe.each(styles.map((s) => s.id))('MCAT screen in %s', (id) => {
  const open = () => render(<StyleRoot id={id}><Mcat /></StyleRoot>);

  test('a question needs an answer and a confidence before it can be checked', () => {
    open();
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
    fireEvent.click(screen.getByLabelText(/optics questions/));
    expect(screen.getByText('35 minutes left')).toBeTruthy();
  });

  test('misses can be logged and filtered by confidence', () => {
    open();
    const rows = () => screen.getByLabelText('Missed questions').querySelectorAll('tbody tr, li').length;
    click('radio', 'Guessing');
    expect(rows()).toBe(1);
    click('radio', 'All');
    click('button', 'Log a missed question');
    click('button', 'Save');
    expect(screen.getByText('Pick how sure you were.')).toBeTruthy();
    const form = screen.getByRole('textbox', { name: 'Topic' });
    fireEvent.change(form, { target: { value: 'Optics' } });
    fireEvent.click(form.closest('form')!.querySelectorAll('input[type=radio]')[1]!);
    click('button', 'Save');
    expect(rows()).toBe(8);
  });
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

describe('effects', () => {
  const level = () => document.documentElement.dataset.effects;
  const scene = () => document.querySelector('.st-scene');
  const show = (address: string) => { location.hash = address; render(<Preview />); };

  test('full moves, calm holds still, off removes the scene', () => {
    show('mcat/test');
    expect([level(), !!scene()]).toEqual(['full', true]);
    cleanup();
    show('mcat/test/calm');
    expect([level(), !!scene()]).toEqual(['calm', true]);
    cleanup();
    show('mcat/test/off');
    expect([level(), !!scene()]).toEqual(['off', false]);
  });

  test('reduced motion turns full into calm', () => {
    reduced = true;
    show('mcat/test');
    expect(level()).toBe('calm');
  });

  test('the scene holds still during a question and moves again after', () => {
    show('mcat/test');
    click('button', 'Start');
    expect(level()).toBe('calm');
    click('button', 'Back to today');
    expect(level()).toBe('full');
  });
});

test('tuning a color changes the page at once, and does not follow you to another style', () => {
  const accent = () => document.documentElement.style.getPropertyValue('--color-accent');
  location.hash = 'components/light';
  render(<Preview />);
  click('button', 'Tune colors');
  fireEvent.input(screen.getByLabelText('accent'), { target: { value: '#ff0000' } });
  expect(accent()).toBe('#ff0000');
  expect(screen.getByText('--color-accent: #ff0000;')).toBeTruthy();
  act(() => {
    location.hash = 'components/dark';
    window.dispatchEvent(new Event('hashchange'));
  });
  expect(document.documentElement.dataset.style).toBe('dark');
  expect(accent()).toBe('');
});
