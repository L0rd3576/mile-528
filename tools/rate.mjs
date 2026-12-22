// Writes private/openstax/rate.html: 20 converted questions to rate, 10 per book. Open the file in a browser.
// Run `node tools/openstax.mjs` first. This prints counts only, because the text is not for AI.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { OUT } from './openstax.mjs';

export const PAGE = path.join(OUT, 'rate.html');
const SEED = 528;
const PER_BOOK = 10;

/** Picks the same questions every time for the same seed. */
export function pick(questions, count, seed) {
  let state = seed;
  const random = () => { // mulberry32
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const left = [...questions];
  for (let i = left.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [left[i], left[j]] = [left[j], left[i]];
  }
  const chosen = new Set(left.slice(0, count));
  return questions.filter((q) => chosen.has(q));
}

/** Only multiple choice with a marked answer: the MCAT has no other kind, and the app can score it by itself. */
export const usable = (q) => q.kind === 'multiple-choice' && q.answer !== null && !q.needsFigure && !q.lost.length;

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const RATINGS = [['good', 'Good'], ['basics', 'Basics only'], ['bad', 'Bad']];
const CHOICES = [['use', 'Use them'], ['basics', 'Use only for basics'], ['drop', 'Drop them']];

const radios = (name, options, keys) => options.map(([value, label], i) =>
  `<label><input type="radio" name="${name}" value="${value}">${label}${keys ? ` <kbd>${i + 1}</kbd>` : ''}</label>`).join('\n');

function card(q, i, total) {
  const letter = 'ABCDEFGH'[q.answer];
  return `<article tabindex="-1" data-id="${escape(q.id)}" data-book="${escape(q.source.book)}" data-section="${escape(q.section)}" aria-labelledby="h${i}">
<h2 id="h${i}">Question ${i + 1} of ${total} <span>${escape(q.source.book)}</span></h2>
<div class="stem">${q.stem}</div>
<ol type="A">${q.options.map((o) => `<li>${o}</li>`).join('')}</ol>
<details><summary>Show answer <kbd>A</kbd></summary><p>The book's answer: <strong>${letter}</strong></p></details>
<fieldset><legend>Your rating</legend>
${radios(`r${i}`, RATINGS, true)}
</fieldset>
<label class="note">Note (optional) <kbd>N</kbd><textarea rows="2"></textarea></label>
<p class="source">${escape(q.attribution).replace(escape(q.source.url), `<a href="${escape(q.source.url)}" target="_blank" rel="noreferrer">${escape(q.source.url)}</a>`)}.
License: <a href="${escape(q.license.url)}" target="_blank" rel="noreferrer">${escape(q.license.name)}</a>. ${escape(q.changes)}</p>
</article>`;
}

const STYLE = `
:root { color-scheme: light dark; --back: light-dark(#f6f6f4, #17181a); --card: light-dark(#fff, #212326); --text: light-dark(#1d1f21, #e8e8e6); --soft: light-dark(#5b5f64, #a9adb2); --line: light-dark(#d4d5d2, #3d4045); --accent: light-dark(#1f5fa8, #8ab8ee); }
html { scroll-padding-bottom: 7rem; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; background: var(--back); color: var(--text); font: 17px/1.55 system-ui, sans-serif; }
main { max-width: 46rem; margin: 0 auto; padding: 2rem 1rem 8rem; }
h1 { font-size: 1.6rem; margin: 0 0 .5rem; }
h2 { font-size: 1rem; margin: 0 0 .75rem; }
h2 span, .source, .hint { color: var(--soft); font-weight: 400; }
article, .choice { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 1.25rem; margin: 1.25rem 0; scroll-margin-top: 1rem; overflow-wrap: anywhere; }
article.current { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
article:focus { outline: none; }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
ol { padding-left: 1.75rem; } li { margin: .3rem 0; }
summary { cursor: pointer; width: fit-content; }
fieldset { border: 0; padding: 0; margin: 1rem 0; display: flex; flex-wrap: wrap; gap: .5rem; }
legend { padding: 0; margin-bottom: .4rem; font-weight: 600; }
fieldset label { border: 1px solid var(--line); border-radius: 8px; padding: .4rem .75rem; cursor: pointer; }
fieldset label:has(:checked) { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
input { accent-color: var(--accent); margin: 0 .4rem 0 0; }
textarea { display: block; width: 100%; margin-top: .3rem; font: inherit; color: inherit; background: var(--back); border: 1px solid var(--line); border-radius: 8px; padding: .5rem; }
kbd { font: .75em ui-monospace, monospace; color: var(--soft); border: 1px solid var(--line); border-radius: 4px; padding: 0 .35em; }
a { color: var(--accent); }
.source { font-size: .8rem; margin: 1rem 0 0; }
footer { position: fixed; inset: auto 0 0; background: var(--card); border-top: 1px solid var(--line); padding: .6rem 1rem; display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: center; justify-content: center; }
button { font: inherit; color: var(--card); background: var(--accent); border: 0; border-radius: 8px; padding: .4rem 1rem; cursor: pointer; }
#out { max-width: 46rem; }
`;

// Runs in the page. The result holds ids, ratings and notes, never question text, so a coding session may read it.
function script(setup) {
  const cards = [...document.querySelectorAll('article')];
  const choice = [...document.querySelectorAll('input[name=choice]')];
  const status = document.querySelector('#status');
  const out = document.querySelector('#out');
  const KEY = `openstax-ratings ${setup.seed} ${cards.map((c) => c.dataset.id).join()}`;
  let current = 0;

  const rating = (card) => card.querySelector('input:checked')?.value ?? null;
  const note = (card) => card.querySelector('textarea');
  const result = () => ({
    ...setup,
    savedAt: new Date().toISOString(),
    choice: choice.find((c) => c.checked)?.value ?? null,
    ratings: cards.map((c) => ({ id: c.dataset.id, book: c.dataset.book, section: c.dataset.section, rating: rating(c), note: note(c).value.trim() })),
  });
  const progress = () => `${cards.filter(rating).length} of ${cards.length} rated`;
  const changed = () => {
    status.textContent = progress();
    try { localStorage.setItem(KEY, JSON.stringify(result())); } catch { /* The page works without it, but forgets when closed. */ }
  };
  const mark = (i) => {
    cards[current].classList.remove('current');
    current = i;
    cards[current].classList.add('current');
  };
  const go = (i) => {
    if (i < 0 || i >= cards.length) return;
    mark(i);
    cards[i].focus({ preventScroll: true });
    cards[i].scrollIntoView({ block: 'start' });
  };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    for (const [i, r] of (saved?.ratings ?? []).entries()) {
      if (r.rating) cards[i].querySelector(`input[value=${r.rating}]`).checked = true;
      note(cards[i]).value = r.note;
    }
    for (const c of choice) c.checked = c.value === saved?.choice;
  } catch { /* Nothing saved, or not allowed to read it. */ }
  status.textContent = progress();
  mark(0);

  document.addEventListener('input', changed);
  document.addEventListener('focusin', (e) => {
    const i = cards.indexOf(e.target.closest('article'));
    if (i >= 0) mark(i);
  });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const card = cards[current];
    if (e.target.matches('textarea')) {
      if (e.key === 'Escape') card.focus({ preventScroll: true });
      return;
    }
    const key = e.key.toLowerCase();
    if (key === 'j') go(current + 1);
    else if (key === 'k') go(current - 1);
    else if (key === 'a') { const d = card.querySelector('details'); d.open = !d.open; }
    else if (key === 'n') note(card).focus();
    else if ('123'.includes(key)) {
      card.querySelectorAll('input')[key - 1].checked = true;
      changed();
    } else return;
    e.preventDefault();
  });

  const text = () => JSON.stringify(result(), null, 2);
  document.querySelector('#save').addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text()], { type: 'application/json' }));
    link.download = 'openstax-ratings.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    status.textContent = `Saved to your downloads, ${progress()}`;
  });
  document.querySelector('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text());
      status.textContent = `Copied, ${progress()}`;
    } catch {
      out.hidden = false;
      out.value = text();
      out.select();
      status.textContent = `Press Ctrl+C to copy, ${progress()}`;
    }
  });
}

