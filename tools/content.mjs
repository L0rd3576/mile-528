// Content packs. `node tools/content.mjs` checks every pack in content/.
// `node tools/content.mjs convert content-lab/trials/1 enzyme-kinetics "Enzyme kinetics"` makes or replaces a pack from a
// content lab trial. It copies the lab's words and never changes them. Format: content/README.md.
// A last argument names another folder of packs, such as the invented one that tests use.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { checkPacks, FORMAT } from '../src/modules/mcat/pack.ts';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const filesIn = (dir) => (existsSync(dir) ? readdirSync(dir) : []);

export const categories = (outline) => outline.sections.flatMap((s) => s.concepts.flatMap((c) => c.categories.map((k) => k.id)));

/** Splits lab text into paragraphs and Markdown tables. */
export function blocks(text) {
  return text.split(/\n{2,}/).map((part) => {
    const lines = part.split('\n');
    if (!lines.every((l) => /^\|.*\|$/.test(l.trim())) || lines.length < 3) return { kind: 'text', text: part };
    const [head, , ...rows] = lines.map((l) => l.trim().slice(1, -1).split('|').map((c) => c.trim()));
    return { kind: 'table', head, rows };
  });
}

const capital = (s) => s[0].toUpperCase() + s.slice(1);
const words = (s) => capital(s.replace(/[_-]/g, ' '));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Every field the lab uses. One that is on neither list stops the conversion, so nothing is lost unnoticed.
const USED = ['id', 'aamc_topic', 'type', 'title', 'explanation', 'conditions', 'common_mistake', 'links', 'shared_features', 'feature_switches', 'calculations', 'evidence', 'derived_claims', 'level', 'tests', 'stem', 'options', 'answer'];
/** Notes between the lab's roles, not text for students. */
const LAB_ONLY = ['intended_uses', 'source_differences'];
const QUOTES = { verbatim: 'verbatim', 'equation transcribed to plain text': 'equation' };

