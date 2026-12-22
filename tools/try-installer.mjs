// Installs the previous version when its installer is still in the build folder, saves a style in it, and updates it to the new one.
// Then checks that the saved style shows from the first frame, that the page rendered with its fonts, that the window opens,
// that a missing second backup folder blocks nothing,
// and that data is saved, backed up, restored and still there after a restart. It uses a temporary data folder, never the real one.
// Windows only. Run `npm run installer` first. The app stays installed.
// `npm run try-installer -- --no-install` tests the program from `npx tauri build --no-bundle` and leaves the installed app alone.
// Use it for work that is not committed yet: its tables may still change, and an installed copy would update the real data.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { connect, until } from './cdp.mjs';

const PORT = 9333;
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const { productName } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
const built = path.resolve('src-tauri/target/release/bundle/nsis');
const versions = readdirSync(built).map((f) => /^(.+)_(\d+\.\d+\.\d+)_x64-setup\.exe$/.exec(f)).filter(Boolean)
  .map(([file, name, v]) => ({ file: path.join(built, file), name, v }));
const installer = versions.find((i) => i.name === productName && i.v === version)?.file;
const byVersion = (a, b) => a.v.localeCompare(b.v, 'en', { numeric: true });
const previous = versions.filter((i) => byVersion(i, { v: version }) < 0).sort(byVersion).at(-1);
const exeOf = (name) => path.join(process.env.LOCALAPPDATA, name, 'premed-app.exe');
const noInstall = process.argv.includes('--no-install');
const exe = noInstall ? path.resolve('src-tauri/target/release/premed-app.exe') : exeOf(productName);

if (!installer && !noInstall) throw new Error(`no installer for ${productName} ${version} in ${built}`);
function install(file, name) {
  execFileSync(file, ['/S'], { timeout: 60_000 });
  if (!existsSync(exeOf(name))) throw new Error(`installer ran but ${exeOf(name)} is missing`);
  console.log(`installed ${path.basename(file)}`);
}

const dataDir = mkdtempSync(path.join(tmpdir(), 'premed-try-'));

/** Opens the app, waits for its first screen, runs `work(page, app)`, and closes the app. */
async function withApp(work, program = exe) {
  const app = spawn(program, [], {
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
      if (await p.evaluate("!!document.querySelector('#root h1')")) return p;
      p.close();
      return null;
    }, { stop: () => exited });
    if (!page) throw new Error(exited ? 'the app closed by itself' : 'the page did not render within 30 seconds');
    const result = await work(page, app);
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
const setting = async (page, id = 'try') => (await call(page, 'list_records', { table: 'settings' })).find((r) => r.id === id)?.value ?? '';
const styleNow = (page) => page.evaluate('document.documentElement.dataset.style');
/** The title of the program's visible window. Hidden windows have none. */
const windowTitle = (app) => execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${app.pid}).MainWindowTitle`], { encoding: 'utf8' }).trim();
/** Loads the page again and lists every style seen in a frame, in order. "none" is a frame with content but no style. */
async function stylesFromFirstFrame(page) {
  await page.send('Page.enable');
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.seen = [];
    const look = () => {
      const style = document.documentElement?.dataset.style;
      const drawn = !!document.querySelector('#root > *');
      const now = style ?? (drawn ? 'none' : null);
      if (now && window.seen.at(-1) !== now) window.seen.push(now);
      requestAnimationFrame(look);
    };
    look();` });
  await page.send('Page.reload');
  await until(() => page.evaluate("window.seen?.length > 0 && !!document.querySelector('#root h1')"), { ms: 10_000 });
  await new Promise((r) => setTimeout(r, 1000));
  return page.evaluate('window.seen.join()');
}
/** Loads the page again at the experiences screen and reads its total of completed hours, or "none" when it is empty. */
async function shownHours(page) {
  await page.evaluate("location.hash = '#/experiences'");
  // Marks the old page, so it is never read by mistake.
  await page.evaluate('window.old = true');
  await page.send('Page.reload');
  return until(() => page.evaluate(`window.old ? null : document.querySelector('.ui-stat dd')?.textContent
    ?? (document.body.innerText.includes('No experiences yet') ? 'none' : null)`), { ms: 10_000 });
}
const expect = (what, seen, wanted) => {
  if (seen !== wanted) throw new Error(`${what}: expected ${wanted}, got ${seen}`);
};

// Not either system style, so it can only come from the saved data.
const STYLE = 'biomimetic';
const noFolder = path.join(dataDir, 'unplugged');
const saveStyle = (page) => call(page, 'save_record', { table: 'settings', fields: { id: 'style', value: JSON.stringify(STYLE) } });

