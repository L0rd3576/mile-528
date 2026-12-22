// @vitest-environment node
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { afterAll, expect, test, vi } from 'vitest';
import { COLORS } from './style';

// Works on a copy of src, so other checks running now never see the extra folder.
mkdirSync('.logs', { recursive: true });
const root = mkdtempSync(path.resolve('.logs/styles-'));
cpSync('src', path.join(root, 'src'), { recursive: true });
cpSync('content', path.join(root, 'content'), { recursive: true });
cpSync('docs/mcat-outline.json', path.join(root, 'docs/mcat-outline.json'));
cpSync('src-tauri/tauri.conf.json', path.join(root, 'src-tauri/tauri.conf.json'));
afterAll(() => {
  vi.unstubAllGlobals();
  rmSync(root, { recursive: true, force: true });
});

/** Renders one of the copy's screens at an address. */
async function show(file: string, name: string, hash: string) {
  const server = await createServer({
    root, configFile: path.resolve('vite.config.ts'), cacheDir: path.join(root, 'cache'),
    logLevel: 'error', appType: 'custom', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
  });
  try {
    vi.stubGlobal('location', { hash: hash });
    const { [name]: Screen } = (await server.ssrLoadModule(file)) as Record<string, ComponentType>;
    if (!Screen) throw new Error(`${file} has no ${name}`);
    return renderToStaticMarkup(createElement(Screen));
  } finally {
    await server.close();
  }
}

const workbench = (style: string) => show('/src/preview/Preview.tsx', 'Preview', `#mcat/${style}`);
const app = (address: string) => show('/src/app/App.tsx', 'App', address);
const folder = (id: string) => path.join(root, 'src/themes', id);
const offers = (page: string, name: string) => new RegExp(`<option[^>]*>${name}</option>`).test(page);

test('a style is added by adding one folder and removed by deleting it', async () => {
  mkdirSync(folder('added'));
  writeFileSync(path.join(folder('added'), 'style.ts'), "import './tokens.css';\nexport default { name: 'Added', scheme: 'light', icons: {} };\n");
  writeFileSync(path.join(folder('added'), 'tokens.css'), `[data-style='added'] { ${COLORS.map((c) => `--color-${c}: #123456;`).join(' ')} }`);
  const added = await workbench('added');
  expect(added).toContain('<option value="added" selected="">Added</option>');
  // It has no arrangement, so it gets the shared one.
  expect(added).toContain('pv-tasks');

  rmSync(folder('added'), { recursive: true });
  const removed = await workbench('added');
  expect(offers(removed, 'Added')).toBe(false);
  expect(offers(removed, 'Light')).toBe(true);
}, 60_000);

test('a module is added by adding one folder and one registry line', async () => {
  const module = path.join(root, 'src/modules/added');
  mkdirSync(module, { recursive: true });
  writeFileSync(path.join(module, 'index.tsx'), `export default {
    name: 'Added module', Page: ({ path }) => <main>Added page {path.join('+')}</main>,
    start: { title: '', text: '', action: '' }, hasData: async () => false,
  };`);
  expect(await app('#/added')).not.toContain('Added module');

  const registry = path.join(root, 'src/app/modules.ts');
  const before = readFileSync(registry, 'utf8');
  writeFileSync(registry, before.replace('LISTED: string[] = [\n', "$&  'added',\n"));
  const page = await app('#/added/one/two');
  expect(page).toContain('href="#/added" aria-current="page">Added module</a>');
  expect(page).toContain('<main>Added page one+two</main>');
  expect(await app('#/')).toContain('>Home</h1>');
  writeFileSync(registry, before);
}, 60_000);

test('an existing style with every layer can be deleted too', async () => {
  const before = await workbench('test');
  expect([before.includes('test-cards'), before.includes('st-scene')]).toEqual([true, true]);
  rmSync(folder('test'), { recursive: true });
  const after = await workbench('test');
  expect(offers(after, 'Test')).toBe(false);
  expect(after).toContain('pv-tasks');
}, 60_000);
