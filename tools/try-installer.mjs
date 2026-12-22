// Installs the built installer for this user, opens the installed app, and checks the page rendered with its fonts.
// Windows only. Run `npm run installer` first. The app stays installed.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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

const app = spawn(exe, [], {
  stdio: 'ignore',
  env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` },
});
let exited = false;
app.on('exit', () => { exited = true; });
app.on('error', (e) => { exited = true; console.error(e.message); });

async function inspect() {
  const page = await connect(PORT);
  if (!page) return null;
  const heading = await page.evaluate("document.querySelector('#root h1')?.textContent ?? ''");
  // Loads the font by name, which fails if the app's security policy blocks it.
  const fonts = await page.evaluate("document.fonts.load('16px Figtree').then((f) => f.length, () => 0)");
  const shot = heading ? await page.send('Page.captureScreenshot') : null;
  page.close();
  return shot && { url: page.url, heading, fonts, shot: shot.data };
}

const seen = await until(inspect, { stop: () => exited });
if (!exited) app.kill();
if (!seen) throw new Error(exited ? 'the app closed by itself' : 'the page did not render within 30 seconds');
if (!seen.fonts) throw new Error('the bundled font did not load');

writeFileSync('src-tauri/target/installed-app.png', Buffer.from(seen.shot, 'base64'));
console.log(`opened ${seen.url}, heading "${seen.heading}", font loaded, screenshot src-tauri/target/installed-app.png`);
process.exit(0);
