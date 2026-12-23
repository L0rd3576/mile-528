// A question to answer from memory, then the answer to compare with.
import { Section } from '../../../../ui';
import { Blocks, Text } from '../../Blocks';
import type { Figure, Lesson } from '../../library';
import type { Block } from '../../pack';
import { defineActivity, inWords, type Item } from '../../study/activity';
import prompts from './prompts.json';

type Card = { title: string; prompt: string; back: Block[]; figures: Figure[] };

const card = (c: Lesson, id: string, prompt: string, back: Block[]): Item<Card> => ({
  id: `${c.id}/${id}`,
  stages: [{
    id: 'recall', concepts: [c.id], thinking: 'recall',
    shown: {
      title: c.title, body: [{ kind: 'text', text: prompt }],
      answer: inWords(back, c.figures).map((b) => (b.kind === 'text' ? b.text : b.kind === 'table' ? [b.head, ...b.rows].map((r) => r.join(', ')).join('; ') : '')).join('\n'),
    },
    data: { title: c.title, prompt, back, figures: c.figures },
  }],
});

function explain(c: Lesson): Item<Card> | string {
  const prompt = (prompts.explain as Record<string, string | undefined>)[c.type];
  if (!prompt) return `explain: no wording for the type ${c.type} yet`;
  const words = c.body.flatMap((b) => (b.kind === 'text' ? b.text.split(/\s+/) : [])).length;
  if (words > prompts.longestAnswer) return `explain: its explanation has ${words} words, too many to compare an answer with`;
  return card(c, 'explain', prompt, c.body);
}

/** A mistake is written as what people do ("Thinking Vmax falls."), then why it is wrong. */
function mistake(c: Lesson): Item<Card> | string {
  const [, what, why] = /^([A-Z][a-z]+ing\b.+?\.)\s+(?=[A-Z0-9[])(.+)$/s.exec(c.mistake) ?? [];
  if (!what || !why) return 'mistake: it does not say what people do and then why it is wrong';
  return card(c, 'mistake', `A common mistake is ${what[0]!.toLowerCase()}${what.slice(1)} Why is that wrong?`, [{ kind: 'text', text: why }]);
}

export default defineActivity<Card, never>({
  name: 'Flashcard',
  about: 'Answer from memory, then compare.',
  thinking: 'recall',
  seconds: 45,
  use: 'recall',
  fromConcept: (c) => {
    const made = [explain(c), mistake(c)];
    return { items: made.filter((m) => typeof m !== 'string'), refused: made.filter((m) => typeof m === 'string') };
  },
  Ask: ({ data }) => (
    <Section title={data.title}>
      <div className="ui-reading"><p><Text>{data.prompt}</Text></p></div>
    </Section>
  ),
  After: ({ data }) => (
    <Section title="Answer">
      <div className="ui-reading"><Blocks body={data.back} figures={data.figures} /></div>
    </Section>
  ),
});
