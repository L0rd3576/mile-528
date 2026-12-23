import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { calculate, checkPacks } from '../src/modules/mcat/pack.ts';
import { blocks, categories, convert, outOfDate, readPacks } from './content.mjs';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const outline = categories(json('docs/mcat-outline.json'));
// The invented trial and its pack, so that new content cannot break these tests.
const FAKE = 'src/modules/mcat/testing';
const trial = () => ({ items: json(`${FAKE}/trial/items.json`), approvals: json(`${FAKE}/trial/approvals.json`), sources: json(`${FAKE}/trial/sources.json`) });
const invented = () => readPacks(`${FAKE}/packs`)[0];
const topicOf = (p) => Object.values(p.topics)[0];
const concept = (p, id) => topicOf(p).concepts.find((c) => c.id === id);

/** The invented pack with one thing broken must fail with this message and no other. */
const rejects = (breakIt, message) => {
  const pack = invented();
  breakIt(pack);
  const problems = checkPacks([pack], outline);
  assert.equal(problems.length, 1, problems.join('\n'));
  assert.match(problems[0], message);
};

test('the packs in the app pass, and match their trials', () => {
  assert.deepEqual(checkPacks(readPacks(), outline), []);
  assert.deepEqual(outOfDate(readPacks()), []);
});

test('the invented pack passes too, and a pack that was edited by hand is noticed', () => {
  assert.deepEqual(checkPacks([invented()], outline), []);
  assert.deepEqual(outOfDate([invented()]), []);
  const edited = invented();
  concept(edited, 'c-half').mistake = 'Reworded.';
  assert.match(outOfDate([edited]).join(), /differs from src\/modules\/mcat\/testing\/trial/);
});

