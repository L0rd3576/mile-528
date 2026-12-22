// Enforces the project rules listed in CLAUDE.md. No dependencies.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CODE = /\.(ts|tsx|js|jsx|mjs|css)$/;
const TEST = /\.(test|spec)\.[a-z]+$/;
const PRIVATE = /(^|\/)private\/|\.(db|sqlite3?|apkg)$|\.db-(wal|shm)$|(^|\/)\.env/;
const MIGRATION = /^src-tauri\/migrations\//;
const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i;
const FONT = /font-?family\s*:\s*(?!\s*['"]?var\()/i;
const PLACEHOLDER = /lorem ipsum|coming soon|\bTODO\b|\bFIXME\b/i;
const AI = /openai|anthropic|generativelanguage|ollama|@google\/genai|langchain/i;
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bimport\.meta\.glob\b[^('"]*\(\s*\[?\s*)['"]([^'"]+)['"]/g;
const HEADINGS = ['State', 'Next', 'Failed attempts', 'Unverified', 'Concerns'];
const LIMITS = { 'CLAUDE.md': 45, 'PROGRESS.md': 60 };

const moduleOf = (p) => /^src\/modules\/([^/]+)/.exec(p)?.[1];

function resolveImport(file, spec) {
  if (spec.startsWith('.')) return path.posix.join(path.posix.dirname(file), spec);
  return spec.replace(/^[@~]\//, 'src/');
}

const CONFIG = 'src-tauri/tauri.conf.json';

/** files: { path: text }. Returns a list of problems. */
export function checkFiles(files) {
  const out = [];
  const { productName } = JSON.parse(files[CONFIG] ?? '{}');
  for (const [file, text] of Object.entries(files)) {
    if (PRIVATE.test(file)) out.push(`${file}: private data must not be in git`);

    const max = LIMITS[file];
    if (max && text.trimEnd().split('\n').length > max) out.push(`${file}: over ${max} lines, trim it`);
    if (file === 'PROGRESS.md') {
      for (const h of HEADINGS) if (!text.includes(`## ${h}\n`)) out.push(`${file}: missing "## ${h}"`);
    }
    if (/(^|\/)(package\.json|Cargo\.toml)$/.test(file) && AI.test(text)) out.push(`${file}: AI service dependency (D3)`);

    if (productName && file !== CONFIG && /^src|^[^/]+\.html$/.test(file) && text.includes(productName)) {
      out.push(`${file}: writes out the app's name, which will change. Use APP_NAME, or package_info() in Rust`);
    }

    if (!file.startsWith('src/') || !CODE.test(file)) continue;
    const mine = moduleOf(file);
    for (const [, spec] of text.matchAll(IMPORT)) {
      const target = resolveImport(file, spec);
      // These know every module, so importing them would be a way around the rule below.
      const top = /^src\/(app|preview)\//.exec(target)?.[1];
      if (top && /^src\/(core|ui|modules)\//.test(file)) out.push(`${file}: imports src/${top}, which only the app itself may do`);
      const theirs = moduleOf(target);
      if (!theirs) continue;
      if (mine && theirs !== mine) out.push(`${file}: module "${mine}" imports module "${theirs}"`);
      if (/^src\/(core|ui)\//.test(file)) out.push(`${file}: shared code imports module "${theirs}"`);
    }
    if (TEST.test(file)) continue;
    text.split('\n').forEach((line, i) => {
      const at = `${file}:${i + 1}`;
      if (!file.startsWith('src/themes/')) {
        if (COLOR.test(line)) out.push(`${at}: raw color, use a theme token`);
        if (FONT.test(line)) out.push(`${at}: raw font, use a theme token`);
      }
      if (PLACEHOLDER.test(line)) out.push(`${at}: placeholder or TODO in shipped code`);
      if (AI.test(line)) out.push(`${at}: AI service reference (D3)`);
    });
  }
  return out;
}

/** changes: lines from `git diff --name-status`. */
export function checkMigrations(changes) {
  return changes
    .map((l) => l.split('\t'))
    .filter(([s, p]) => p && !s.startsWith('A') && MIGRATION.test(p))
    .map(([, p]) => `${p}: committed migrations cannot change, add a new one`);
}

export function checkMessage(message, staged) {
  const subject = message.split('\n')[0];
  if (/^(Merge|Revert) /.test(subject)) return [];
  if (!/^(S\d+[a-z]?|docs|fix|content|chore): \S/.test(subject)) {
    return ['commit message must start with "Sxx: ", "docs: ", "fix: ", "content: " or "chore: "'];
  }
  if (/^S\d/.test(subject) && !staged.includes('PROGRESS.md')) return ['step commits must update PROGRESS.md'];
  return [];
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);

function main() {
  const i = process.argv.indexOf('--message');
  let problems;
  if (i > 0) {
    problems = checkMessage(readFileSync(process.argv[i + 1], 'utf8'), git('diff', '--cached', '--name-only'));
  } else {
    const names = git('ls-files', '--cached', '--others', '--exclude-standard').filter((f) => existsSync(f));
    const readable = (f) => CODE.test(f) || /\.(md|json|toml|html|rs|nsh)$/.test(f);
    problems = checkFiles(Object.fromEntries(names.map((f) => [f, readable(f) ? readFileSync(f, 'utf8') : ''])));
    let hasHead = true;
    try { execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { stdio: 'ignore' }); } catch { hasHead = false; }
    if (hasHead) problems.push(...checkMigrations(git('diff', 'HEAD', '--name-status', '--no-renames')));
  }
  if (problems.length) {
    console.error(`Rules failed:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  if (i < 0) console.log('Rules passed.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
