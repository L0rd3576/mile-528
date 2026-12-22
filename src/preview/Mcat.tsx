import { useState, type SubmitEvent } from 'react';
import { Arranged } from '../themes/style';
import { Button, Segments, SelectField, TextField } from '../ui';
import { Question } from './Question';
import { calibration, confidenceOptions, day, daysBetween, exam, longDay, misses, sections, tasks, tests, TODAY, type Confidence, type Miss } from './sample';
import { Today, type TodayData } from './Today';

const SOURCES = ['UWorld', 'AAMC', 'Khan Academy', 'Other'].map((s) => ({ value: s, label: s }));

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

/** Holds the screen's data and actions. The arrangement comes from the style, or from Today. */
export function Mcat({ start = 'today' }: { start?: 'today' | 'log' | 'question' | 'answered' }) {
  const [asking, setAsking] = useState(start === 'question' || start === 'answered');
  const [done, setDone] = useState<string[]>(start === 'log' ? ['read'] : []);
  const [logged, setLogged] = useState(misses);
  const [logging, setLogging] = useState(start === 'log');
  const [filter, setFilter] = useState<Confidence | 'all'>('all');

  if (asking) {
    return <Question answered={start === 'answered'} onLeave={(finished) => { setAsking(false); if (finished) setDone((d) => [...d, 'redo']); }} />;
  }

  const rank = (m: Miss) => confidenceOptions.findIndex((c) => c.value === m.confidence);
  const data: TodayData = {
    examOn: longDay(exam.date),
    daysLeft: daysBetween(TODAY, exam.date),
    latest: tests.at(-1)?.value ?? 0,
    target: exam.target,
    tests,
    sections,
    calibration: calibration.map((c) => {
      const share = Math.round((c.right / c.total) * 100);
      return { label: c.label, value: share, text: `${share}%`, note: `${c.right} of ${c.total} questions` };
    }),
    tasks: tasks.map((t) => ({ ...t, done: done.includes(t.id) })),
    minutesLeft: tasks.filter((t) => !done.includes(t.id)).reduce((sum, t) => sum + t.minutes, 0),
    misses: logged
      .filter((m) => filter === 'all' || m.confidence === filter)
      .sort((a, b) => rank(b) - rank(a) || b.date.localeCompare(a.date))
      .map((m) => ({ ...m, date: day(m.date), felt: confidenceOptions[rank(m)]?.label.toLowerCase() ?? '' })),
    filters: [{ value: 'all', label: 'All' }, ...confidenceOptions],
    filter,
    form: logging && <MissForm onClose={() => setLogging(false)} onSave={(m) => { setLogged((l) => [m, ...l]); setLogging(false); }} />,
    setFilter,
    openForm: () => setLogging(true),
    startQuestion: () => setAsking(true),
    toggleTask: (id) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id])),
  };
  return <Arranged screen="mcat-today" standard={Today} data={data} />;
}
