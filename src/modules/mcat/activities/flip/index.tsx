// "Flip the question": answer it, then change it so that each other option becomes the right answer.
import type { ReactNode } from 'react';
import { Message, Section, SelectField } from '../../../../ui';
import { Blocks, Text } from '../../Blocks';
import { described } from '../../features';
import type { StudyQuestion } from '../../library';
import { defineActivity, type AfterProps, type AskProps } from '../../study/activity';
import { shuffled } from '../../study/items';
import { marked, Pick } from '../../study/keys';
import { flips, inOrder, lettered, rightOption, type Data } from './make';

/** An option's letter, or the changed details. */
type Given = string | Record<string, string>;

/** Changes get letters from the end of the alphabet, so they cannot be mistaken for the question's options. */
const lastLetters = (n: number) => 'QRSTUVWXYZ'.slice(-n);

/** The question, beside its passage when it has one. */
function Layout({ q, children }: { q: StudyQuestion; children: ReactNode }) {
  const question = (
    <div className="ui-ask">
      <div className="ui-reading"><Blocks body={q.body} figures={q.figures} /></div>
      {children}
    </div>
  );
  if (!q.passage) return <Section title="Question">{question}</Section>;
  return (
    <div className="ui-beside">
      <Section title={q.passage.title}><div className="ui-reading"><Blocks body={q.passage.body} figures={q.figures} /></div></Section>
      <Section title="Question">{question}</Section>
    </div>
  );
}

/** What the question's options are and which one is right as it stands. */
const Options = ({ q }: { q: StudyQuestion }) => (
  <ul>
    {q.options.map((o) => <li key={o.key}><Text>{lettered(o)}</Text>{o.correct && <span className="ui-muted"> Right as it stands.</span>}</li>)}
  </ul>
);

function Ask({ data: d, given, give, correct, seed }: AskProps<Data, Given>) {
  const checked = correct !== null;
  if (d.kind === 'answer') {
    return (
      <Layout q={d.q}>
        <Pick
          label="Your answer" hideLabel value={given as string | null} onChange={give} disabled={checked}
          options={marked(d.q.options.map((o) => ({ value: o.key, label: <Text>{o.text}</Text> })), rightOption(d.q).key, given as string | null, checked)}
        />
      </Layout>
    );
  }
  if (d.kind === 'choose') {
    const changes = shuffled(d.q.options.filter((o) => o.correctIf && !o.correct), `${seed} ${d.target.key}`, (o) => o.key);
    return (
      <Layout q={d.q}>
        <Options q={d.q} />
        <Pick
          label={`Which change would make option ${d.target.key} the right answer?`} letters={lastLetters(changes.length)}
          value={given as string | null} onChange={give} disabled={checked}
          options={marked(changes.map((o) => ({ value: o.key, label: <Text>{`If ${o.correctIf}`}</Text> })), d.target.key, given as string | null, checked)}
        />
      </Layout>
    );
  }
  const values = given as Record<string, string>;
  return (
    <Layout q={d.q}>
      <Options q={d.q} />
      <h3>Change these details so that option {d.target.key} becomes the right answer.</h3>
      {d.details.map((x) => (
        <SelectField
          key={x.id} label={x.label} disabled={checked} value={values[x.id]} onChange={(e) => give({ ...values, [x.id]: e.target.value })}
          options={x.values.map((v) => ({ value: v, label: v === x.now ? `${v} (as it stands)` : v }))}
        />
      ))}
    </Layout>
  );
}

function After({ data: d, given, correct }: AfterProps<Data, Given>) {
  const tone = correct ? 'good' : 'bad';
  if (d.kind === 'answer') {
    const picked = d.q.options.find((o) => o.key === given);
    return (
      <>
        <Message tone={tone} title={correct ? 'Correct' : 'Not correct'}><Text>{(correct ? rightOption(d.q) : picked ?? rightOption(d.q)).reason}</Text></Message>
        <div className="ui-after"><Section title="How to get there"><div className="ui-reading"><p><Text>{d.q.explanation}</Text></p></div></Section></div>
      </>
    );
  }
  if (d.kind === 'choose') {
    return (
      <Message tone={tone} title={correct ? 'Correct' : `Not correct: that change would make option ${given as string} right`}>
        As the question stands, {d.target.key} is wrong: <Text>{d.target.reason}</Text>
      </Message>
    );
  }
  const values = given as Record<string, string>;
  const now = described(d.meanings, values);
  const other = d.works.filter((way) => inOrder(d.details, way) !== inOrder(d.details, values));
  return (
    <Message tone={tone} title={correct ? 'Correct' : now ? `Not correct: with these details, option ${now.key} is right` : 'Not correct: no option fits these details'}>
      {other.length > 0 && <>{correct ? 'This would work too: ' : 'This works: '}<Text>{other.map((way) => `“${inOrder(d.details, way)}”`).join(' or ')}</Text>. </>}
      {d.meanings.find((m) => m.key === d.target.key)?.title}{d.change ? <> would be the case if <Text>{d.change}</Text>.</> : ` is what option ${d.target.key} describes.`}
    </Message>
  );
}

export default defineActivity<Data, Given>({
  name: 'Flip the question',
  about: 'Answer a question, then find what would make the other answers right.',
  thinking: 'apply',
  seconds: 180,
  use: 'practice question',
  fromQuestion: flips,
  Ask,
  After,
  first: (d) => (d.kind === 'edit' ? Object.fromEntries(d.details.map((x) => [x.id, x.now])) : null as never),
  check: (d, given) => {
    if (d.kind === 'answer') return given === rightOption(d.q).key;
    if (d.kind === 'choose') return given === d.target.key;
    return described(d.meanings, given as Record<string, string>)?.key === d.target.key;
  },
  say: (d, given) => {
    if (typeof given !== 'string') return d.kind === 'edit' ? inOrder(d.details, given) : '';
    const option = d.q.options.find((o) => o.key === given)!;
    return d.kind === 'choose' ? `If ${option.correctIf}` : lettered(option);
  },
});
