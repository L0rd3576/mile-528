import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { styles } from '.';
import { COLORS } from './style';

const read = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = (file: string) => Object.fromEntries([...read(file).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2] ?? '']));

const folders = readdirSync('src/themes').filter((d) => existsSync(`src/themes/${d}/style.ts`));
const base = tokens('src/themes/base/tokens.css');
const known = [...Object.keys(base), ...COLORS.map((c) => `--color-${c}`)];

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
  'text head', 'muted head',
  'nav-text nav', 'nav-muted nav', 'nav-text nav-current',
  'text control-bg', 'muted control-bg', 'accent control-bg',
  'text accent-soft', 'accent accent-soft',
  'on-accent accent', 'on-accent accent-strong',
  'text good-soft', 'good good-soft', 'text bad-soft', 'bad bad-soft',
];
// Edges needed to see a control or a chart mark.
const EDGES = ['control bg', 'control control-bg', 'accent bg'];

/** Splits CSS into its outermost rules, as [selector, body]. */
function rules(css: string) {
  const out: [string, string][] = [];
  let depth = 0;
  let start = 0;
  let open = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{' && depth++ === 0) open = i;
    if (css[i] === '}' && --depth === 0) {
      out.push([css.slice(start, open).trim(), css.slice(open + 1, i)]);
      start = i + 1;
    }
  }
  return out;
}

/** Rules that would still apply while another style is on. */
function leaks(css: string, id: string): string[] {
  return rules(css).flatMap(([selector, body]) => {
    if (/^@(media|supports|container)/.test(selector)) return leaks(body, id);
    if (selector === '@font-face' || selector.startsWith(`@keyframes ${id}-`)) return [];
    // Commas inside :is() do not start a new selector.
    const parts = selector.replace(/\([^()]*\)/g, '').split(',');
    return parts.every((p) => p.trim().startsWith(`[data-style='${id}']`)) ? [] : [selector];
  });
}

test('every style folder is found, and light and dark computers each get one default', () => {
  expect(styles.map((s) => s.id).sort()).toEqual(folders.sort());
  for (const scheme of ['light', 'dark']) {
    expect(styles.filter((s) => s.systemDefault && s.scheme === scheme && !s.draft)).toHaveLength(1);
  }
});

test.each(folders)('%s: sets every color, invents no tokens, and has readable contrast', (id) => {
  const own = tokens(`src/themes/${id}/tokens.css`);
  expect(COLORS.filter((c) => !/^#[0-9a-f]{6}$/i.test(own[`--color-${c}`] ?? ''))).toEqual([]);
  expect(Object.keys(own).filter((name) => !known.includes(name))).toEqual([]);
  const below = (pairs: string[], least: number) => pairs.filter((pair) => {
    const [a, b] = pair.split(' ');
    return !(contrast(own[`--color-${a}`], own[`--color-${b}`]) >= least);
  });
  expect(below(TEXT, 4.5)).toEqual([]);
  expect(below(EDGES, 3)).toEqual([]);
});

test.each(folders)('%s: keeps to itself', (id) => {
  for (const file of globSync(`src/themes/${id}/**/*.css`)) expect(leaks(read(file), id)).toEqual([]);
  // A style that imported a screen would pull that screen into every page. Screen data arrives through ScreenData.
  const imports = globSync(`src/themes/${id}/**/*.{ts,tsx}`)
    .flatMap((file) => [...read(file).matchAll(/(?:from|import)\s*\(?\s*'(\.\.[^']*)'/g)].map((m) => m[1]));
  expect(imports.filter((from) => !/^(\.\.\/)+(style|ui)$/.test(from ?? ''))).toEqual([]);
});

test('the leak check catches unscoped rules', () => {
  expect(leaks("[data-style='a'] .x { top: 0; } .y { top: 0; } @media print { .z { top: 0; } } @keyframes b { to { top: 0; } }", 'a'))
    .toEqual(['.y', '.z', '@keyframes b']);
});

test('the test style changes every shared token', () => {
  const own = tokens('src/themes/test/tokens.css');
  expect(Object.keys(base).filter((name) => !own[name] || own[name] === base[name])).toEqual([]);
});

const sheets = globSync('src/**/*.css').filter((f) => !/[\\/]themes[\\/]/.test(f));

test.each(sheets)('%s uses only defined tokens and no raw sizes or times', (file) => {
  const css = read(file);
  const used = [...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1] ?? '');
  expect(used.filter((name) => !known.includes(name))).toEqual([]);
  const raw = css.split('\n').filter((l) => !l.trim().startsWith('@media') && /(?<![\w-])[\d.]+(px|r?em|pt|ch|m?s)\b/.test(l));
  expect(raw).toEqual([]);
});
