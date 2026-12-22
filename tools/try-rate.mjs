// Tries private/openstax/rate.html in Edge or Chrome, with the keyboard only. Prints passes and counts, never question text.
// Pictures come from a page with made-up questions, saved to .logs/shots/, so they are safe for a coding session to look at.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withPage } from './browser.mjs';
import { until } from './cdp.mjs';
import { makePage, PAGE } from './rate.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail === '' ? '' : ` (${detail})`}`);
  if (!ok) failed++;
};

async function open(page, file) {
  await page.send('Page.navigate', { url: 'about:blank' });
  await until(() => page.evaluate("location.href === 'about:blank'"));
  await page.send('Page.navigate', { url: pathToFileURL(path.resolve(file)).href });
  if (!await until(() => page.evaluate("location.protocol === 'file:' && !!document.querySelector('#status')?.textContent"))) throw new Error('the page did not open');
}

const KEYS = { Tab: 9, Enter: 13, Escape: 27, ' ': 32, ArrowRight: 39 };
async function press(page, key) {
  const text = key.length === 1 ? key : key === 'Enter' ? '\r' : undefined;
  const event = { key, windowsVirtualKeyCode: KEYS[key] ?? key.toUpperCase().charCodeAt(0) };
  await page.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, ...event });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
}
const type = async (page, text) => { for (const c of text) await press(page, c); };

async function tabTo(page, selector) {
  // Each question takes about six presses.
  for (let i = 0; i < 200; i++) {
    if (await page.evaluate(`document.activeElement.matches(${JSON.stringify(selector)})`)) return true;
    await press(page, 'Tab');
  }
  return false;
}