try {
  if (noInstall) {
    console.log(`testing ${exe} without installing it`);
  } else if (previous) {
    install(previous.file, previous.name);
    await withApp(saveStyle, exeOf(previous.name));
  } else {
    console.log('no older installer to update from');
  }
  if (!noInstall) install(installer, productName);
  // The old uninstaller keeps working for a moment after the installer returns.
  const renamed = !noInstall && previous && previous.name !== productName;
  if (renamed && !(await until(() => !existsSync(exeOf(previous.name)), { ms: 20_000 }))) throw new Error(`the app is still installed as ${previous.name} too`);
  if (noInstall || !previous) await withApp(saveStyle);
  mkdirSync(path.join(dataDir, 'backups'), { recursive: true });
  writeFileSync(path.join(dataDir, 'backups', 'second-folder.txt'), noFolder);

  await withApp(async (page, app) => {
    expect('style saved before the update', await styleNow(page), STYLE);
    expect('window title', await until(() => windowTitle(app), { ms: 10_000 }), productName);
    expect('styles from the first frame on', await stylesFromFirstFrame(page), STYLE);
    const second = await call(page, 'second_folder');
    expect('missing second folder', second.problem, `${noFolder} cannot be found.`);
    expect('its warning on home', await page.evaluate("document.body.innerText.includes('second backup folder')"), true);
    console.log(`style kept${previous && !noInstall ? ` through the update from ${previous.v}` : ''} and right from the first frame, missing second folder reported`);

    mkdirSync(noFolder);
    expect('second folder once it is back', (await call(page, 'second_folder')).problem, null);
    expect('copies in it', readdirSync(noFolder).length, readdirSync(path.join(dataDir, 'backups')).filter((f) => f.endsWith('.db')).length);

    // Loads the font by name, which fails if the app's security policy blocks it.
    if (!await page.evaluate("document.fonts.load('16px Figtree').then((f) => f.length, () => 0)")) throw new Error('the bundled font did not load');
    const { data } = await page.send('Page.captureScreenshot');
    writeFileSync('src-tauri/target/installed-app.png', Buffer.from(data, 'base64'));
    console.log(`opened ${page.url}, font loaded, screenshot src-tauri/target/installed-app.png`);

    await call(page, 'save_record', { table: 'settings', fields: { id: 'try', value: '1' } });
    expect('saved setting', await setting(page), '1');
    const { id } = await call(page, 'save_record', { table: 'experiences', fields: { type: 'work', title: 'Try barista', status: 'current' } });
    await call(page, 'save_record', { table: 'experience_hours', fields: { experience_id: id, kind: 'done', hours: 40, estimated: 1, start_on: '2025' } });
    expect('experiences on screen', await shownHours(page), '40');
    const { backups, problem, backupProblem } = await call(page, 'data_status');
    expect('data problem', problem ?? backupProblem, null);
    const daily = backups.find((b) => b.kind === 'daily');
    await call(page, 'restore_data', { backup: daily.name });
    expect('setting after restoring the earlier backup', await setting(page), '');
    expect('experiences after restoring the earlier backup', await shownHours(page), 'none');
    const undo = (await call(page, 'data_status')).backups.find((b) => b.kind === 'before-restore');
    await call(page, 'restore_data', { backup: undo.name });
    expect('setting after undoing the restore', await setting(page), '1');
    expect('experiences after undoing the restore', await shownHours(page), '40');
  });
  await withApp(async (page) => {
    expect('setting after a restart', await setting(page), '1');
    expect('experiences after a restart', await shownHours(page), '40');

    // Quick log with real keys, three actions from home: the shortcut, the number, Enter.
    await page.evaluate("location.hash = '#/'");
    const shows = (text) => until(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`), { ms: 5000 });
    expect('weekly question on home', await shows('Any hours to add from last week?'), true);
    const press = async (key, code, windowsVirtualKeyCode, more = {}) => {
      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode, ...more });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode });
    };
    await press('1', 'Digit1', 49, { modifiers: 1 });
    expect('quick log form', await shows('Log hours for Try barista'), true);
    await page.send('Input.insertText', { text: '3.5' });
    await press('Enter', 'Enter', 13, { text: '\r' });
    expect('quick log message', await shows('Saved for Try barista'), true);
    expect('hours after the quick log', await shownHours(page), '43.5');
    console.log('hours logged from home with the keyboard only');

    await page.evaluate("location.hash = '#/timeline'");
    expect('timeline setup', await shows('Last term before you graduate'), true);
    await page.evaluate(`(() => {
      const last = [...document.querySelectorAll('select')].find((s) => s.options[0]?.text === 'Pick a term');
      last.value = last.options[last.options.length - 1].value;
      last.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    expect('what follows from the setup', await shows('You would apply in summer'), true);
    await page.evaluate("document.querySelector('button[type=submit]').click()");
    expect('suggestions', await shows('First day to submit AMCAS'), true);
    expect('experiences on the timeline', await shows('Try barista'), true);
    await page.evaluate(`document.querySelector('[aria-label="Remove Interviews"]').click()`);
    expect('removed suggestion', await shows('Removed Interviews'), true);
    expect('saved timeline', [(await call(page, 'list_records', { table: 'timeline_plans' })).length, (await call(page, 'list_records', { table: 'timeline_events' })).length].join(), '1,1');
    console.log('timeline set up, with experiences on it, and a suggestion removed');
  });
  if (!existsSync(path.join(dataDir, 'data', 'user.db'))) throw new Error('the data was not saved in the temporary folder');
  console.log('data saved, backed up, restored, and still there after a restart');
} finally {
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(0);
