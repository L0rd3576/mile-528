import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useAddress } from '../../core/navigation';
import module from '.';
import { Blocks } from './Blocks';
import { categories, forReading, loadTopic, readable, topics } from './library';
import type { PackFile, Source, TopicFile } from './pack';

const TOPIC = '1a-control-of-enzyme-activity';
function App() {
  return <module.Page path={useAddress().slice(1)} dated={async () => []} />;
}
async function open(address = '') {
  cleanup();
  location.hash = `#/mcat/${address}`;
  render(<App />);
  // The topic's files are read when it opens.
  await screen.findAllByRole('heading', { level: address ? 2 : 1 });
}
const follow = (work: () => void) => act(async () => { work(); window.dispatchEvent(new Event('hashchange')); });
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const sections = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

afterEach(() => { cleanup(); location.hash = ''; });

test('the outline lists every category, links the ones with content, and says how many there are', async () => {
  await open();
  for (const c of categories) expect(screen.getByText(c.id), c.id).toBeTruthy();
  expect(screen.getByText(/1 of the 31 content categories has a topic so far/)).toBeTruthy();
  expect(screen.getAllByRole('link', { name: 'Control of Enzyme Activity' })).toHaveLength(2);
});

test('a topic is read from the first concept to the last', async () => {
  await open(TOPIC);
  await follow(() => fireEvent.click(screen.getByRole('button', { name: 'Start reading' })));
  const seen = [heading()];
  for (let next; (next = screen.queryByRole('button', { name: /^Next/ })); seen.push(heading())) await follow(() => fireEvent.click(next!));
  expect(seen).toEqual(topics[0]!.concepts.map((c) => c.title));
  await follow(() => fireEvent.click(screen.getByRole('button', { name: 'Back to the topic' })));
  expect(heading()).toBe('Control of Enzyme Activity');
});

test('a concept shows the idea first and the sources last, and compares it with what it is confused with', async () => {
  await open(`${TOPIC}/c-uncompetitive`);
  expect(sections().filter((s) => !['Connections', 'In this topic'].includes(s ?? ''))).toEqual(['The idea', 'Often confused with', 'Common mistake', 'Conditions and limits', 'Sources']);
  expect(document.querySelector('.ui-reading')?.textContent).toContain('so some enzyme is always out of action even when substrate is plentiful, and Vmax falls.');
  const table = within(screen.getByRole('table', { name: 'How they differ' }));
  expect(table.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Feature', 'Uncompetitive inhibition', 'Competitive inhibition', 'Noncompetitive inhibition']);
  expect(screen.getAllByText(/It would be this one if/).map((e) => e.textContent)).toEqual(['It would be this one if it also bound E, with equal affinity.', 'It would be this one if it bound E instead of ES.']);
  expect(screen.getByText(/10\.1042\/bse0590001/).textContent).toContain('CC BY 3.0');
});

test('a hidden concept cannot be reached or seen anywhere', async () => {
  await open(`${TOPIC}/c-km`);
  expect(sections()).not.toContain('Often confused with');
  await open(TOPIC);
  expect(document.body.innerHTML).not.toContain('c-kcat');
  cleanup();
  location.hash = `#/mcat/${TOPIC}/c-kcat`;
  render(<App />);
  expect(await screen.findByText('This concept is not here')).toBeTruthy();
  await open('no-such-topic').catch(() => {});
  expect(screen.getByText('This topic is not here')).toBeTruthy();
});

test('something approved only for another use is not shown for reading, nor are links to it', async () => {
  const files = import.meta.glob<TopicFile>('/content/enzyme-kinetics/topics/*.json', { eager: true, import: 'default' });
  const sources = Object.values(import.meta.glob<Source[]>('/content/enzyme-kinetics/sources.json', { eager: true, import: 'default' }))[0]!;
  const packs = structuredClone(Object.values(import.meta.glob<PackFile>('/content/enzyme-kinetics/pack.json', { eager: true, import: 'default' })));
  packs[0]!.topics[0]!.concepts.find((c) => c.id === 'c-competitive')!.uses = ['recall'];
  const entry = readable(packs)[0]!;
  const topic = forReading(entry, [{ file: Object.values(files)[0]!, sources, figureUrl: () => '' }], new Set(entry.concepts.map((c) => c.id)));
  expect(topic.lessons).toHaveLength(6);
  const links = topic.lessons.flatMap((l) => [...l.needs, ...l.partOf, ...l.confusedWith, ...l.switches.map((s) => s.then)]);
  expect(links).not.toContain('c-competitive');
  expect(topic.groups.flatMap((g) => g.members)).not.toContain('c-competitive');
  expect((await loadTopic(topics[0]!)).lessons).toHaveLength(7);
});

test('symbols get a subscript without changing the text, and figures have a description', () => {
  const text = "Km,app = Km(1 + [I]/Ki), Ki' and 2Vmax; Kmart";
  const { container } = render(
    <Blocks
      body={[{ kind: 'text', text }, { kind: 'table', head: ['', 'Km'], rows: [['a', '3.0']] }, { kind: 'figure', figure: 'f' }]}
      figures={[{ id: 'f', url: '/f.svg', alt: 'Two lines crossing' }]}
    />,
  );
  expect(container.querySelector('p')?.textContent).toBe(text);
  expect([...container.querySelectorAll('p sub')].map((s) => s.textContent)).toEqual(['m,app', 'm', 'i', 'i']);
  expect(screen.getByRole('img', { name: 'Two lines crossing' })).toBeTruthy();
  expect(screen.getByRole('cell', { name: '3.0' })).toBeTruthy();
});
