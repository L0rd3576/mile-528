// Installs the built installer for this user, opens the installed app, and checks the page rendered.
// Windows only. Run `npm run installer` first. The app stays installed.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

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

async function send(socket, method, params = {}) {
  const id = Math.floor(Math.random() * 1e9);
  return new Promise((resolve) => {
    const listen = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id !== id) return;
      socket.removeEventListener('message', listen);
      resolve(message.result);
    };
    socket.addEventListener('message', listen);
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function inspect() {
  const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  const page = pages.find((p) => p.type === 'page');
  if (!page) return null;
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const { result } = await send(socket, 'Runtime.evaluate', { expression: "document.querySelector('#root h1')?.textContent ?? ''" });
  const shot = result.value ? await send(socket, 'Page.captureScreenshot') : null;
  socket.close();
  return shot && { url: page.url, heading: result.value, shot: shot.data };
}

let seen = null;
const deadline = Date.now() + 30_000;
while (!seen && !exited && Date.now() < deadline) {
  seen = await inspect().catch(() => null);
  if (!seen) await new Promise((r) => setTimeout(r, 300));
}
if (!exited) app.kill();
if (!seen) throw new Error(exited ? 'the app closed by itself' : 'the page did not render within 30 seconds');

writeFileSync('src-tauri/target/installed-app.png', Buffer.from(seen.shot, 'base64'));
console.log(`opened ${seen.url}, heading "${seen.heading}", screenshot src-tauri/target/installed-app.png`);
process.exit(0);
