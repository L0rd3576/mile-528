// Prints one step plus only the design sections it needs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function makeBrief(id, plan, design) {
  const blocks = plan.split(/^(?=#{2,3} )/m);
  const step = blocks.find((b) => b.startsWith(`### ${id} - `));
  if (!step) throw new Error(`No step ${id} in IMPLEMENTATION.md`);
  const wanted = /^- Read: (.+)$/m.exec(step)?.[1].split(',').map((s) => s.trim()) ?? [];
  const sections = design.split(/^(?=#{2,3} )/m);
  const found = wanted.map((n) => {
    const s = sections.find((b) => new RegExp(`^#{2,3} ${n.replace('.', '\\.')}\\.? `).test(b));
    if (!s) throw new Error(`${id} needs DESIGN section ${n}, which does not exist`);
    return s.trim();
  });
  return `# Step brief\n\n${step.trim()}\n\n# Design sections\n\n${found.join('\n\n')}\n`;
}

export const stepIds = (plan) => [...plan.matchAll(/^### (S\d+[a-z]?) - /gm)].map((m) => m[1]);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    console.log(makeBrief(process.argv[2], readFileSync('IMPLEMENTATION.md', 'utf8'), readFileSync('DESIGN.md', 'utf8')));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
