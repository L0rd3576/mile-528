// @vitest-environment node
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
afterAll(() => {
  vi.unstubAllGlobals();
  rmSync(root, { recursive: true, force: true });
});

/** Starts the workbench from the copy and returns its page in the given style. */
async function workbench(style: string) {
  const server = await createServer({
    root, configFile: path.resolve('vite.config.ts'), cacheDir: path.join(root, 'cache'),
    logLevel: 'error', appType: 'custom', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
  });
  try {
    vi.stubGlobal('location', { hash: `#mcat/${style}` });
    const { Preview } = (await server.ssrLoadModule('/src/preview/Preview.tsx')) as { Preview: ComponentType };
    return renderToStaticMarkup(createElement(Preview));
  } finally {
    await server.close();
  }
}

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

test('an existing style with every layer can be deleted too', async () => {
  const before = await workbench('test');
  expect([before.includes('test-cards'), before.includes('st-scene')]).toEqual([true, true]);
  rmSync(folder('test'), { recursive: true });
  const after = await workbench('test');
  expect(offers(after, 'Test')).toBe(false);
  expect(after).toContain('pv-tasks');
}, 60_000);
