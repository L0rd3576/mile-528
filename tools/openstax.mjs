// Downloads one OpenStax biology and one psychology chapter and converts the questions to JSON, in private/openstax/.
// OpenStax does not allow its text to be given to AI, so this prints only section titles, counts and lengths.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const OUT = 'private/openstax';

// The commit is fixed, so a second run gives the same questions.
const BOOKS = [
  {
    slug: 'biology-2e', title: 'Biology 2e', chapter: 'Metabolism',
    repo: 'openstax/osbooks-biology-bundle', commit: 'b015417337900ae8d3a6cce8df5cfedec673ed4d',
    authors: 'Mary Ann Clark, Matthew Douglas and Jung Choi',
  },
  {
    slug: 'psychology-2e', title: 'Psychology 2e', chapter: 'Learning',
    repo: 'openstax/osbooks-psychology', commit: 'b4d9073301bf932b9f834a15ed0efbb41451f304',
    authors: 'Rose M. Spielman, William J. Jenkins, Marilyn D. Lovett and others',
  },
];

// Reading XML

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/y;

function decode(text) {
  return text.replace(/&(#x?[\da-f]+|\w+);/gi, (all, name) => {
    if (name[0] === '#') return String.fromCodePoint(/^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
    if (!(name in ENTITIES)) throw new Error(`unknown entity ${all}`);
    return ENTITIES[name];
  });
}

/** Reads XML into { tag, attrs, children, parent }, where a child is an element or a string. Stops at anything it does not know. */
export function parseXml(text) {
  const root = { tag: '#root', attrs: {}, children: [], parent: null };
  let at = root;
  TOKEN.lastIndex = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (TOKEN.lastIndex < text.length) {
    const start = TOKEN.lastIndex;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`cannot read the XML at character ${start}`);
    const [, cdata, close, tag, attrs, selfClose, plain] = m;
    if (plain !== undefined) at.children.push(decode(plain));
    else if (cdata !== undefined) at.children.push(cdata);
    else if (close) {
      if (at.tag !== tag) throw new Error(`</${tag}> closes <${at.tag}> at character ${start}`);
      at = at.parent;
    } else if (tag) {
      const node = { tag, attrs: {}, children: [], parent: at };
      for (const [, name, a, b] of attrs.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) node.attrs[name] = decode(a ?? b);
      at.children.push(node);
      if (!selfClose) at = node;
    }
  }
  if (at !== root) throw new Error(`<${at.tag}> is never closed`);
  return root;
}

const elements = (node) => node.children.filter((c) => typeof c !== 'string');
const child = (node, tag) => elements(node).find((c) => c.tag === tag);
const all = (node, tag) => elements(node).flatMap((c) => [...(c.tag === tag ? [c] : []), ...all(c, tag)]);
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join('')).replace(/\s+/g, ' ');

// Converting

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const EMPHASIS = { italics: 'em', underline: 'u', bold: 'strong' };
const PLAIN = new Set(['para', 'item', 'problem', 'solution', 'term', 'link', 'title', 'space', 'newline', 'label', 'list']);

/** Turns an element into HTML with only em, strong, u, sub, sup, br, ul and li. Tags it cannot show go into `lost`. */
function toHtml(node, lost) {
  if (typeof node === 'string') return escapeHtml(node.replace(/\s+/g, ' '));
  const inner = () => node.children.map((c) => toHtml(c, lost)).join('');
  if (node.tag === 'sub' || node.tag === 'sup') return `<${node.tag}>${inner()}</${node.tag}>`;
  if (node.tag === 'emphasis') {
    const tag = EMPHASIS[node.attrs.effect ?? 'bold'];
    if (!tag) return inner();
    return `<${tag}>${inner()}</${tag}>`;
  }
  if (node.tag === 'list') return `<ul>${elements(node).map((c) => `<li>${toHtml(c, lost)}</li>`).join('')}</ul>`;
  if (node.tag === 'newline') return '<br>';
  if (node.tag === 'label') return '';
  if (node.tag === 'link' && !node.children.length) return '[figure]';
  if (!PLAIN.has(node.tag)) lost.add(node.tag);
  return inner();
}

