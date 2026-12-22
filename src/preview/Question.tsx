import { useState } from 'react';
import { useQuiet } from '../themes/style';
import { Button, Choices, Message, Page, Segments, Table } from '../ui';
import { confidenceOptions, question as q, type Confidence } from './sample';

export function Question({ answered = false, onLeave }: { answered?: boolean; onLeave: (finished: boolean) => void }) {
  const [answer, setAnswer] = useState<string | null>(answered ? 'd' : null);
  const [confidence, setConfidence] = useState<Confidence | null>(answered ? 'confident' : null);
  const [checked, setChecked] = useState(answered);
  const right = answer === q.correct;
  useQuiet();

  const options = q.answers.map((a) => {
    if (!checked) return a;
    if (a.value === q.correct) return { ...a, tone: 'good' as const, note: right ? 'Correct, your answer' : 'Correct answer' };
    if (a.value === answer) return { ...a, tone: 'bad' as const, note: 'Your answer' };
    return a;
  });

  return (
    <Page title={q.topic} summary="Biology and biochemistry" action={<Button onClick={() => onLeave(checked)}>Back to today</Button>}>
      <div className="pv-question">
        <section aria-label="Passage">
          <div className="ui-reading pv-passage">{q.passage.map((p) => <p key={p}>{p}</p>)}</div>
          <Table
            label="Kinetic constants" stack={false} rows={q.table} rowKey={(r) => r.condition}
            columns={[
              { head: 'Condition', cell: (r) => r.condition },
              { head: 'Km (mM)', kind: 'number', cell: (r) => r.km },
              { head: 'Vmax (µmol/min)', kind: 'number', cell: (r) => r.vmax },
            ]}
          />
        </section>
        <section className="pv-answer" aria-label="Question">
          <h2 className="pv-stem">{q.stem}</h2>
          <Choices label="Answers" hideLabel options={options} value={answer} onChange={setAnswer} disabled={checked} />
          <Segments label="How sure are you?" options={confidenceOptions} value={confidence} onChange={setConfidence} disabled={checked} />
          {checked ? (
            <Message tone={right ? 'good' : 'bad'} title={right ? 'Correct' : confidence === 'confident' ? 'Confident, but not correct' : 'Not correct'}>
              {q.why}
            </Message>
          ) : (
            <div className="pv-check">
              <Button kind="primary" disabled={!answer || !confidence} onClick={() => setChecked(true)}>Check answer</Button>
              {(!answer || !confidence) && <span className="ui-muted ui-small">Pick an answer and how sure you are.</span>}
            </div>
          )}
        </section>
      </div>
    </Page>
  );
}
