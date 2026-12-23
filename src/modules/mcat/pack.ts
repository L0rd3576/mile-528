// The content pack format and its validator. `content/README.md` describes the files.
// tools/content.mjs runs this file directly in Node, so it imports nothing.

/** Notes what is wrong with a value. The type it stands for comes along, so the format is written once. */
type Check<T> = { (value: unknown, at: string, out: string[]): void; type?: T };
type Of<C> = C extends Check<infer T> ? T : never;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const text: Check<string> = (v, at, out) => { if (typeof v !== 'string' || !v.trim()) out.push(`${at} must be text`); };
/** Text that may be empty, such as the corner cell of a table. */
const cell: Check<string> = (v, at, out) => { if (typeof v !== 'string') out.push(`${at} must be text`); };
const number: Check<number> = (v, at, out) => { if (typeof v !== 'number' || !Number.isFinite(v)) out.push(`${at} must be a number`); };
const flag: Check<boolean> = (v, at, out) => { if (typeof v !== 'boolean') out.push(`${at} must be true or false`); };
const day: Check<string> = (v, at, out) => { if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) out.push(`${at} must be a day such as 2026-12-22`); };
const id: Check<string> = (v, at, out) => { if (typeof v !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v)) out.push(`${at} must be an id: small letters, digits and single dashes`); };
const oneOf = <const T extends string>(options: readonly T[]): Check<T> => (v, at, out) => {
  if (!options.includes(v as T)) out.push(`${at} is ${JSON.stringify(v)}, but must be one of: ${options.join(', ')}`);
};
const maybe = <T>(check: Check<T>): Check<T | undefined> => (v, at, out) => { if (v !== undefined) check(v, at, out); };
const list = <T>(check: Check<T>, least = 0): Check<T[]> => (v, at, out) => {
  if (!Array.isArray(v)) return void out.push(`${at} must be a list`);
  if (v.length < least) out.push(`${at} needs at least ${least}, and has ${v.length}`);
  v.forEach((item, i) => check(item, `${at}[${isObject(item) && typeof item.id === 'string' ? item.id : i + 1}]`, out));
};
const record = <T>(check: Check<T>): Check<Record<string, T>> => (v, at, out) => {
  if (!isObject(v)) return void out.push(`${at} must be an object`);
  for (const [key, value] of Object.entries(v)) check(value, `${at}.${key}`, out);
};
const object = <S extends Record<string, Check<unknown>>>(shape: S): Check<{ [K in keyof S]: Of<S[K]> }> => (v, at, out) => {
  if (!isObject(v)) return void out.push(`${at} must be an object`);
  for (const [key, check] of Object.entries(shape)) check(v[key], `${at}.${key}`, out);
  for (const key of Object.keys(v)) if (!(key in shape)) out.push(`${at}.${key} is not part of the format`);
};

export const TYPES = { term: 'Term', process: 'Process', relationship: 'Relationship', equation: 'Equation', comparison: 'Comparison', structure: 'Structure', experiment: 'Experiment' };
export type ConceptType = keyof typeof TYPES;
const type = oneOf(Object.keys(TYPES) as ConceptType[]);
/** What an item is approved for. An item is shown only where its use is listed. */
const use = oneOf(['teach', 'recall', 'practice question', 'passage', 'feed']);
export type Use = Of<typeof use>;

const textBlock = object({ kind: oneOf(['text']), text });
const tableBlock = object({ kind: oneOf(['table']), head: list(cell, 2), rows: list(list(cell), 1) });
const figureBlock = object({ kind: oneOf(['figure']), figure: id });
export type Block = Of<typeof textBlock> | Of<typeof tableBlock> | Of<typeof figureBlock>;
const block: Check<Block> = (v, at, out) => {
  const kind = isObject(v) ? v.kind : undefined;
  (kind === 'table' ? tableBlock : kind === 'figure' ? figureBlock : kind === 'text' ? textBlock : object({ kind: oneOf(['text', 'table', 'figure']) }))(v, at, out);
};

const source = object({
  id, title: text, authors: text, publisher: text, url: text, doi: maybe(text), date: day, license: text, licenseUrl: text,
});
const evidence = object({ claim: text, source: id, location: text, quote: text, kind: oneOf(['verbatim', 'equation']) });
const calculation = object({ what: text, inputs: record(number), expression: text, expected: number, unit: text, tolerance: number });
/** What every checked item carries. `derived` lists what was worked out from the sources because none of them says it. */
const checked = { uses: list(use, 1), checked: day, evidence: list(evidence, 1), derived: maybe(list(text)), calculations: list(calculation) };

