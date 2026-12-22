// Installs the built installer for this user, opens the installed app, and checks that the page rendered with its fonts
// and that data is saved, backed up, restored and still there after a restart. It uses a temporary data folder, never the real one.
// Windows only. Run `npm run installer` first. The app stays installed.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { connect, until } from './cdp.mjs';

const PORT = 9333;
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const { productName } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
const installer = path.resolve(`src-tauri/target/release/bundle/nsis/${productName}_${version}_x64-setup.exe`);
const exe = path.join(process.env.LOCALAPPDATA, productName, 'premed-app.exe');

if (!existsSync(installer)) throw new Error(`no installer at ${installer}`);
execFileSync(installer, ['/S'], { timeout: 60_000 });
if (!existsSync(exe)) throw new Error(`installer ran but ${exe} is missing`);
console.log(`installed ${exe}`);

const dataDir = mkdtempSync(path.join(tmpdir(), 'premed-try-'));

/** Opens the app, waits for the data section, runs `work(page)`, and closes the app. */
async function withApp(work) {
  const app = spawn(exe, [], {
    stdio: 'ignore',
    env: { ...process.env, PREMED_DATA_DIR: dataDir, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` },
  });
  let exited = false;
  const closed = new Promise((resolve) => {
    app.on('exit', resolve);
    app.on('error', (e) => { console.error(e.message); resolve(); });
  }).then(() => { exited = true; });
  try {
    const page = await until(async () => {
      const p = await connect(PORT);
      if (!p) return null;
      if (await p.evaluate("!!document.querySelector('#root h1') && !!document.querySelector('#root h2')")) return p;
      p.close();
      return null;
    }, { stop: () => exited });
    if (!page) throw new Error(exited ? 'the app closed by itself' : 'the page did not render within 30 seconds');
    const result = await work(page);
    page.close();
    return result;
  } finally {
    if (!exited) app.kill();
    await closed;
    // The next start needs the port, which the page's own process holds a little longer.
    await until(async () => !(await fetch(`http://127.0.0.1:${PORT}/json`).catch(() => null)), { ms: 10_000 });
  }
}

const call = (page, command, args = {}) => page.evaluate(`window.__TAURI_INTERNALS__.invoke('${command}', ${JSON.stringify(args)})`);
const setting = async (page) => (await call(page, 'list_records', { table: 'settings' }))?.map((r) => r.value).join();
const expect = (what, seen, wanted) => {
  if (seen !== wanted) throw new Error(`${what}: expected ${wanted}, got ${seen}`);
};

try {
  await withApp(async (page) => {
    // Loads the font by name, which fails if the app's security policy blocks it.
    if (!await page.evaluate("document.fonts.load('16px Figtree').then((f) => f.length, () => 0)")) throw new Error('the bundled font did not load');
    const { data } = await page.send('Page.captureScreenshot');
    writeFileSync('src-tauri/target/installed-app.png', Buffer.from(data, 'base64'));
    console.log(`opened ${page.url}, font loaded, screenshot src-tauri/target/installed-app.png`);

    await call(page, 'save_record', { table: 'settings', fields: { id: 'try', value: '1' } });
    expect('saved setting', await setting(page), '1');
    const { backups, problem, backupProblem } = await call(page, 'data_status');
    expect('data problem', problem ?? backupProblem, null);
    expect('backups', backups.length, 1);
    await call(page, 'restore_data', { backup: backups[0].name });
    expect('setting after restoring the earlier backup', await setting(page), '');
    const undo = (await call(page, 'data_status')).backups.find((b) => b.kind === 'before-restore');
    await call(page, 'restore_data', { backup: undo.name });
    expect('setting after undoing the restore', await setting(page), '1');
  });
  await withApp(async (page) => expect('setting after a restart', await setting(page), '1'));
  if (!existsSync(path.join(dataDir, 'data', 'user.db'))) throw new Error('the data was not saved in the temporary folder');
  console.log('data saved, backed up, restored, and still there after a restart');
} finally {
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(0);