const blocks = (nodes, lost) => nodes.map((n) => toHtml(n, lost).trim()).filter(Boolean).join('<br><br>');

/** Converts every exercise in one parsed module. */
export function questionsOf(root) {
  const byId = new Map();
  const index = (node) => { for (const c of elements(node)) { if (c.attrs.id) byId.set(c.attrs.id, c); index(c); } };
  index(root);

  return all(root, 'exercise').map((exercise) => {
    const problem = child(exercise, 'problem');
    const solution = child(exercise, 'solution');
    if (!problem) throw new Error(`exercise ${exercise.attrs.id} has no problem`);
    const lost = new Set();

    const letter = /^\s*([a-z])\s*[.)]?\s*$/i.exec(solution ? textOf(solution) : '')?.[1].toUpperCase();
    const lists = elements(problem).filter((c) => c.tag === 'list');
    const optionList = lists.length === 1 && elements(lists[0]).length > 1 ? lists[0] : null;
    const options = optionList ? elements(optionList).filter((c) => c.tag === 'item').map((c) => toHtml(c, lost).trim()) : [];
    const answer = optionList && letter ? letter.charCodeAt(0) - 65 : null;
    if (answer !== null && answer >= options.length) throw new Error(`exercise ${exercise.attrs.id}: the answer is not one of the options`);

    const targets = all(problem, 'link').map((l) => byId.get(l.attrs['target-id'])).filter(Boolean);
    const figures = [...new Set([...targets, problem].flatMap((n) => all(n, 'image')).map((i) => path.posix.basename(i.attrs.src)))];

    let place = exercise.parent;
    while (place && !(place.tag === 'section' && place.attrs.class)) place = place.parent;
    return {
      id: exercise.attrs.id,
      group: place?.attrs.class ?? 'in the text',
      kind: optionList ? 'multiple-choice' : 'open',
      stem: blocks(elements(problem).filter((c) => c !== optionList), lost),
      options,
      answer,
      // For an open question, the book's model answer.
      answerText: solution && answer === null ? blocks(elements(solution), lost) : null,
      answerSource: solution ? 'solution element in the book source' : null,
      needsFigure: figures.length > 0 || targets.some((t) => t.tag === 'figure'),
      figures,
      lost: [...lost],
    };
  });
}

/** Chapters are the parts of the table of contents that directly hold modules, apart from the preface and appendices. */
export function chapterOf(collection, title) {
  const chapters = all(collection, 'col:subcollection')
    .map((c) => ({ title: textOf(child(c, 'md:title')).trim(), content: child(c, 'col:content') }))
    .map((c) => ({ title: c.title, modules: elements(c.content).filter((m) => m.tag === 'col:module').map((m) => m.attrs.document) }))
    .filter((c) => c.modules.length);
  const at = chapters.findIndex((c) => c.title === title);
  if (at < 0) throw new Error(`no chapter called "${title}"`);
  return { number: at + 1, modules: chapters[at].modules };
}

/** The end of a section's address on openstax.org. */
export const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-');