const concept = object({
  id, type, title: text, part: text, body: list(block, 1), mistake: text, conditions: list(text),
  needs: list(id), partOf: list(id), confusedWith: list(id),
  /** "If `if` were so, this would be `then` instead." */
  switches: list(object({ if: text, then: id })),
  group: maybe(id), features: maybe(record(text)),
  ...checked,
});
/** Related concepts that all have the same named features, so they can be compared or changed into each other. */
const group = object({ id, name: text, note: maybe(text), features: list(object({ id: text, label: text }), 2), members: list(id, 2) });
const option = object({ key: text, text, correct: flag, reason: text, misunderstanding: maybe(text), correctIf: maybe(text) });
const question = object({
  id, type, level: text, passage: maybe(id), tests: list(id, 1), body: list(block, 1), options: list(option, 2),
  explanation: text, conditions: list(text), mistake: text,
  ...checked,
});
const passage = object({ id, title: text, body: list(block, 1), ...checked });
const figure = object({ id, file: text, alt: text, caption: maybe(text), source: maybe(id) });
const topicFile = object({ id, concepts: list(concept), groups: list(group), figures: list(figure), passages: list(passage), questions: list(question) });

const packFile = object({
  format: number, id, title: text,
  /** The content lab trial it was converted from. `npm run check` converts it again and compares. */
  from: maybe(text),
  /** False for private imports, which may never be in a build. */
  shareable: flag,
  topics: list(object({ id, name: text, category: text, concepts: list(object({ id, type, title: text, uses: list(use, 1) })) }), 1),
});

export type Source = Of<typeof source>;
export type Concept = Of<typeof concept>;
export type Group = Of<typeof group>;
export type Question = Of<typeof question>;
export type Passage = Of<typeof passage>;
export type Figure = Of<typeof figure>;
export type TopicFile = Of<typeof topicFile>;
export type PackFile = Of<typeof packFile>;

export const FORMAT = 1;

/** Works out + - * / ( ) with named inputs. Content is data, so it is never run as code. */
export function calculate(expression: string, inputs: Record<string, number>): number {
  const tokens = expression.match(/\d+(?:\.\d+)?|[A-Za-z_]\w*|\S/g) ?? [];
  let at = 0;
  const value = (): number => {
    const token = tokens[at++];
    if (token === '-') return -value();
    if (token === '(') {
      const inside = sum();
      if (tokens[at++] !== ')') throw new Error('a bracket is not closed');
      return inside;
    }
    if (token && /^\d/.test(token)) return Number(token);
    if (token && Object.hasOwn(inputs, token)) return inputs[token]!;
    throw new Error(token ? `"${token}" is not one of the inputs` : 'it stops too early');
  };
  const product = () => {
    let total = value();
    while (tokens[at] === '*' || tokens[at] === '/') total = tokens[at++] === '*' ? total * value() : total / value();
    return total;
  };
  const sum = (): number => {
    let total = product();
    while (tokens[at] === '+' || tokens[at] === '-') total = tokens[at++] === '+' ? total + product() : total - product();
    return total;
  };
  const result = sum();
  if (at < tokens.length) throw new Error(`"${tokens[at]}" is not expected there`);
  return result;
}

/** One pack as it was read. Its files can hold anything until they are checked. */
export type RawPack = { folder: string; pack: unknown; sources: unknown; topics: Record<string, unknown>; figures: string[] };

