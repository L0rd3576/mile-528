// Every question here is made up. None comes from OpenStax.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chapterOf, parseXml, questionsOf, slugOf } from './openstax.mjs';
import { makePage, pick, usable } from './rate.mjs';

const MODULE = `<?xml version="1.0"?>
<document xmlns="x"><!-- note --><title>Made up</title><content>
<figure id="f1"><media><image mime-type="image/jpg" src="../../media/one.jpg"/></media></figure>
<section class="review-questions">
<exercise id="q1"><problem id="p1"><para id="a">Is CO<sub>2</sub> &lt; <emphasis effect="italics">two</emphasis> &#x3B1;?</para>
<list list-type="enumerated"><item>no</item><item>yes</item></list></problem><solution id="s1"><label/><para id="b"> B </para></solution></exercise>
<exercise id="q2"><problem id="p2"><para id="c"><link target-id="f1"/>What is shown?</para></problem><solution id="s2"><para id="d">A model answer.</para></solution></exercise>
<exercise id="q3"><problem id="p3"><para id="e">Tell a <m:math><m:mi>x</m:mi></m:math> story.</para></problem></exercise>
</section></content></document>`;

test('questions are converted with answers, figures and formatting', () => {
  const [mc, figure, open] = questionsOf(parseXml(MODULE));
  assert.equal(mc.kind, 'multiple-choice');
  assert.equal(mc.stem, 'Is CO<sub>2</sub> &lt; <em>two</em> α?');
  assert.deepEqual(mc.options, ['no', 'yes']);
  assert.equal(mc.answer, 1);
  assert.equal(mc.group, 'review-questions');
  assert.ok(usable(mc));

  assert.equal(figure.kind, 'open');
  assert.equal(figure.answerText, 'A model answer.');
  assert.deepEqual([figure.needsFigure, figure.figures], [true, ['one.jpg']]);

  assert.equal(open.answerSource, null);
  assert.deepEqual(open.lost, ['m:math', 'm:mi']);
  assert.ok(!usable(figure) && !usable(open));
});

test('broken input stops the conversion', () => {
  assert.throws(() => parseXml('<a><b></a></b>'), /closes/);
  assert.throws(() => parseXml('<a>'), /never closed/);
  assert.throws(() => parseXml('<a>1 < 2</a>'), /cannot read/);
  assert.throws(() => parseXml('<a>&nbsp;</a>'), /unknown entity/);
  assert.throws(() => questionsOf(parseXml(MODULE.replace(' B ', ' E '))), /not one of the options/);
});

test('chapters are numbered through units, and addresses match the website', () => {
  const chapter = (title, ...ids) => `<col:subcollection><md:title>${title}</md:title><col:content>${ids.map((i) => `<col:module document="${i}"/>`).join('')}</col:content></col:subcollection>`;
  const book = parseXml(`<c><col:module document="preface"/><col:subcollection><md:title>Unit</md:title><col:content>${chapter('One', 'a')}${chapter('Two', 'b', 'c')}</col:content></col:subcollection></c>`);
  assert.deepEqual(chapterOf(book, 'Two'), { number: 2, modules: ['b', 'c'] });
  assert.throws(() => chapterOf(book, 'Three'), /no chapter/);
  assert.equal(slugOf('Observational Learning (Modeling)'), 'observational-learning-modeling');
  assert.equal(slugOf('ATP: Adenosine Triphosphate'), 'atp-adenosine-triphosphate');
});

test('the same seed picks the same questions', () => {
  const list = Array.from({ length: 16 }, (_, i) => i);
  assert.deepEqual(pick(list, 10, 528), pick(list, 10, 528));
  assert.notDeepEqual(pick(list, 10, 528), pick(list, 10, 529));
  assert.equal(new Set(pick(list, 10, 528)).size, 10);
});

test('the page carries no question text in its script', () => {
  const [q] = questionsOf(parseXml(MODULE));
  const page = makePage([{ ...q, section: '1.1', source: { book: 'Made up', url: 'https://example.org/a' }, license: { name: 'None', url: 'https://example.org/b' }, attribution: 'Us at https://example.org/a', changes: 'None.' }], { seed: 1 });
  const [, script] = page.split('<script>');
  assert.ok(page.includes(q.stem) && !script.includes('CO<sub>'));
  assert.ok(page.includes('<a href="https://example.org/a"'));
});
