// Saves every sample screen in every look and size to .logs/shots/, using the installed Edge or Chrome.
// Also fails on page errors and on content wider than the window. `npm run shots -- timeline` redoes one screen.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
import { connect, until } from './cdp.mjs';

const OUT = '.logs/shots';
const SCREENS = ['mcat', 'mcat-log', 'mcat-question', 'mcat-answered', 'experiences', 'experiences-log', 'timeline', 'components'];
const LOOKS = readdirSync('src/themes').filter((d) => existsSync(`src/themes/${d}/style.ts`));
const SIZES = [[1200, 800], [420, 800]];
const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

const wanted = process.argv.slice(2);
const screens = wanted.length ? SCREENS.filter((s) => wanted.includes(s)) : SCREENS;
if (!screens.length) throw new Error(`no such screen, choose from: ${SCREENS.join(', ')}`);
const browserPath = BROWSERS.find((p) => p && existsSync(p));
if (!browserPath) throw new Error('no Edge or Chrome found, set BROWSER_PATH');

/** Runs `job` with a page in its own browser. Tabs sharing a browser hang, because hidden ones draw no frames. */
async function withPage(job) {
  const profile = mkdtempSync(path.join(tmpdir(), 'premed-shots-'));
  const browser = spawn(browserPath, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--hide-scrollbars', 'about:blank',
  ], { stdio: 'ignore' });
  let page;
  try {
    // The browser picks a free port and writes it to its profile folder.
    page = await until(() => connect(readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]), { ms: 15_000 });
    if (!page) throw new Error('the browser did not start');
    await job(page);
  } finally {
    page?.send('Browser.close').catch(() => {});
    await until(() => browser.exitCode !== null, { ms: 3000 });
    browser.kill();
    await until(() => { rmSync(profile, { recursive: true, force: true }); return true; }, { ms: 5000 });
  }
}

const problems = [];
let saved = 0;

async function shoot(page, look, base) {
  await page.send('Runtime.enable');
  await page.send('Page.enable');
  // Scenes show but nothing moves, so nothing is caught halfway.
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const save = async (name, params) => {
    const { data } = await page.send('Page.captureScreenshot', params);
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(data, 'base64'));
    saved++;
  };
  for (const [width, height] of SIZES) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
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
  }
  problems.push(...new Set(page.errors));
}

const server = await createServer({ server: { port: 1421, strictPort: false }, logLevel: 'error' });
await server.listen();
if (!wanted.length) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const base = `${server.resolvedUrls.local[0]}preview.html`;
const runs = await Promise.allSettled(LOOKS.map((look) => withPage((page) => shoot(page, look, base))));
runs.forEach((r, i) => { if (r.status === 'rejected') problems.push(`${LOOKS[i]}: ${r.reason.message}`); });
await server.close();

console.log(`saved ${saved} images to ${OUT}`);
if (problems.length) console.error(`Problems:\n- ${problems.join('\n- ')}`);
process.exit(problems.length ? 1 : 0);