/** The whole page. `questions` are converted questions, whose HTML the converter has already made safe. */
export function makePage(questions, setup) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Rate OpenStax questions</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>Rate ${questions.length} OpenStax questions</h1>
<p>Would these help you practise for the MCAT?</p>
<ul>
<li><strong>Good:</strong> worth practising with.</li>
<li><strong>Basics only:</strong> right, but it just checks a fact or is much easier than the exam.</li>
<li><strong>Bad:</strong> wrong, unclear or off topic.</li>
</ul>
<p class="hint">Keys: <kbd>J</kbd> next, <kbd>K</kbd> previous, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> rate, <kbd>A</kbd> show or hide the answer, <kbd>N</kbd> write a note, <kbd>Esc</kbd> leave the note.
Ratings are kept in this browser until you save them. Please do not copy question text into the notes: OpenStax does not allow it to be given to AI, and a coding session will read them.</p>
${questions.map((q, i) => card(q, i, questions.length)).join('\n')}
<div class="choice"><fieldset><legend>Your choice for OpenStax questions</legend>
${radios('choice', CHOICES)}
</fieldset></div>
</main>
<footer><span id="status" role="status"></span><button id="save" type="button">Save as file</button><button id="copy" type="button">Copy</button><textarea id="out" rows="4" readonly hidden aria-label="Result to copy"></textarea></footer>
<script>(${script})(${JSON.stringify(setup).replace(/</g, '\\u003c')});</script>
</body>
</html>
`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const books = ['biology-2e', 'psychology-2e'].map((slug) => {
    const file = path.join(OUT, `${slug}.json`);
    if (!existsSync(file)) throw new Error(`${file} is missing, run: node tools/openstax.mjs`);
    return JSON.parse(readFileSync(file, 'utf8'));
  });
  const chosen = books.flatMap((b) => {
    const from = b.questions.filter(usable);
    if (from.length < PER_BOOK) throw new Error(`${b.book}: only ${from.length} usable questions`);
    console.log(`${b.book}: ${PER_BOOK} of ${from.length} usable questions`);
    return pick(from, PER_BOOK, SEED);
  });
  writeFileSync(PAGE, makePage(chosen, { seed: SEED, sources: books.map((b) => ({ book: b.book, chapter: b.chapter.title, commit: b.commit })) }));
  console.log(`Open ${path.resolve(PAGE)}`);
}