async function tryReal(page) {
  const downloads = mkdtempSync(path.join(tmpdir(), 'premed-rate-'));
  try {
    await page.send('Runtime.enable');
    await page.send('Page.enable');
    await page.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await open(page, PAGE);

    const shape = await page.evaluate(`(() => {
      const cards = [...document.querySelectorAll('article')];
      const every = (test) => cards.filter(test).length;
      const books = {};
      for (const c of cards) books[c.dataset.book] = (books[c.dataset.book] ?? 0) + 1;
      return {
        cards: cards.length, books: Object.values(books), ids: new Set(cards.map((c) => c.dataset.id)).size,
        stems: every((c) => c.querySelector('.stem').textContent.trim().length > 10),
        options: every((c) => { const o = [...c.querySelectorAll('ol li')]; return o.length === 4 && o.every((x) => x.textContent.trim()) && new Set(o.map((x) => x.textContent)).size === 4; }),
        answers: every((c) => 'ABCD'.includes(c.querySelector('details strong').textContent)),
        hidden: every((c) => !c.querySelector('details').open),
        sources: every((c) => /OpenStax, Rice University/.test(c.querySelector('.source').textContent) && c.querySelector('.source a[href^="https://openstax.org/books/"]') && c.querySelector('.source a[href*="by-nc-sa"]')),
        outside: document.querySelectorAll('script[src], link, img, iframe').length,
        artifacts: every((c) => /\\[figure\\]|undefined|&(amp|lt|gt|#)/.test(c.querySelector('.stem').textContent + c.querySelector('ol').textContent)),
      };
    })()`);
    check('20 different questions, 10 per book', shape.cards === 20 && shape.ids === 20 && shape.books.join() === '10,10', `${shape.cards}: ${shape.books.join(' + ')}`);
    check('every question has text and 4 different options', shape.stems === 20 && shape.options === 20, `${shape.stems}, ${shape.options}`);
    check('every answer is one of the options and starts hidden', shape.answers === 20 && shape.hidden === 20);
    check('every question shows source and license', shape.sources === 20, shape.sources);
    check('no conversion leftovers', shape.artifacts === 0, shape.artifacts);
    check('one file, nothing loaded from elsewhere', shape.outside === 0);

    check('the copy box is out of sight until needed', await page.evaluate("document.querySelector('#out').offsetHeight === 0"));
    await press(page, 'a');
    check('A shows the answer', await page.evaluate("document.querySelector('article details').open"));
    for (let i = 0; i < 20; i++) {
      await press(page, String((i % 3) + 1));
      if (i === 0) {
        await press(page, 'n');
        await type(page, 'jk 1');
        await press(page, 'Escape');
      }
      await press(page, 'j');
    }
    const rated = () => page.evaluate("document.querySelectorAll('article input:checked').length");
    const noted = () => page.evaluate("document.querySelector('article textarea').value === 'jk 1'");
    check('all 20 rated with keys alone', await rated() === 20, await rated());
    check('letters and numbers typed in a note stay in the note', await noted());
    await press(page, 'k');
    check('K goes back', await page.evaluate("[...document.querySelectorAll('article')].findIndex((c) => c.classList.contains('current')) === 18"));

    const onChoice = await tabTo(page, 'input[name=choice]');
    await press(page, ' ');
    await press(page, 'ArrowRight');
    check('the final choice can be made with Tab, Space and arrows', onChoice && await page.evaluate("document.querySelector('input[name=choice]:checked')?.value") === 'basics');

    await open(page, PAGE);
    check('ratings, note and choice are still there after reopening', await rated() === 20 && await noted() && await page.evaluate("document.querySelector('input[name=choice]:checked')?.value") === 'basics');

    const ready = (r) => r.seed === 528 && r.choice === 'basics' && r.ratings.length === 20 && r.sources.length === 2
      && r.ratings.every((x, i) => x.rating === ['good', 'basics', 'bad'][i % 3]) && r.ratings[0].note === 'jk 1';
    // Copying is refused first, to see the fallback, and then allowed.
    await page.evaluate("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('refused')) } })");
    check('Copy can be reached with Tab', await tabTo(page, '#copy'));
    await press(page, 'Enter');
    const shown = await until(() => page.evaluate("document.querySelector('#out').hidden ? null : document.querySelector('#out').value"), { ms: 3000 });
    check('Copy shows the result when the browser refuses', !!shown && ready(JSON.parse(shown)));
    await page.evaluate("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.copied = t; } } })");
    await page.evaluate("document.querySelector('#copy').focus()");
    await press(page, 'Enter');
    const copied = await until(() => page.evaluate('window.copied'), { ms: 3000 });
    check('Copy hands over the result', !!copied && ready(JSON.parse(copied)));

    await page.evaluate("document.querySelector('#save').focus()");
    await press(page, 'Enter');
    const file = await until(() => readdirSync(downloads).find((f) => f.endsWith('.json')), { ms: 5000 });
    const saved = file && await until(() => JSON.parse(readFileSync(path.join(downloads, file), 'utf8')), { ms: 3000 });
    check('Save writes a JSON file', !!saved && ready(saved), file ?? 'no file');
    const fields = saved ? [...new Set(saved.ratings.flatMap(Object.keys))].join() : '';
    check('the result holds no question text', fields === 'id,book,section,rating,note', fields);

    for (const width of [1200, 360]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: false });
      const wide = await page.evaluate('document.documentElement.scrollWidth');
      check(`fits a window ${width} wide`, wide <= width, wide);
    }
    check('no page errors', page.errors.length === 0, page.errors.length);
  } finally {
    rmSync(downloads, { recursive: true, force: true });
  }
}

/** Made-up questions, so the pictures hold nothing from OpenStax. */
const SAMPLE = [0, 1, 2].map((i) => ({
  id: `sample/${i}`, section: '1.1', stem: `Sample question ${i + 1}, made up to check the layout. How many H<sub>2</sub>O molecules are in this sentence?`,
  options: ['One', 'Two, with a longer line to see how an option wraps when it does not fit on one line of the card', 'Three', 'None'], answer: 0,
  source: { book: 'Sample book', url: 'https://openstax.org/' }, license: { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  attribution: 'Sample book, section 1.1 Sample section, by the authors. OpenStax, Rice University. Access for free at https://openstax.org/', changes: 'Reformatted.',
}));

async function shoot(page) {
  const out = '.logs/shots';
  mkdirSync(out, { recursive: true });
  const sample = '.logs/rate-sample.html';
  writeFileSync(sample, makePage(SAMPLE, { seed: 0, sources: [] }));
  await page.send('Page.enable');
  for (const [look, width] of [['light', 1000], ['dark', 1000], ['dark', 360]]) {
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: look }] });
    await page.send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false });
    await open(page, sample);
    for (const key of ['a', '1', 'j', '2']) await press(page, key);
    await page.evaluate('scrollTo(0, 0)');
    const { data } = await page.send('Page.captureScreenshot');
    writeFileSync(`${out}/rate.${look}.${width}.png`, Buffer.from(data, 'base64'));
  }
  console.log(`saved 3 pictures of made-up questions to ${out}`);
}

await withPage(tryReal);
await withPage(shoot);
process.exit(failed ? 1 : 0);
