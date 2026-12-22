// Measures what screenshots and unit tests cannot: whether a style is smooth, fully still when asked, and readable over its scene.
// `npm run scene` compares every finished style. `npm run scene -- biomimetic` measures one.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { withPage } from './browser.mjs';
import { until } from './cdp.mjs';

const all = readdirSync('src/themes').filter((d) => existsSync(`src/themes/${d}/style.ts`));
const wanted = process.argv.slice(2);
const finished = (look) => !readFileSync(`src/themes/${look}/style.ts`, 'utf8').includes('draft: true');
const looks = all.filter((look) => (wanted.length ? wanted.includes(look) : finished(look)));
if (!looks.length) throw new Error(`no such style, choose from: ${all.join(', ')}`);
const LARGE = [1920, 1080];
const SIZES = [LARGE, [1200, 800], [420, 800]];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];

// These functions run inside the page.
function startFrames() {
  const times = [];
  window.frameTimes = times;
  let last = 0;
  const step = (now) => {
    if (last) times.push(now - last);
    last = now;
    if (window.frameTimes === times) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function stopFrames() {
  const times = window.frameTimes;
  window.frameTimes = null;
  return times;
}
function headBox() {
  for (const e of document.querySelectorAll('.ui-page-head > div > *')) e.style.visibility = 'hidden';
  const { x, y, width, height } = document.querySelector('.ui-page-head > div').getBoundingClientRect();
  return { x, y, width, height, scale: 1 };
}
async function lowestContrast(png) {
  const light = (rgb) => {
    const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  const texts = [...document.querySelectorAll('.ui-page-head > div > *')].map((e) => {
    e.style.visibility = '';
    return light(getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
  });
  let low = 21;
  for (let i = 0; i < data.length; i += 4) {
    const back = light([data[i], data[i + 1], data[i + 2]]);
    for (const text of texts) low = Math.min(low, (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05));
  }
  return low;
}
const running = () => document.getAnimations().filter((a) => a.playState === 'running').length;

const call = (page, fn, arg) => page.evaluate(`(${fn})(${arg === undefined ? '' : JSON.stringify(arg)})`);
const picture = async (page, params) => (await page.send('Page.captureScreenshot', params)).data;
const resize = (page, [width, height]) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

let visits = 0;
async function open(page, base, address, reduced = false) {
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  const query = `?${++visits}`;
  await page.send('Page.navigate', { url: `${base}${query}#${address}` });
  const ready = await until(() => page.evaluate(`location.search === '${query}' && !!document.querySelector('h1') && document.fonts.status === 'loaded'`), { ms: 10_000 });
  if (!ready) throw new Error(`${address} did not render`);
}

/** Reports the time between frames while `work` runs. */
async function frames(page, name, work) {
  await call(page, startFrames);
  await work();
  const times = (await call(page, stopFrames)).sort((a, b) => a - b);
  const at = (share) => times[Math.floor((times.length - 1) * share)].toFixed(1);
  console.log(`  ${name}: ${times.length} frames, median ${at(0.5)} ms, 95th percentile ${at(0.95)} ms, longest ${at(1)} ms, ${times.filter((t) => t > 25).length} over 25 ms`);
}

async function scroll(page) {
  for (let i = 0; i < 120; i++) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 600, deltaX: 0, deltaY: i < 60 ? 40 : -40 });
    await wait(16);
  }
}

async function type(page) {
  await page.evaluate("document.querySelector('.ui-form input').focus()");
  const text = 'competitive inhibition raises apparent Km '.repeat(2);
  for (const key of text) {
    await page.send('Input.dispatchKeyEvent', { type: 'char', text: key });
    await wait(25);
  }
  const typed = await page.evaluate("document.querySelector('.ui-form input').value");
  if (!typed.includes(text)) problems.push('typing did not reach the field');
}

/** Must run alone: anything else using the computer would change the times. */
async function timing(page, look, base) {
  await resize(page, LARGE);
  await open(page, base, `mcat-log/${look}`);
  await frames(page, 'opening', () => wait(4500));
  console.log(`  moving parts: ${await call(page, running)}`);
  writeFileSync(`.logs/shots/scene.${look}.png`, Buffer.from(await picture(page), 'base64'));
  await frames(page, 'resting', () => wait(3000));
  await frames(page, 'scrolling', () => scroll(page));
  await frames(page, 'typing', () => type(page));
}

/** Samples several moments, because the scene keeps changing behind the text. */
async function readable(page, look, base, size) {
  await resize(page, size);
  let low = 21;
  for (const screen of ['mcat', 'experiences', 'mcat-question']) {
    await open(page, base, `${screen}/${look}`);
    const moves = (await call(page, running)) > 0;
    for (let i = 0; i < (moves ? 4 : 1); i++) {
      if (moves) await wait(1500);
      low = Math.min(low, await call(page, lowestContrast, await picture(page, { clip: await call(page, headBox) })));
    }
  }
  if (low < 4.5) problems.push(`${look}: page titles are hard to read over the scene (${low.toFixed(2)}, needs 4.5)`);
  return `${look}: lowest contrast of page titles over the scene, ${size[0]} wide: ${low.toFixed(2)}`;
}

async function stillness(page, look, base) {
  await resize(page, LARGE);
  const results = [];
  for (const [name, address, reduced] of [
    ['off', `mcat/${look}/off`], ['calm', `mcat/${look}/calm`], ['reduced motion', `mcat/${look}`, true], ['question', `mcat-question/${look}`],
  ]) {
    await open(page, base, address, reduced);
    await wait(500);
    const before = await picture(page);
    await wait(2000);
    const still = before === (await picture(page)) && (await call(page, running)) === 0;
    results.push(`${name} ${still ? 'fully still' : 'MOVES'}`);
    if (!still) problems.push(`${look}: something moves with ${name}`);
  }
  return `${look}: ${results.join(', ')}`;
}

mkdirSync('.logs/shots', { recursive: true });
const server = await createServer({ server: { port: 1423, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = `${server.resolvedUrls.local[0]}preview.html`;
const run = (look, job, ...rest) => withPage(async (page) => {
  await page.send('Page.enable');
  return job(page, look, base, ...rest);
}).catch((e) => { problems.push(`${look}: ${e.message}`); });

for (const look of looks) {
  console.log(look);
  await run(look, timing);
}
// The rest does not depend on speed, so four browsers share it.
const jobs = looks.flatMap((look) => [() => run(look, stillness), ...SIZES.map((size) => () => run(look, readable, size))]);
await Promise.all(Array.from({ length: 4 }, async () => {
  while (jobs.length) {
    const line = await jobs.shift()();
    if (line) console.log(line);
  }
}));
await server.close();
if (problems.length) console.error(`Problems:\n- ${problems.join('\n- ')}`);
process.exit(problems.length ? 1 : 0);
