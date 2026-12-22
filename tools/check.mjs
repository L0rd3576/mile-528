// Runs every check at the same time and fails if any one fails. Add new checks to CHECKS.
import { spawn } from 'node:child_process';

const CHECKS = {
  rules: ['tools/check-rules.mjs'],
  content: ['tools/content.mjs'],
  'tool tests': ['--test', 'tools/*.test.mjs'],
  types: ['node_modules/typescript/bin/tsc', '--noEmit'],
  lint: ['node_modules/eslint/bin/eslint.js', '--max-warnings', '0', '.'],
  'app tests': ['node_modules/vitest/vitest.mjs', 'run'],
  'data tests': ['cargo', 'test', '--quiet', '--locked', '--manifest-path', 'src-tauri/Cargo.toml', '-p', 'premed-data'],
  'rust lint': ['cargo', 'clippy', '--quiet', '--locked', '--manifest-path', 'src-tauri/Cargo.toml', '--workspace', '--all-targets', '--', '-D', 'warnings'],
};

const run = ([name, args]) => new Promise((resolve) => {
  const [program, rest] = args[0] === 'cargo' ? ['cargo', args.slice(1)] : [process.execPath, args];
  const child = spawn(program, rest, { stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { output += d; });
  child.on('error', (e) => resolve({ name, ok: false, output: e.message }));
  child.on('close', (code) => resolve({ name, ok: code === 0, output }));
});

const results = await Promise.all(Object.entries(CHECKS).map(run));
for (const { name, ok, output } of results) {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}`);
  if (!ok) console.error(output.trimEnd());
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
