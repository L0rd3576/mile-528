import { useState, type SubmitEvent } from 'react';
import { Bars, Button, LineChart, Message, Page, Section, Segments, SelectField, Split, Stats, Table, TextField } from '../ui';
import { Question } from './Question';
import { calibration, confidenceOptions, day, daysBetween, exam, longDay, misses, sections, tasks, tests, TODAY, type Confidence, type Miss } from './sample';

const SOURCES = ['UWorld', 'AAMC', 'Khan Academy', 'Other'].map((s) => ({ value: s, label: s }));
const latest = tests.at(-1)?.value ?? 0;

function MissForm({ onSave, onClose }: { onSave: (m: Miss) => void; onClose: () => void }) {
  const [topic, setTopic] = useState('');
  const [source, setSource] = useState('UWorld');
  const [lesson, setLesson] = useState('');
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [tried, setTried] = useState(false);
  const submit = (e: SubmitEvent) => {
    e.preventDefault();
    setTried(true);
    if (topic.trim() && confidence) onSave({ id: crypto.randomUUID(), date: TODAY, topic: topic.trim(), source, confidence, lesson: lesson.trim() });
  };
  return (
    <form className="ui-form" onSubmit={submit}>
      <TextField label="Topic" autoFocus value={topic} error={tried && !topic.trim() ? 'Enter the topic you missed.' : undefined} onChange={(e) => setTopic(e.target.value)} />
      <SelectField label="Source" options={SOURCES} value={source} onChange={(e) => setSource(e.target.value)} />
      <TextField label="What went wrong" value={lesson} onChange={(e) => setLesson(e.target.value)} />
      <div className="ui-form-actions">
        <Segments label="How sure were you?" options={confidenceOptions} value={confidence} onChange={setConfidence} />
        {tried && !confidence && <span className="ui-field-error">Pick how sure you were.</span>}
      </div>
      <div className="ui-form-actions">
        <Button kind="primary" type="submit">Save</Button>
        <Button kind="text" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

export function Mcat({ start = 'today' }: { start?: 'today' | 'log' | 'question' | 'answered' }) {
  const [asking, setAsking] = useState(start === 'question' || start === 'answered');
  const [done, setDone] = useState<string[]>(start === 'log' ? ['read'] : []);
  const [logged, setLogged] = useState(misses);
  const [logging, setLogging] = useState(start === 'log');
  const [filter, setFilter] = useState<Confidence | 'all'>('all');

  if (asking) {
    return <Question answered={start === 'answered'} onLeave={(finished) => { setAsking(false); if (finished) setDone((d) => [...d, 'redo']); }} />;
  }

  const left = tasks.filter((t) => !done.includes(t.id)).reduce((sum, t) => sum + t.minutes, 0);
  const rank = (m: Miss) => confidenceOptions.findIndex((c) => c.value === m.confidence);
  const shown = logged
    .filter((m) => filter === 'all' || m.confidence === filter)
    .sort((a, b) => rank(b) - rank(a) || b.date.localeCompare(a.date));
  const toggle = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));

  return (
    <Page
      title="MCAT"
      summary={`Exam on ${longDay(exam.date)}`}
      action={<Button onClick={() => setLogging(true)}>Log a missed question</Button>}
    >
      {logging && <MissForm onClose={() => setLogging(false)} onSave={(m) => { setLogged((l) => [m, ...l]); setLogging(false); }} />}
      <Stats
        items={[
          { label: 'days left', value: daysBetween(TODAY, exam.date) },
          { label: 'latest practice test', value: latest },
          { label: 'points to target', value: exam.target - latest },
        ]}
      />
      <Split
        aside={
          <>
            <Section title="Practice tests">
              <LineChart label="Practice test scores by date" points={tests} target={exam.target} min={494} max={516} />
              <Table
                label="Latest score by section" rows={sections} rowKey={(s) => s.name} stack={false}
                columns={[
                  { head: 'Section', cell: (s) => s.name },
                  { head: 'Score', kind: 'number', cell: (s) => <span className="ui-title">{s.score}</span> },
                  { head: 'Change', kind: 'number', cell: (s) => (s.change ? `+${s.change}` : 'Same') },
                ]}
              />
            </Section>
            <Section title="How well you judge yourself" note="How often you were right at each level of confidence.">
              <Bars
                track max={100}
                items={calibration.map((c) => {
                  const share = Math.round((c.right / c.total) * 100);
                  return { label: c.label, value: share, text: `${share}%`, note: `${c.right} of ${c.total} questions` };
                })}
              />
            </Section>
          </>
        }
      >
        <Section title="Today" action={<span className="ui-muted">{left ? `${left} minutes left` : 'All done'}</span>}>
          <ul className="pv-tasks">
            {tasks.map((t) => (
              <li key={t.id} className={done.includes(t.id) ? 'is-done' : undefined}>
                <label>
                  <input type="checkbox" className="ui-check" checked={done.includes(t.id)} onChange={() => toggle(t.id)} />
                  <span>
                    <span className="ui-title">{t.title}</span>
                    <span className="pv-why">{t.why}</span>
                  </span>
                </label>
                {t.opens && !done.includes(t.id) && <Button kind="primary" onClick={() => setAsking(true)}>Start</Button>}
                <span className="pv-minutes">{t.minutes} min</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section
          title="Missed questions"
          note="Confident misses come first, because you would not think to review them."
          action={<Segments label="Show misses by confidence" hideLabel options={[{ value: 'all', label: 'All' }, ...confidenceOptions]} value={filter} onChange={setFilter} />}
        >
          {shown.length ? (
            <Table
              label="Missed questions" rows={shown} rowKey={(m) => m.id}
              columns={[
                { head: 'Topic and mistake', cell: (m) => <><div className="ui-title">{m.topic}</div><div className="ui-muted">{m.lesson}</div></> },
                { head: 'You felt', kind: 'nowrap', stackLabel: 'You felt', cell: (m) => confidenceOptions.find((c) => c.value === m.confidence)?.label.toLowerCase() },
                { head: 'From', kind: 'nowrap', stackLabel: 'From', cell: (m) => <>{m.source}<span className="ui-muted">, {day(m.date)}</span></> },
              ]}
            />
          ) : (
            <Message title="No misses at this level">Choose All to see the rest.</Message>
          )}
        </Section>
      </Split>
    </Page>
  );
}