/** Turns a trial into a pack's files. `notes` says what was left out and why. */
export function convert({ items, approvals, sources }, { id, title, from }) {
  const notes = [];
  const all = [...items.concepts, ...items.questions];
  const byId = new Map(all.map((i) => [i.id, i]));
  for (const item of all) {
    if (!approvals[item.id]) throw new Error(`${item.id} has no entry in approvals.json`);
    const unknown = Object.keys(item).filter((k) => !USED.includes(k) && !LAB_ONLY.includes(k));
    if (unknown.length) throw new Error(`${item.id} has fields the converter does not know: ${unknown.join(', ')}`);
  }
  for (const x of Object.keys(approvals)) if (!byId.has(x)) throw new Error(`approvals.json lists ${x}, which is not in items.json`);

  const approved = (item) => {
    const { status, uses } = approvals[item.id];
    if (status === 'approved' && uses.length) return true;
    notes.push(`${item.id}: left out, ${status === 'approved' ? 'approved for no use' : status}`);
    return false;
  };
  const concepts = items.concepts.filter(approved);
  const kept = new Set(concepts.map((c) => c.id));
  const questions = items.questions.filter(approved).filter((q) => {
    const missing = q.tests.filter((t) => !kept.has(t));
    if (missing.length) notes.push(`${q.id}: held back, it tests ${missing.join(', ')}`);
    return !missing.length;
  });

  const visible = (item, ids, what) => ids.filter((x) => {
    if (!byId.has(x)) throw new Error(`${item.id} ${what} ${x}, which is not in items.json`);
    if (!kept.has(x)) notes.push(`${item.id}: link to ${x} left out (${what})`);
    return kept.has(x);
  });
  const isTopic = (link) => link.startsWith('topic: ');
  /** The part of the topic an item belongs to. One that is part of another concept belongs where that one does. */
  const partOf = (item, seen = []) => {
    if (seen.includes(item.id)) throw new Error(`${item.id} is part of itself`);
    const topic = item.links.part_of.find(isTopic);
    if (topic) return capital(topic.slice('topic: '.length));
    const parent = byId.get(item.links.part_of[0]);
    if (!parent) throw new Error(`${item.id} is not part of any topic`);
    return partOf(parent, [...seen, item.id]);
  };
  const topicOf = (item) => {
    const [, category, name] = /^Content category (\w+) > ([^>]+)/.exec(item.aamc_topic) ?? [];
    if (!name) throw new Error(`${item.id}: cannot read the category and topic in "${item.aamc_topic}"`);
    return { id: slug(`${category} ${name}`), name: name.trim(), category };
  };
  const checked = (item) => ({
    uses: approvals[item.id].uses,
    checked: approvals[item.id].checked,
    evidence: item.evidence.map(({ claim, source_id, location, quote, quote_kind }) => {
      if (!QUOTES[quote_kind]) throw new Error(`${item.id}: unknown kind of quote "${quote_kind}"`);
      return { claim, source: source_id, location, quote, kind: QUOTES[quote_kind] };
    }),
    ...(item.derived_claims && { derived: item.derived_claims }),
    calculations: item.calculations ?? [],
  });

  // A group with one concept left compares nothing.
  const groups = new Map();
  for (const c of concepts) {
    const shared = c.shared_features;
    if (!shared) continue;
    const members = shared.group_members.filter((m) => kept.has(m));
    if (members.length < 2) {
      notes.push(`${c.id}: group ${shared.group} left out, no other member is approved`);
      continue;
    }
    const group = groups.get(shared.group) ?? { topic: topicOf(c).id, id: shared.group, name: words(shared.group), features: Object.keys(shared.features).map((f) => ({ id: f, label: words(f) })), members };
    if (shared.scope) group.note = shared.scope;
    groups.set(shared.group, group);
  }

  const toConcept = (c) => ({
    id: c.id, type: c.type, title: c.title, part: partOf(c),
    body: blocks(c.explanation), mistake: c.common_mistake, conditions: c.conditions,
    needs: visible(c, c.links.needs, 'needs'),
    partOf: visible(c, c.links.part_of.filter((x) => !isTopic(x)), 'is part of'),
    confusedWith: visible(c, c.links.confused_with, 'is confused with'),
    switches: (c.feature_switches ?? []).flatMap((s) => {
      if (kept.has(s.then_fits)) return [{ if: s.if, then: s.then_fits }];
      notes.push(`${c.id}: change left out, "${s.then_fits}" is not an approved concept`);
      return [];
    }),
    ...(groups.has(c.shared_features?.group) && { group: c.shared_features.group, features: c.shared_features.features }),
    ...checked(c),
  });
  const toQuestion = (q) => {
    if (q.options.find((o) => o.correct)?.key !== q.answer) throw new Error(`${q.id}: the answer ${q.answer} is not the option marked correct`);
    return {
      id: q.id, type: q.type, level: q.level, tests: q.tests, body: blocks(q.stem),
      options: q.options.map(({ key, text, correct, reason, misunderstanding, would_be_correct_if }) => ({
        key, text, correct, reason, ...(misunderstanding && { misunderstanding }), ...(would_be_correct_if && { correctIf: would_be_correct_if }),
      })),
      explanation: q.explanation, conditions: q.conditions, mistake: q.common_mistake,
      ...checked(q),
    };
  };

  const topics = new Map();
  const topicFor = (item) => {
    const topic = topicOf(item);
    if (!topics.has(topic.id)) topics.set(topic.id, { ...topic, file: { id: topic.id, concepts: [], groups: [], figures: [], passages: [], questions: [] } });
    return topics.get(topic.id).file;
  };
  for (const c of concepts) topicFor(c).concepts.push(toConcept(c));
  for (const q of questions) topicFor(q).questions.push(toQuestion(q));
  for (const { topic, ...group } of groups.values()) topics.get(topic).file.groups.push(group);

  const cited = new Set([...topics.values()].flatMap((t) => [...t.file.concepts, ...t.file.questions].flatMap((i) => i.evidence.map((e) => e.source))));
  return {
    notes,
    pack: {
      format: FORMAT, id, title, from, shareable: true,
      topics: [...topics.values()].map((t) => ({
        id: t.id, name: t.name, category: t.category,
        concepts: t.file.concepts.map((c) => ({ id: c.id, type: c.type, title: c.title, uses: c.uses })),
      })),
    },
    sources: sources.filter((s) => cited.has(s.id)).map((s) => {
      if (!['include', 'fact-check'].includes(s.label)) throw new Error(`the source ${s.id} is labelled "${s.label}", so it cannot be used`);
      return { id: s.id, title: s.title, authors: s.authors, publisher: s.publisher, url: s.url, ...(s.doi && { doi: s.doi }), date: s.date, license: s.license, licenseUrl: s.license_url };
    }),
    topics: Object.fromEntries([...topics.values()].map((t) => [t.id, t.file])),
  };
}