async function download(book, file) {
  const saved = path.join(OUT, 'raw', book.slug, book.commit.slice(0, 7), file);
  if (!existsSync(saved)) {
    const url = `https://raw.githubusercontent.com/${book.repo}/${book.commit}/${file}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    mkdirSync(path.dirname(saved), { recursive: true });
    writeFileSync(saved, await response.text());
  }
  return parseXml(readFileSync(saved, 'utf8'));
}

async function convert(book) {
  const collection = await download(book, `collections/${book.slug}.collection.xml`);
  const licenseTag = all(collection, 'md:license')[0];
  if (!/\/by-nc-sa\/4\.0\//.test(licenseTag?.attrs.url)) throw new Error(`${book.title}: the license changed, check it before going on`);
  const license = { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' };
  const chapter = chapterOf(collection, book.chapter);

  const sections = [];
  const questions = [];
  for (const [i, module] of chapter.modules.entries()) {
    const root = await download(book, `modules/${module}/index.cnxml`);
    const title = textOf(all(root, 'title')[0]).trim();
    // The first module of a chapter is its introduction, which has no number.
    if (i === 0 && title !== 'Introduction') throw new Error(`${book.title}: the chapter does not start with an introduction`);
    const number = i ? `${chapter.number}.${i}` : `${chapter.number}`;
    const url = `https://openstax.org/books/${book.slug}/pages/${number.replace('.', '-')}-${slugOf(title)}`;
    const section = { number, title, module, url };
    sections.push(section);
    for (const q of questionsOf(root)) {
      questions.push({
        ...q,
        id: `${book.slug}/${module}/${q.id}`,
        section: number,
        sectionTitle: title,
        source: { book: book.title, url, file: `https://github.com/${book.repo}/blob/${book.commit}/modules/${module}/index.cnxml` },
        license,
        attribution: `${book.title}, section ${number} ${title}, by ${book.authors}. OpenStax, Rice University. Access for free at ${url}`,
        changes: 'Taken out of the book page and reformatted. Wording not changed.',
        shareable: true,
        status: 'draft',
      });
    }
  }
  return { book: book.title, slug: book.slug, chapter: { number: chapter.number, title: book.chapter }, repo: book.repo, commit: book.commit, license, sections, questions };
}

function summary({ book, chapter, sections, questions }) {
  const count = (test, list = questions) => list.filter(test).length;
  const mc = (q) => q.kind === 'multiple-choice';
  const answered = (q) => q.answerSource !== null;
  console.log(`\n${book}, chapter ${chapter.number} ${chapter.title}`);
  for (const s of sections) {
    const mine = questions.filter((q) => q.section === s.number);
    console.log(`  ${s.number} ${s.title}: ${mine.length} questions, ${count(mc, mine)} multiple choice, ${count(answered, mine)} with answer, ${count((q) => q.needsFigure, mine)} need a figure`);
  }
  const groups = [...new Set(questions.map((q) => q.group))];
  for (const g of groups) {
    const mine = questions.filter((q) => q.group === g);
    console.log(`  ${g}: ${mine.length}, ${count(answered, mine)} with answer`);
  }
  const keyed = questions.filter((q) => q.answer !== null);
  const letters = [0, 1, 2, 3, 4].map((n) => `${'ABCDE'[n]} ${count((q) => q.answer === n)}`).join(', ');
  const longest = count((q) => q.options.every((o, i) => i === q.answer || o.length < q.options[q.answer].length), keyed);
  const stems = questions.filter(mc).map((q) => q.stem.length).sort((a, b) => a - b);
  console.log(`  total: ${questions.length}, ${count(mc)} multiple choice (${keyed.length} with the right option marked), ${count(answered)} with answer, ${count((q) => q.needsFigure)} need a figure`);
  console.log(`  right options: ${letters}. The right option is the longest in ${longest} of ${keyed.length}`);
  console.log(`  multiple-choice options: ${[...new Set(questions.filter(mc).map((q) => q.options.length))].join(', ')}. Stem length: ${stems[0]} to ${stems.at(-1)} characters, middle ${stems[stems.length >> 1]}`);
  const has = (re) => count((q) => [q.stem, ...q.options].some((s) => re.test(s)), keyed);
  console.log(`  with "all, none or both of the above" options: ${has(/\b(all|none|both) of (the above|these)\b/i)}. With NOT or EXCEPT: ${has(/\bNOT\b|\bexcept\b/i)}`);
  console.log(`  could not convert fully: ${count((q) => q.lost.length)} ${[...new Set(questions.flatMap((q) => q.lost))].join(', ')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  mkdirSync(OUT, { recursive: true });
  for (const book of BOOKS) {
    const result = await convert(book);
    writeFileSync(path.join(OUT, `${book.slug}.json`), `${JSON.stringify(result, null, 2)}\n`);
    summary(result);
  }
  console.log(`\nSaved to ${OUT}/. The text is not for AI: do not open these files in a coding session.`);
}