test('packs with missing or wrong parts', () => {
  rejects((p) => { p.pack.format = 2; }, /pack\.json: format is 2, but this app reads format 1/);
  rejects((p) => { p.pack = null; }, /format is undefined/);
  rejects((p) => { delete concept(p, 'c-half').mistake; }, /concepts\[c-half\]\.mistake must be text/);
  rejects((p) => { concept(p, 'c-half').tpye = 'term'; }, /tpye is not part of the format/);
  rejects((p) => { concept(p, 'c-half').type = 'idea'; }, /type is "idea", but must be one of: term/);
  rejects((p) => { concept(p, 'c-half').evidence = []; }, /evidence needs at least 1, and has 0/);
  rejects((p) => { concept(p, 'c-half').body = [{ kind: 'video' }]; }, /kind is "video"/);
  rejects((p) => { p.pack.shareable = false; }, /not shareable/);
  rejects((p) => { p.pack.topics[0].category = '1Z'; }, /"1Z", which is not in the MCAT outline/);
  rejects((p) => { p.pack.topics[0].concepts[0].title = 'Other'; }, /differ from its file/);
  rejects((p) => { p.topics = {}; }, /has no file topics\//);
});

test('missing sources, broken links and wrong numbers', () => {
  rejects((p) => { concept(p, 'c-half').evidence[0].source = 'gone-2020'; }, /concept "c-half": cites the source "gone-2020"/);
  rejects((p) => { concept(p, 'c-half').needs = ['c-top']; }, /concept "c-half": needs "c-top", which is not in any pack/);
  rejects((p) => { concept(p, 'c-half').confusedWith = ['c-half']; }, /is confused with itself/);
  rejects((p) => { concept(p, 'c-uneven').switches[0].then = 'c-gone'; }, /can turn into "c-gone"/);
  rejects((p) => { concept(p, 'c-half').calculations[0].expected = 0.6; }, /gives 0\.5, not 0\.6/);
  rejects((p) => { delete concept(p, 'c-uneven').features.half_crowd; }, /"c-uneven" must have exactly the features of its group/);
  rejects((p) => { topicOf(p).questions[0].options[0].correct = true; }, /has 2 correct options/);
  rejects((p) => { topicOf(p).questions[0].tests = ['c-top']; }, /tests "c-top"/);
  const twice = checkPacks([invented(), { ...invented(), folder: 'copy' }], outline).join('\n');
  assert.match(twice, /two packs have the id/);
  assert.match(twice, /"c-half" is used twice/);
});

test('figures, and a passage with several questions', () => {
  const pack = invented();
  const topic = topicOf(pack);
  const { evidence, uses, checked } = topic.concepts[0];
  topic.figures.push({ id: 'f-plot', file: 'plot.svg', alt: 'Two lines.' });
  topic.passages.push({ id: 'p-one', title: 'A study', uses, checked, evidence, calculations: [], body: [{ kind: 'text', text: 'Words.' }, { kind: 'figure', figure: 'f-plot' }] });
  assert.match(checkPacks([pack], outline).join('\n'), /needs the file figures\/plot\.svg[^]*"p-one": has no questions/);
  pack.figures.push('plot.svg');
  for (const q of topic.questions.slice(0, 2)) q.passage = 'p-one';
  assert.deepEqual(checkPacks([pack], outline), []);
  topic.passages[0].body[1].figure = 'f-gone';
  assert.match(checkPacks([pack], outline).join(), /shows the figure "f-gone"/);
});

test('calculations are worked out, not run as code', () => {
  assert.equal(calculate('-1/x+2*(3-1)', { x: -0.25 }), 8);
  assert.equal(calculate('8/2/2-1-1', {}), 0);
  for (const bad of ['process', 'constructor', '2+', '(2', '2 3', '2;3']) assert.throws(() => calculate(bad, {}));
});

const made = (t) => convert(t, { id: 'x', title: 'X', from: 'y' });

test('converting copies the words, and leaves out what is not approved with its links', () => {
  const t = trial();
  const { pack, topics, notes } = made(t);
  const topic = Object.values(topics)[0];
  assert.deepEqual(pack.topics[0].concepts.map((c) => c.id), Object.keys(t.approvals).filter((id) => id.startsWith('c-') && id !== 'c-top'));
  assert.doesNotMatch(JSON.stringify([pack, topics]), /c-top|q-top/);
  assert.match(notes.join('\n'), /c-top: left out, unverified/);
  assert.match(notes.join('\n'), /q-top: held back, it tests c-top/);
  for (const c of topic.concepts) assert.deepEqual(c.body, blocks(t.items.concepts.find((x) => x.id === c.id).explanation));
  // Once it is approved, it and everything that waited for it come back.
  t.approvals['c-top'] = { ...t.approvals['c-half'] };
  const later = made(t);
  const all = Object.values(later.topics)[0];
  assert.equal(all.concepts.length, 8);
  assert.equal(all.questions.length, 4);
  assert.ok(all.groups.some((g) => g.id === 'gate-numbers'));
  assert.deepEqual(checkPacks([{ ...later, folder: 'x', figures: [] }], outline), []);
});

test('a trial the converter does not fully understand is refused', () => {
  const refuses = (change, message) => { const t = trial(); change(t); assert.throws(() => made(t), message); };
  refuses((t) => { t.items.concepts[0].history = 'x'; }, /does not know: history/);
  refuses((t) => { delete t.approvals['c-half']; }, /c-half has no entry in approvals/);
  refuses((t) => { t.items.concepts[1].links.needs = ['c-typo']; }, /c-typo, which is not in items/);
  refuses((t) => { t.sources[0].label = 'link only'; }, /cannot be used/);
});

test('tables in lab text become table blocks', () => {
  assert.deepEqual(blocks('One.\n\n| | A |\n|---|---|\n| x | 1 |\n\nTwo?'), [
    { kind: 'text', text: 'One.' }, { kind: 'table', head: ['', 'A'], rows: [['x', '1']] }, { kind: 'text', text: 'Two?' },
  ]);
});
