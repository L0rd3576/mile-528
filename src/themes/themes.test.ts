import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function tokens(theme: string, mode: string) {
  const found: Record<string, string> = {};
  for (const [, selector = '', body = ''] of read(`src/themes/${theme}.css`).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selector.includes('data-mode') && !selector.includes(`'${mode}'`)) continue;
    for (const [, name = '', value = ''] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) found[name] = value;
  }
  return found;
}

const STYLES = { light: tokens('plain', 'light'), dark: tokens('plain', 'dark'), test: tokens('test', 'light') };
const styles = Object.entries(STYLES);

function luminance(hex = '') {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a?: string, b?: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Every text-on-background pair the components use, as "text background".
const TEXT = [
  'text bg', 'muted bg', 'accent bg', 'good bg', 'bad bg',
  'text nav', 'muted nav',
  'text control-bg', 'muted control-bg', 'accent control-bg',
  'text accent-soft', 'accent accent-soft',
  'on-accent accent', 'on-accent accent-strong',
  'text good-soft', 'good good-soft', 'text bad-soft', 'bad bad-soft',
];
// Edges needed to see a control or a chart mark.
const EDGES = ['control bg', 'control control-bg', 'accent bg'];

test.each(styles)('%s: text meets WCAG AA and control edges reach 3:1', (_, t) => {
  const below = (pairs: string[], least: number) => pairs.filter((pair) => {
    const [a, b] = pair.split(' ');
    return !(contrast(t[`--color-${a}`], t[`--color-${b}`]) >= least);
  });
  expect(below(TEXT, 4.5)).toEqual([]);
  expect(below(EDGES, 3)).toEqual([]);
});

test('every theme defines the same tokens, and the test theme changes every one', () => {
  const wanted = Object.keys(STYLES.light).sort();
  for (const [, t] of styles) expect(Object.keys(t).sort()).toEqual(wanted);
  expect(wanted.filter((n) => STYLES.light[n] === STYLES.test[n])).toEqual([]);
});

const sheets = globSync('src/**/*.css').filter((f) => !/[\\/]themes[\\/]/.test(f));

test.each(sheets)('%s uses only defined tokens and no raw sizes or times', (file) => {
  const css = read(file);
  const used = [...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1] ?? '');
  expect(used.filter((n) => !(n in STYLES.light))).toEqual([]);
  const raw = css.split('\n').filter((l) => !l.trim().startsWith('@media') && /(?<![\w-])[\d.]+(px|r?em|pt|ch|m?s)\b/.test(l));
  expect(raw).toEqual([]);
});
