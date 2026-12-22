// Opens a page in the installed Edge or Chrome, with its own empty profile.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { connect, until } from './cdp.mjs';

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

/** Runs `job` with a page in its own browser. Tabs sharing a browser hang, because hidden ones draw no frames. */
export async function withPage(job) {
  const browserPath = BROWSERS.find((p) => p && existsSync(p));
  if (!browserPath) throw new Error('no Edge or Chrome found, set BROWSER_PATH');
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
    return await job(page);
  } finally {
    page?.send('Browser.close').catch(() => {});
    await until(() => browser.exitCode !== null, { ms: 3000 });
    browser.kill();
    await until(() => { rmSync(profile, { recursive: true, force: true }); return true; }, { ms: 5000 });
  }
}
