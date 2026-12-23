// "Which one is it?": one fact, and the related concepts it could belong to.
import { Message, Section } from '../../../../ui';
import { Text } from '../../Blocks';
import { fit } from '../../features';
import type { Lesson } from '../../library';
import type { Group } from '../../pack';
import { Comparison } from '../../Reader';
import { defineActivity, type Item } from '../../study/activity';
import { marked, Pick } from '../../study/keys';
import clues from './clues.json';

type Data = { group: Group; given: string; clue: string; options: Lesson[]; right: Lesson };

/** Features are short labels for tables. A clue is a sentence, so a value without one is refused. */
const sentences = clues.sentences as Record<string, Record<string, string> | undefined>;
/** What a group's sentences take for granted, besides its own note. A sentence that repeats either would give its answer away. */
const granted = clues.given as Record<string, string | undefined>;

/** With two choices, half of all guesses are right. */
const FEWEST = 3;
const MOST = 5;

export default defineActivity<Data, string>({
  name: 'Which one is it?',
  about: 'Tell similar concepts apart by one fact.',
  thinking: 'recognise',
  seconds: 30,
  use: 'recall',
  fromConcept: (c, topic) => {
    const no = (why: string) => ({ items: [], refused: [why] });
    const group = topic.groups.find((g) => g.id === c.group);
    if (!group || !c.features) return no('it has no named features to tell it from others');
    const members = topic.lessons.filter((l) => group.members.includes(l.id));
    if (members.length < FEWEST) return no(`its group has only ${members.length} concepts to choose from, and ${FEWEST} are needed`);
    // What it is often confused with makes the best wrong answers.
    const rivals = members.filter((l) => l !== c).sort((a, b) => Number(c.confusedWith.includes(b.id)) - Number(c.confusedWith.includes(a.id)));
    const kept = new Set([c, ...rivals.slice(0, MOST - 1)]);
    const options = members.filter((l) => kept.has(l));
    const refused: string[] = [];
    const given = [group.note, granted[group.id]].filter(Boolean).join(' ');
    const items = group.features.flatMap((feature): Item<Data>[] => {
      const value = c.features![feature.id]!;
      const also = members.filter((l) => l !== c && fit(l.features?.[feature.id] ?? '', value));
      if (also.length) {
        refused.push(`"${feature.label}: ${value}" can also be true of ${also.map((l) => l.title).join(', ')}`);
        return [];
      }
      const clue = sentences[feature.id]?.[value];
      if (!clue) {
        refused.push(`"${feature.label}: ${value}" has no sentence in clues.json`);
        return [];
      }
      return [{
        id: `${c.id}/${feature.id}`,
        stages: [{
          id: 'pick', concepts: [c.id], thinking: 'recognise',
          shown: { title: group.name, body: [...(given ? [{ kind: 'text' as const, text: given }] : []), { kind: 'text', text: `This is true of only one of these: ${clue}` }], choices: options.map((o) => o.title), answer: c.title },
          data: { group, given, clue, options, right: c },
        }],
      }];
    });
    return { items, refused };
  },
  check: (d, given) => given === d.right.id,
  say: (d, given) => d.options.find((o) => o.id === given)?.title ?? '',
  Ask: ({ data: d, given, give, correct }) => (
    <Section title={d.group.name}>
      <div className="ui-ask">
        {d.given && <p className="ui-muted ui-text"><Text>{d.given}</Text></p>}
        <p className="ui-muted">This is true of only one of these:</p>
        <div className="ui-reading"><p><Text>{d.clue}</Text></p></div>
        <Pick
          label="Which one is it?" value={given} onChange={give} disabled={correct !== null}
          options={marked(d.options.map((o) => ({ value: o.id, label: <Text>{o.title}</Text> })), d.right.id, given, correct !== null)}
        />
      </div>
    </Section>
  ),
  After: ({ data: d, given, correct }) => {
    const picked = d.options.find((o) => o.id === given);
    const change = d.right.switches.find((s) => s.then === given);
    return (
      <>
        <Message tone={correct ? 'good' : 'bad'} title={correct ? 'Correct' : `Not correct: it is ${d.right.title}`}>
          {correct || !change ? 'The table on the topic page compares all of them.' : <>{picked?.title} would be right if <Text>{change.if}</Text>.</>}
        </Message>
        {!correct && picked && <div className="ui-after"><Section title="How they differ"><Comparison group={{ ...d.group, note: undefined }} lessons={[d.right, picked]} onlyDifferent /></Section></div>}
      </>
    );
  },
});