function repeated(ids: string[]) {
  return [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
}

/** Everything wrong with a set of packs, as messages. Packs are checked together, because concepts may link to other packs. */
export function checkPacks(packs: RawPack[], categories: string[]): string[] {
  const out: string[] = [];
  const good: { folder: string; pack: PackFile; sources: Source[]; topics: Record<string, TopicFile>; figures: string[] }[] = [];

  // The shape first: nothing below makes sense for a file with parts missing.
  for (const raw of packs) {
    const found: string[] = [];
    const version = isObject(raw.pack) ? raw.pack.format : undefined;
    if (version !== FORMAT) {
      out.push(`${raw.folder}/pack.json: format is ${JSON.stringify(version)}, but this app reads format ${FORMAT}`);
      continue;
    }
    packFile(raw.pack, `${raw.folder}/pack.json: pack`, found);
    list(source)(raw.sources, `${raw.folder}/sources.json: sources`, found);
    for (const [file, data] of Object.entries(raw.topics)) topicFile(data, `${raw.folder}/topics/${file}.json: topic`, found);
    out.push(...found);
    if (!found.length) good.push(raw as (typeof good)[number]);
  }
  if (out.length) return out;

  const all = good.flatMap((p) => Object.values(p.topics));
  const concepts = new Set(all.flatMap((t) => t.concepts.map((c) => c.id)));
  for (const twice of repeated(good.map((p) => p.pack.id))) out.push(`two packs have the id "${twice}"`);
  for (const twice of repeated(all.flatMap((t) => [...t.concepts, ...t.groups, ...t.figures, ...t.passages, ...t.questions].map((x) => x.id)))) {
    out.push(`the id "${twice}" is used twice`);
  }
  const names = new Map<string, string>();

  for (const { folder, pack, sources, topics, figures } of good) {
    const main = `${folder}/pack.json`;
    if (pack.id !== folder) out.push(`${main}: the id "${pack.id}" must match the folder name`);
    if (!pack.shareable) out.push(`${main}: is not shareable, so it cannot be part of the app`);
    for (const twice of repeated(sources.map((s) => s.id))) out.push(`${folder}/sources.json: the source "${twice}" is listed twice`);
    for (const file of Object.keys(topics)) if (!pack.topics.some((t) => t.id === file)) out.push(`${folder}/topics/${file}.json: is not listed in pack.json`);

    for (const listed of pack.topics) {
      if (!categories.includes(listed.category)) out.push(`${main}: topic "${listed.id}" is in category "${listed.category}", which is not in the MCAT outline`);
      const name = `${listed.category} ${listed.name}`;
      if ((names.get(listed.id) ?? name) !== name) out.push(`${main}: topic "${listed.id}" has another name or category in another pack`);
      names.set(listed.id, name);
      const topic = topics[listed.id];
      if (!topic) {
        out.push(`${main}: topic "${listed.id}" has no file topics/${listed.id}.json`);
        continue;
      }
      const at = `${folder}/topics/${listed.id}.json`;
      if (topic.id !== listed.id) out.push(`${at}: the id "${topic.id}" must match the file name`);
      const short = (c: PackFile['topics'][number]['concepts'][number]) => JSON.stringify([c.id, c.type, c.title, c.uses]);
      if (topic.concepts.map(short).join() !== listed.concepts.map(short).join()) out.push(`${main}: the concepts listed for "${listed.id}" differ from its file`);

      const drawn = new Set(topic.figures.map((f) => f.id));
      const cited = (x: string, where: string) => { if (!sources.some((s) => s.id === x)) out.push(`${where}: cites the source "${x}", which is not in sources.json`); };
      const known = (ids: string[], what: string, where: string, self?: string) => {
        for (const x of ids) {
          if (x === self) out.push(`${where}: ${what} itself`);
          else if (!concepts.has(x)) out.push(`${where}: ${what} "${x}", which is not in any pack`);
        }
      };
      const blocks = (body: Block[], where: string) => {
        for (const b of body) {
          if (b.kind === 'figure' && !drawn.has(b.figure)) out.push(`${where}: shows the figure "${b.figure}", which this topic does not have`);
          if (b.kind === 'table' && b.rows.some((r) => r.length !== b.head.length)) out.push(`${where}: has a table row with more or fewer cells than its head`);
        }
      };
      const proven = (item: Pick<Concept, 'evidence' | 'calculations'>, where: string) => {
        for (const e of item.evidence) cited(e.source, where);
        for (const c of item.calculations) {
          try {
            const result = calculate(c.expression, c.inputs);
            if (!(Math.abs(result - c.expected) <= c.tolerance)) out.push(`${where}: "${c.what}" gives ${result}, not ${c.expected}`);
          } catch (e) {
            out.push(`${where}: "${c.what}" cannot be calculated: ${(e as Error).message}`);
          }
        }
      };

      for (const c of topic.concepts) {
        const where = `${at}: concept "${c.id}"`;
        known(c.needs, 'needs', where, c.id);
        known(c.partOf, 'is part of', where, c.id);
        known(c.confusedWith, 'is confused with', where, c.id);
        known(c.switches.map((s) => s.then), 'can turn into', where, c.id);
        blocks(c.body, where);
        proven(c, where);
        const mine = topic.groups.find((g) => g.id === c.group);
        if (c.group && !mine) out.push(`${where}: is in the group "${c.group}", which this topic does not have`);
        if (mine && !mine.members.includes(c.id)) out.push(`${where}: is not a member of its group "${mine.id}"`);
        if (!c.group && c.features) out.push(`${where}: has features but no group`);
      }
      for (const g of topic.groups) {
        const wanted = g.features.map((f) => f.id);
        for (const member of g.members) {
          const c = topic.concepts.find((x) => x.id === member);
          const has = Object.keys(c?.features ?? {});
          if (c?.group !== g.id) out.push(`${at}: group "${g.id}" lists "${member}", which is not a concept of that group in this topic`);
          else if (wanted.length !== has.length || wanted.some((f) => !has.includes(f))) out.push(`${at}: concept "${member}" must have exactly the features of its group: ${wanted.join(', ')}`);
        }
      }
      for (const f of topic.figures) {
        if (!figures.includes(f.file)) out.push(`${at}: figure "${f.id}" needs the file figures/${f.file}, which is missing`);
        if (f.source) cited(f.source, `${at}: figure "${f.id}"`);
      }
      for (const p of topic.passages) {
        const where = `${at}: passage "${p.id}"`;
        blocks(p.body, where);
        proven(p, where);
        if (!topic.questions.some((q) => q.passage === p.id)) out.push(`${where}: has no questions`);
      }
      for (const q of topic.questions) {
        const where = `${at}: question "${q.id}"`;
        known(q.tests, 'tests', where);
        blocks(q.body, where);
        proven(q, where);
        if (q.passage && !topic.passages.some((p) => p.id === q.passage)) out.push(`${where}: belongs to the passage "${q.passage}", which this topic does not have`);
        if (repeated(q.options.map((o) => o.key)).length) out.push(`${where}: has two options with the same letter`);
        const right = q.options.filter((o) => o.correct).length;
        if (right !== 1) out.push(`${where}: has ${right} correct options, but needs exactly one`);
        for (const o of q.options) if (!o.correct && !o.correctIf) out.push(`${where}: option ${o.key} does not say when it would be correct`);
      }
    }
  }
  return out;
}
