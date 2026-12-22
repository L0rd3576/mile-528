// Runs one step in a fresh Claude Code session, then checks the result independently.
// Usage: node tools/run-step.mjs S0 [--dry-run] [--continue]
// --continue: an earlier session was cut off and its uncommitted files are still here.
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { makeBrief } from './brief.mjs';

const MODEL = 'claude-opus-5-6';
const SILENT_LIMIT_MS = 15 * 60 * 1000;
const TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep',
  ...['npm', 'npx', 'node', 'cargo', 'git add', 'git commit', 'git status', 'git diff', 'git log'].map((c) => `Bash(${c}:*)`)];

const id = process.argv[2];
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const stop = (msg) => { console.error(`STOP ${id}: ${msg}`); process.exit(1); };

let brief;
try {
  brief = makeBrief(id, readFileSync('IMPLEMENTATION.md', 'utf8'), readFileSync('DESIGN.md', 'utf8'));
} catch (e) { stop(e.message); }
const resume = process.argv.includes('--continue');
const prompt = `Complete step ${id} only, following CLAUDE.md. The brief is below, so do not run brief.mjs.${resume ? '\nAn earlier session was cut off. Its uncommitted files are unfinished and unchecked: review them with git status, then keep, fix or replace them.' : ''}
If you must ask the user something, write it under Concerns in PROGRESS.md, do not commit, and end.

${brief}`;
const args = ['-p', '--model', MODEL, '--permission-mode', 'acceptEdits', '--output-format', 'stream-json', '--verbose', '--max-turns', '300', '--allowedTools', TOOLS.join(',')];

if (process.argv.includes('--dry-run')) {
  console.log(`claude ${args.join(' ')}\n\n${prompt}`);
  process.exit(0);
}
if (!resume && git('status', '--porcelain')) stop('uncommitted changes, commit or stash them first');

const before = git('rev-parse', 'HEAD');
mkdirSync('.logs', { recursive: true });
const logPath = `.logs/${id}-${Date.now()}.jsonl`;
const log = createWriteStream(logPath);
console.log(`START ${id} on ${MODEL}, log ${logPath}`);

const child = spawn('claude', args, { stdio: ['pipe', 'pipe', 'pipe'] });
let last = Date.now();
let stalled = false;
for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { last = Date.now(); log.write(d); });
child.on('error', (e) => stop(`could not start claude: ${e.message}`));
child.stdin.end(prompt);

const timer = setInterval(() => {
  if (Date.now() - last < SILENT_LIMIT_MS) return;
  stalled = true;
  clearInterval(timer);
  if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F']);
  else child.kill('SIGKILL');
}, 30_000);

child.on('close', (code) => {
  clearInterval(timer);
  log.end();
  if (stalled) stop('silent for 15 minutes, session ended');
  if (code !== 0) stop(`claude exited with ${code}, see ${logPath}`);
  const subjects = git('log', '--format=%s', `${before}..HEAD`).split('\n');
  if (!subjects.some((s) => s.startsWith(`${id}: `))) stop('no step commit; read Concerns in PROGRESS.md');
  if (git('status', '--porcelain')) stop('files were left uncommitted');
  try {
    execFileSync('npm run check', { stdio: 'inherit', shell: true });
  } catch { stop('check failed after the commit'); }
  console.log(`CHECKED ${id}: now verify each "done when" by hand`);
});
