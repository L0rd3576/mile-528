// Saves every sample screen in every look and size to .logs/shots/, using the installed Edge or Chrome.
// Also fails on page errors and on content wider than the window.
// `npm run shots -- timeline` redoes one screen, and `npm run shots -- timeline dark` one screen in one style.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { withPage } from './browser.mjs';
import { until } from './cdp.mjs';

const OUT = '.logs/shots';
const SCREENS = ['home', 'home-log', 'home-start', 'home-none', 'home-lost', 'mcat', 'mcat-log', 'mcat-question', 'mcat-answered', 'experiences', 'experiences-empty', 'experiences-new', 'experiences-restored', 'experiences-week', 'experiences-edit', 'experiences-detail', 'experiences-certification', 'experiences-brainstorm', 'experiences-brainstorm-middle', 'experiences-brainstorm-done', 'experiences-answer', 'experiences-log', 'timeline', 'timeline-graduated', 'timeline-setup', 'timeline-edit', 'library', 'library-topic', 'library-concept', 'library-equation', 'study-menu', 'study-mix', 'study-mix-recognise', 'study-few', 'study-reports', 'study-card', 'study-card-open', 'study-which', 'study-which-wrong', 'study-question', 'study-passage', 'study-choose', 'study-edit', 'study-edit-right', 'study-between', 'study-end', 'study-nothing', 'study-history', 'components', 'settings', 'settings-problem', 'not-drawn'];
const LOOKS = readdirSync('src/themes').filter((d) => existsSync(`src/themes/${d}/style.ts`));
const SIZES = [[1200, 800], [420, 800]];

const wanted = process.argv.slice(2);
const unknown = wanted.filter((w) => !SCREENS.includes(w) && !LOOKS.includes(w));
if (unknown.length) throw new Error(`unknown: ${unknown.join(', ')}. Choose from: ${[...SCREENS, ...LOOKS].join(', ')}`);
const pick = (list) => (list.some((x) => wanted.includes(x)) ? list.filter((x) => wanted.includes(x)) : list);
const screens = pick(SCREENS);

const problems = [];
let saved = 0;

async function shoot(page, look, [width, height], base) {
  await page.send('Runtime.enable');
  await page.send('Page.enable');
  // Scenes show but nothing moves, so nothing is caught halfway.
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const save = async (name, params) => {
    const { data } = await page.send('Page.captureScreenshot', params);
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(data, 'base64'));
    saved++;
  };
  for (const screen of screens) {
    const name = `${screen}.${look}.${width}`;
    // A new query string forces a full load, so nothing carries over between shots.
    await page.send('Page.navigate', { url: `${base}?${name}#${screen}/${look}` });
    const ready = await until(() => page.evaluate(`location.search === '?${name}' && !!document.querySelector('h1') && document.fonts.ready.then(() => document.fonts.size > 0 && document.fonts.status === 'loaded')`), { ms: 8000 });
    if (!ready) {
      problems.push(`${name}: did not render`);
      continue;
    }
    const size = await page.evaluate('({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight })');
    if (size.width > width) problems.push(`${name}: content is ${size.width} wide`);
    await save(name);
    // The window only shows the top, so save the whole page too.
    if (size.height > height) await save(`${name}.full`, { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: size.height, scale: 1 } });
  }
  problems.push(...new Set(page.errors));
}

const server = await createServer({ server: { port: 1421, strictPort: false }, logLevel: 'error' });
await server.listen();
if (!wanted.length) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const base = `${server.resolvedUrls.local[0]}preview.html`;
// Four browsers share the work, however many styles there are.
const left = pick(LOOKS).flatMap((look) => SIZES.map((size) => ({ look, size })));
await Promise.all(Array.from({ length: 4 }, async () => {
  while (left.length) {
    const { look, size } = left.shift();
    await withPage((page) => shoot(page, look, size, base)).catch((e) => problems.push(`${look} ${size[0]}: ${e.message}`));
  }
}));
await server.close();

console.log(`saved ${saved} images to ${OUT}`);
if (problems.length) console.error(`Problems:\n- ${problems.join('\n- ')}`);
process.exit(problems.length ? 1 : 0);
