// The only tests of the content in the app. Everything else is tested with the invented pack in testing/.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import clues from './activities/which-one/clues.json';
import { packs } from './installed';
import { loadTopic, topics } from './library';
import type { Block } from './pack';
import { ConceptPage, TopicPage } from './Reader';
import type { Shown } from './study/activity';
import { activities, itemsOf } from './study/items';
import { StageView } from './study/Session';

const all = await Promise.all(topics.map(loadTopic));
const made = all.map((topic) => ({ topic, ...itemsOf(topic) }));

const plain = (body: Block[]) => body.map((b) => (b.kind === 'text' ? b.text : b.kind === 'table' ? [b.head, ...b.rows].map((r) => `| ${r.join(' | ')} |`).join('\n') : `[${b.figure}]`)).join('\n');
const print = (s: Shown) => [
  `**${s.title}** ${plain(s.body)}`, ...(s.choices ?? []).map((c) => `- ${c}`), `Answer: ${s.answer}`, ...(s.why ? [`Why: ${s.why}`] : []),
].join('\n');

afterEach(cleanup);

// The file is the list a person has read. When content or wording changes, this fails: read what changed, then run vitest with -u.
test('every item the content can produce, and everything refused, was read by a person', async () => {
  const text = [
    '# Every study item, as read and approved',
    'Made by `src/modules/mcat/content.test.tsx`. Read every change before accepting it.',
    ...made.flatMap(({ topic, items, refused }) => [
      `# ${topic.entry.name}`,
      ...Object.keys(activities).flatMap((id) => [
        `## ${activities[id]!.name}`,
        ...items.filter((c) => c.activity === id).flatMap((c) => [`### ${c.key}`, ...c.item.stages.map((s) => `Step ${s.id} (${s.thinking}; ${s.concepts.join(', ')})\n${print(s.shown)}`)]),
        '### Refused',
        refused.filter((r) => r.activity === id).map((r) => `- ${r.from}: ${r.why}`).join('\n') || 'Nothing.',
      ]),
      '## Concepts that cannot come back in a second activity',
      topic.lessons.filter((l) => new Set(items.filter((c) => c.concepts.includes(l.id)).map((c) => c.activity)).size < 2).map((l) => `- ${l.id}`).join('\n') || 'None.',
    ]),
  ].join('\n\n');
  await expect(`${text}\n`).toMatchFileSnapshot('../../../docs/mcat-items.md');
});

test('everything approved can be read and practiced', () => {
  const ids = (use: string) => Object.values(packs).flatMap((p) => p.topics.flatMap((t) => t.concepts)).filter((c) => (c.uses as string[]).includes(use)).map((c) => c.id);
  expect(all.flatMap((t) => t.lessons.map((l) => l.id)).sort()).toEqual(ids('teach').sort());
  const practiced = new Set(made.flatMap((m) => m.items.flatMap((c) => c.concepts)));
  expect(ids('recall').filter((id) => !practiced.has(id))).toEqual([]);
  const keys = made.flatMap((m) => m.items.map((c) => c.key));
  expect(new Set(keys).size).toBe(keys.length);
  for (const q of all.flatMap((t) => t.questions)) expect(keys.some((k) => k.includes(`/${q.id}/`)), q.id).toBe(true);
});

// The invented pack is small, so real content could still hold something that a screen cannot show.
test('every page and every step opens', () => {
  for (const { topic, items } of made) {
    render(<TopicPage topic={topic} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(topic.entry.name);
    cleanup();
    for (const lesson of topic.lessons) {
      render(<ConceptPage topic={topic} lesson={lesson} />);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(lesson.title);
      cleanup();
    }
    for (const c of items) {
      for (const stage of c.item.stages) {
        render(<StageView activity={activities[c.activity]!} stage={stage} seed="x" place="" save={async () => {}} next={() => {}} stop={() => {}} />);
        expect(screen.getByText('How sure are you?'), c.key).toBeTruthy();
        cleanup();
      }
    }
  }
}, 60_000);

test('every sentence of "Which one is it?" belongs to a feature value that exists', () => {
  const values = new Set(all.flatMap((t) => t.lessons.flatMap((l) => Object.entries(l.features ?? {}).map((f) => f.join(': ')))));
  const written = Object.entries(clues.sentences).flatMap(([feature, of]) => Object.keys(of).map((value) => `${feature}: ${value}`));
  expect(written.filter((w) => !values.has(w))).toEqual([]);
  const groups = all.flatMap((t) => t.groups.map((g) => g.id));
  expect(Object.keys(clues.given).filter((g) => !groups.includes(g))).toEqual([]);
});
