import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { makeBrief, stepIds } from './brief.mjs';
import { checkFiles, checkMessage, checkMigrations } from './check-rules.mjs';

const fails = (files, pattern) => assert.match(checkFiles(files).join('\n'), pattern);
const passes = (files) => assert.deepEqual(checkFiles(files), []);

test('module boundaries', () => {
  fails({ 'src/modules/mcat/a.ts': "import x from '../timeline/b'" }, /imports module "timeline"/);
  fails({ 'src/modules/mcat/a.ts': "import x from '@/modules/timeline'" }, /imports module "timeline"/);
  fails({ 'src/core/a.ts': "const x = import('../modules/mcat/b')" }, /shared code/);
  passes({ 'src/modules/mcat/a.ts': "import x from './b'\nimport y from '../../core/db'" });
  // The app and the workbench know every module, so importing them would be a way around.
  fails({ 'src/core/a.ts': "import { modules } from '../app/modules'" }, /imports src\/app/);
  fails({ 'src/ui/a.tsx': "import x from '../preview/Experiences'" }, /imports src\/preview/);
  fails({ 'src/modules/mcat/a.ts': "export { modules } from '../../app/modules'" }, /imports src\/app/);
  fails({ 'src/ui/a.ts': "const all = import.meta.glob<Module>('../modules/*/index.tsx')" }, /shared code/);
  passes({ 'src/app/registry.ts': "import x from '../modules/mcat'" });
});

test('theme tokens', () => {
  fails({ 'src/ui/a.css': 'a { color: #fff; }' }, /raw color/);
  fails({ 'src/ui/a.tsx': "const s = { background: 'rgba(0,0,0,.5)' }" }, /raw color/);
  fails({ 'src/ui/a.css': 'a { font-family: Arial; }' }, /raw font/);
  passes({ 'src/ui/a.css': 'a { color: var(--text); font-family: var(--font-body); }' });
  passes({ 'src/themes/calm.css': ':root { --text: #222; --font-body: Inter; }' });
});

test('placeholders, AI services and private data', () => {
  fails({ 'src/ui/a.tsx': '<p>Coming soon</p>' }, /placeholder/);
  fails({ 'package.json': '{"dependencies":{"openai":"1"}}' }, /AI service/);
  fails({ 'my.db': '' }, /private data/);
  fails({ 'private/deck.txt': '' }, /private data/);
});

test('the app name is written once', () => {
  const config = { 'src-tauri/tauri.conf.json': '{"productName":"Some Name"}' };
  fails({ ...config, 'src/app/a.tsx': '<h1>Some Name</h1>' }, /app's name/);
  fails({ ...config, 'index.html': '<title>Some Name</title>' }, /app's name/);
  passes({ ...config, 'src/app/a.tsx': '<h1>{APP_NAME}</h1>', 'DESIGN.md': 'Some Name' });
});

test('handoff file', () => {
  fails({ 'PROGRESS.md': '# Progress\n' }, /missing "## Next"/);
  fails({ 'CLAUDE.md': 'x\n'.repeat(46) }, /over 45 lines/);
});

test('migrations are add-only', () => {
  assert.equal(checkMigrations(['A\tsrc-tauri/migrations/2.sql']).length, 0);
  assert.equal(checkMigrations(['M\tsrc-tauri/migrations/1.sql', 'D\tsrc-tauri/migrations/0.sql']).length, 2);
});

test('commit messages', () => {
  assert.equal(checkMessage('S4b: log hours', ['PROGRESS.md']).length, 0);
  assert.equal(checkMessage('S4: log hours', ['src/a.ts']).length, 1);
  assert.equal(checkMessage('stuff', []).length, 1);
});

test('every step has a complete brief', () => {
  const plan = readFileSync('IMPLEMENTATION.md', 'utf8');
  const design = readFileSync('DESIGN.md', 'utf8');
  const ids = stepIds(plan);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length, 'duplicate step id');
  for (const id of ids) {
    const brief = makeBrief(id, plan, design);
    for (const f of ['Build', 'Done when', 'Not included']) assert.ok(brief.includes(`- ${f}: `), `${id} lacks ${f}`);
  }
});
