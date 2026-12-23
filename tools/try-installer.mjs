// Installs the previous version when its installer is still in the build folder, saves a style in it, and updates it to the new one.
// Then checks that the saved style shows from the first frame, that the page rendered with its fonts, that the window opens,
// that a missing second backup folder blocks nothing,
// that data is saved, backed up, restored and still there after a restart, that closing backs up the day's work and asks about
// unsaved entries, and that a second copy of the app does not open the same data. It uses a temporary data folder, never the real one.
// Windows only. Run `npm run installer` first. The app stays installed.
// `npm run try-installer -- --no-install` tests the program from `npx tauri build --no-bundle` and leaves the installed app alone.
// Use it for work that is not committed yet: its tables may still change, and an installed copy would update the real data.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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

const powershell = (command) => execFileSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim();
const env = { ...process.env, PREMED_DATA_DIR: dataDir, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` };
/** Clicks the X of the program's window. */
const pressClose = (app) => powershell(`(Get-Process -Id ${app.pid}).CloseMainWindow()`);

/** Opens the app, waits for its first screen, runs `work(page, app)`, and closes its window like a user. */
async function withApp(work, program = exe) {
  const app = spawn(program, [], { stdio: 'ignore', env });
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
    if (!exited) pressClose(app);
    if (!(await until(() => exited, { ms: 25_000 }))) throw new Error('the app did not close');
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
const windowTitle = (app) => powershell(`(Get-Process -Id ${app.pid}).MainWindowTitle`);
/** Finds the program's message window by its class, and reads or presses what is in it through Windows' accessibility interface. */
const inDialog = (app, then) => powershell(`
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  $A = [System.Windows.Automation.AutomationElement]; $S = [System.Windows.Automation.TreeScope]
  $mine = New-Object System.Windows.Automation.PropertyCondition($A::ProcessIdProperty, ${app.pid})
  $box = New-Object System.Windows.Automation.PropertyCondition($A::ClassNameProperty, '#32770')
  $both = New-Object System.Windows.Automation.AndCondition($mine, $box)
  $dialog = $A::RootElement.FindFirst($S::Descendants, $both)
  if ($dialog) { $all = $dialog.FindAll($S::Descendants, [System.Windows.Automation.Condition]::TrueCondition); ${then} }`);
const dialogText = (app) => inDialog(app, '($all | ForEach-Object { $_.Current.Name }) -join " "');
const pressDialogButton = (app, name) => inDialog(app, `
  Add-Type -Namespace Win -Name Api -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr w, int m, IntPtr a, IntPtr b);'
  $button = $all | Where-Object { $_.Current.Name -eq '${name}' -and $_.Current.NativeWindowHandle } | Select-Object -First 1
  if (-not $button) { throw 'no button ${name}' }
  # BM_CLICK
  [void][Win.Api]::SendMessage([IntPtr]$button.Current.NativeWindowHandle, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero)`);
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
    // A topic's text is a separate file, read only when it is opened.
    await page.evaluate("location.hash = '#/mcat'");
    expect('MCAT outline', await shows('content categories'), true);
    await page.evaluate("document.querySelector('main a').click()");
    expect('topic', await shows('Reversible inhibition modes'), true);
    await page.evaluate("[...document.querySelectorAll('main a')].find((a) => a.textContent === 'Mixed inhibition').click()");
    expect('concept with its sources', await shows('10.3389/fmolb.2020.583826'), true);
    console.log('an MCAT topic opened and read');
    await page.evaluate("location.hash = '#/mcat/study'");
    expect('practice menu', await shows("Today's practice"), true);
    expect('the button with the keyboard', await page.evaluate('document.activeElement.textContent'), 'Start');
    // One style, because the first recipe picks any of them.
    await page.evaluate(`document.querySelector('[aria-label="Start Flashcard"]').click()`);
    expect('practice', await shows('How sure are you?'), true);
    await page.evaluate("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Report a problem').click()");
    expect('report form', await shows('What is the problem?'), true);
    await page.evaluate("document.querySelector('button[type=submit]').click()");
    expect('report saved', await shows('Report saved'), true);
    expect('report with its screen', (await call(page, 'query_records', { name: 'mcat_reports', args: {} })).map((r) => `${r.kind} ${!!JSON.parse(r.shown).title}`).join(), 'item true');
    await page.evaluate('document.activeElement.blur()');
    await press('3', 'Digit3', 51);
    await press('Enter', 'Enter', 13, { text: '\r' });
    expect('the answer to a flashcard', await shows('Did you have it?'), true);
    await press('y', 'KeyY', 89);
    expect('the end of the item', await shows('Next item'), true);
    console.log('one MCAT item answered with the keyboard only');
    console.log('timeline set up, with experiences on it, and a suggestion removed');
  });

  // The program is killed while a brainstorm answer is being typed. Nothing but the last moment of typing may be missing.
  const shown = (page, text) => until(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`), { ms: 5000 });
  const pressButton = (page, start) => page.evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.startsWith(${JSON.stringify(start)})).click()`);
  const openTried = async (page) => {
    const { id } = (await call(page, 'list_records', { table: 'experiences' })).find((e) => e.title === 'Try barista');
    await page.evaluate(`location.hash = '#/experiences/${id}'`);
    expect('brainstorm on the experience', await shown(page, 'Brainstorm'), true);
  };
  await withApp(async (page, app) => {
    await openTried(page);
    await pressButton(page, 'Quick');
    expect('first question', await shown(page, 'Question 1 of 5'), true);
    await page.send('Input.insertText', { text: 'Opened at five.' });
    await pressButton(page, 'Next');
    expect('second question', await shown(page, 'Question 2 of 5'), true);
    await page.send('Input.insertText', { text: 'The man with the dog' });
    await new Promise((r) => setTimeout(r, 1500));
    app.kill();
    if (!(await until(() => app.signalCode ?? app.exitCode, { ms: 10_000 }))) throw new Error('the app could not be killed');
  });
  await withApp(async (page) => {
    const answers = await call(page, 'query_records', { name: 'mcat_history', args: { before: '~', size: 5 } });
    expect('MCAT answers after the kill', answers.map((a) => `${a.confidence} ${a.correct} ${!!JSON.parse(a.shown).answer}`).join(), 'confident 1 true');
    await page.evaluate("location.hash = '#/mcat/history'");
    expect('past answers', await shown(page, 'Right, confident'), true);
    await openTried(page);
    expect('first answer after the kill', await shown(page, 'Opened at five.'), true);
    await pressButton(page, 'Continue at question 2 of 5');
    expect('half an answer after the kill', await until(() => page.evaluate("document.querySelector('textarea')?.value"), { ms: 5000 }), 'The man with the dog');
    console.log('a brainstorm killed between answers continued at the same question with everything typed');
  });

  // Work entered today is in a backup in both folders once the app is closed.
  const seconds = [path.join(dataDir, 'backups'), noFolder];
  const files = (folder) => readdirSync(folder).filter((f) => f.endsWith('.db')).sort();
  const latest = files(seconds[0]).filter((f) => f.endsWith('-latest.db'));
  expect('latest backups of the day', latest.length, 1);
  expect('files in the second folder', files(seconds[1]).join(), files(seconds[0]).join());
  for (const folder of seconds) {
    const db = new DatabaseSync(path.join(folder, latest[0]), { readOnly: true });
    expect(`hours in ${folder}`, db.prepare('SELECT sum(hours) AS n FROM experience_hours WHERE deleted_at IS NULL').get().n, 43.5);
    expect(`plans in ${folder}`, db.prepare('SELECT count(*) AS n FROM timeline_plans').get().n, 1);
    db.close();
  }
  console.log("today's work is in the latest backup in both folders after closing");

  await withApp(async (page, app) => {
    // The same data a second time: it says so, and never opens the data or a page.
    const again = spawn(exe, [], { stdio: 'ignore', env });
    try {
      const text = await until(() => dialogText(again), { ms: 15_000 });
      if (!text?.includes('is already open')) throw new Error(`a second copy said: ${text}`);
    } finally {
      again.kill();
    }
    console.log('a second copy does not open the same data');

    // A half-filled form: closing asks first, and going back keeps it.
    await page.evaluate("location.hash = '#/experiences/new'");
    await until(() => page.evaluate("!!document.querySelector('textarea')"), { ms: 5000 });
    await page.evaluate("document.querySelector('textarea').focus()");
    await page.send('Input.insertText', { text: 'Half a note' });
    pressClose(app);
    const asked = await until(() => dialogText(app), { ms: 10_000 });
    if (!asked?.includes('New experience')) throw new Error(`closing with an unsaved form said: ${asked}`);
    pressDialogButton(app, 'Go back');
    await page.evaluate("location.hash = '#/'");
    await until(() => page.evaluate("document.querySelector('h1').textContent === 'Home'"), { ms: 5000 });
    await page.evaluate("location.hash = '#/experiences/new'");
    expect('the note after going back', await until(() => page.evaluate("document.querySelector('textarea')?.value"), { ms: 5000 }), 'Half a note');
    await page.evaluate("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Cancel').click()");
    console.log('closing asked about the unsaved form, and it was still there');
  });
  if (!existsSync(path.join(dataDir, 'data', 'user.db'))) throw new Error('the data was not saved in the temporary folder');
  console.log('data saved, backed up, restored, and still there after a restart');
} finally {
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(0);