const readTrial = (dir) => ({ items: json(`${dir}/items.json`), approvals: json(`${dir}/approvals.json`), sources: json(`${dir}/sources.json`) });

export function readPacks(root = 'content') {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map(({ name }) => {
    const dir = `${root}/${name}`;
    return {
      folder: name,
      pack: json(`${dir}/pack.json`),
      sources: json(`${dir}/sources.json`),
      topics: Object.fromEntries(filesIn(`${dir}/topics`).map((f) => [f.replace(/\.json$/, ''), json(`${dir}/topics/${f}`)])),
      figures: filesIn(`${dir}/figures`),
    };
  });
}

/** Packs made from a trial must still say exactly what the trial says and allows. */
export function outOfDate(packs) {
  return packs.filter(({ pack }) => pack.from).flatMap(({ folder, pack, sources, topics }) => {
    const fresh = convert(readTrial(pack.from), pack);
    return isDeepStrictEqual([fresh.pack, fresh.sources, fresh.topics], [pack, sources, topics]) ? [] : [`${folder}: differs from ${pack.from}. Convert it again instead of editing it`];
  });
}

function main() {
  const [command, dir, id, title, root = 'content'] = process.argv.slice(2);
  const outline = categories(json('docs/mcat-outline.json'));
  if (command === 'convert') {
    if (!dir || !id || !title) throw new Error('usage: node tools/content.mjs convert <trial folder> <pack id> "<title>" [<folder of packs>]');
    const from = dir.replaceAll('\\', '/').replace(/\/$/, '');
    const { notes, ...made } = convert(readTrial(from), { id, title, from });
    const others = readPacks(root).filter((p) => p.folder !== id);
    const problems = checkPacks([...others, { folder: id, figures: filesIn(`${root}/${id}/figures`), ...made }], outline);
    if (problems.length) {
      console.error(`Nothing was written:\n- ${problems.join('\n- ')}`);
      process.exit(1);
    }
    const out = `${root}/${id}`;
    const write = (file, data) => writeFileSync(`${out}/${file}`, `${JSON.stringify(data, null, 1)}\n`);
    rmSync(`${out}/topics`, { recursive: true, force: true });
    mkdirSync(`${out}/topics`, { recursive: true });
    write('pack.json', made.pack);
    write('sources.json', made.sources);
    for (const [name, topic] of Object.entries(made.topics)) write(`topics/${name}.json`, topic);
    console.log([`Wrote ${out}.`, ...notes].join('\n- '));
    return;
  }
  if (command) throw new Error(`unknown command "${command}"`);
  const packs = readPacks();
  const broken = checkPacks(packs, outline);
  const problems = broken.length ? broken : outOfDate(packs);
  if (problems.length) {
    console.error(`Content failed:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Content passed: ${packs.length} pack(s).`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
