import { useId, useState } from 'react';
import { newId } from '../../core/data';
import { dateProblem, rangeProblems, today } from '../../core/dates';
import { useDraft } from '../../core/drafts';
import { CheckField, DateField, Form, hasProblem, Segments, SelectField, TextArea, TextField } from '../../ui';
import { readHours, STATUSES, typeOf, TYPES, type Answer, type Experience, type Hours, type Log, type Period, type Status } from './log';
import { tables, type Actions } from './store';

export const PRIVACY = 'Leave out names, dates of birth and anything else that could identify a patient.';
export const NOT_HOURS = 'Enter hours as a number, such as 40 or 7.5.';
const MOST = 99_999;

const text = (value: string) => value.trim() || null;

/** Where the unsaved entries of an experience's own forms are kept. Without an entry's id, it is for a new one. */
export const draftOf = (experienceId: string, form: 'hours' | 'dates' | 'answers', id = 'new') => `experiences/${experienceId}/${form}/${id}`;

type Closes = { onDone: (id: string) => void; onCancel: () => void };
type FormProps = Closes & { save: Actions['save'] };

/** Adds an experience, or changes the details of one. Only the type and the name are needed. */
export function ExperienceForm({ log, experience, saveAll, onDone, onCancel }: Closes & { saveAll: Actions['saveAll']; log: Log; experience?: Experience }) {
  const draft = useDraft(experience ? `experiences/${experience.id}/edit` : 'experiences/new', experience ? `Edit ${experience.title}` : 'New experience', {
    type: experience?.type ?? '',
    title: experience?.title ?? '',
    organization: experience?.organization ?? '',
    location: experience?.location ?? '',
    contact: experience?.contact_name ?? '',
    reach: experience?.contact_details ?? '',
    issuer: experience?.issuer ?? '',
    received: experience?.received_on ?? '',
    expires: experience?.expires_on ?? '',
    notes: experience?.notes ?? '',
    start: '', end: '', hours: '',
    status: experience?.status ?? null as Status | null,
    estimated: true,
  }, !!experience);
  const f = draft.values;
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});
  const places = useId();

  type Text = Exclude<keyof typeof f, 'status' | 'estimated'>;
  const set = (key: Text) => (value: string) => draft.set({ [key]: value });
  const field = (key: Text) => ({ value: f[key], error: problems[key], onChange: (e: { target: { value: string } }) => set(key)(e.target.value) });
  const date = (key: Text) => ({ value: f[key], error: problems[key], onChange: set(key) });

  const type = f.type ? typeOf(f.type) : undefined;
  const status = type?.once ? 'finished' : f.status ?? (type?.received ? 'finished' : 'current');
  const asksDates = !experience && !type?.once;
  const asksEnd = asksDates && status === 'finished';
  const asksHours = asksDates && status !== 'planned';

  const submit = async () => {
    const now = today();
    const end = asksEnd ? f.end : '';
    const hours = asksHours && f.hours.trim() ? readHours(f.hours) : null;
    const range = asksDates ? rangeProblems(f.start, end, status === 'planned' ? undefined : now) : {};
    const validity = rangeProblems(type?.received ? f.received : '', type?.expires ? f.expires : '');
    const found = {
      type: f.type ? undefined : 'Pick the closest type. You can change it later.',
      title: f.title.trim() ? undefined : 'Give it a name.',
      start: range.start, end: range.end,
      received: validity.start, expires: validity.end,
      hours: hours === null || (hours > 0 && hours <= MOST) ? undefined : NOT_HOURS,
    };
    setProblems(found);
    if (hasProblem(found)) return;

    const id = experience?.id ?? await newId();
    const changes = [tables.experiences.change({
      id,
      type: f.type, title: f.title.trim(), organization: text(f.organization), status,
      location: text(f.location), contact_name: text(f.contact), contact_details: text(f.reach), notes: text(f.notes),
      // Fields the type does not show keep what they had.
      ...(type?.received && { received_on: f.received || null }),
      ...(type?.expires && { issuer: text(f.issuer), expires_on: f.expires || null }),
    })];
    if (asksDates && (f.start || end)) changes.push(tables.periods.change({ experience_id: id, start_on: f.start || null, end_on: end || null }));
    if (hours !== null) {
      // Hours so far on something current run until this month.
      const until = status === 'current' ? now.slice(0, 7) : end;
      changes.push(tables.hours.change({ experience_id: id, kind: 'done', hours, estimated: Number(f.estimated), start_on: f.start || null, end_on: until || null }));
    }
    await saveAll(changes);
    draft.clear();
    onDone(id);
  };

  return (
    <Form submit={submit} action={experience ? 'Save changes' : 'Save experience'} restored={draft.restored} onCancel={() => { draft.clear(); onCancel(); }}>
      <SelectField label="Type" autoFocus={!experience} options={[...(experience ? [] : [{ value: '', label: 'Pick a type' }]), ...TYPES.map((t) => ({ value: t.id, label: t.name }))]} {...field('type')} />
      <TextField label={type?.received ? 'Name' : 'Your role'} {...field('title')} />
      <TextField label="Organization (optional)" list={places} {...field('organization')} />
      <datalist id={places}>
        {[...new Set(log.experiences.map((e) => e.organization))].map((o) => o && <option key={o} value={o} />)}
      </datalist>
      {type?.expires && <TextField label="Granted by, if someone else (optional)" {...field('issuer')} />}
      {type?.received && <DateField label={`${type.received} (optional)`} {...date('received')} />}
      {type?.expires && <DateField label="Expires (optional)" {...date('expires')} />}
      {!type?.once && <SelectField label="Status" options={STATUSES} value={status} onChange={(e) => draft.set({ status: e.target.value as Status })} />}
      {asksDates && <DateField label="Started (optional)" {...date('start')} />}
      {asksEnd && <DateField label="Ended (optional)" {...date('end')} />}
      {asksHours && <TextField label="Hours so far (optional)" inputMode="decimal" {...field('hours')} />}
      {asksHours && f.hours.trim() && <CheckField label="These hours are an estimate" checked={f.estimated} onChange={(v) => draft.set({ estimated: v })} />}
      <TextField label="Location (optional)" {...field('location')} />
      <TextField label="Contact person (optional)" {...field('contact')} />
      <TextField label="Contact email or phone (optional)" {...field('reach')} />
      <TextArea label="Notes (optional)" hint={PRIVACY} {...field('notes')} />
    </Form>
  );
}

type HoursMode = 'day' | 'total' | 'planned';
const modeOf = (h: Hours): HoursMode => {
  if (h.kind === 'planned') return 'planned';
  return h.start_on?.length === 10 && !h.end_on && h.hours <= 24 ? 'day' : 'total';
};

/** Logs one day, a total for the past, or hours still to come. */
export function HoursForm({ experience, entry, save, onDone, onCancel }: FormProps & { experience: Experience; entry?: Hours }) {
  const now = today();
  const draft = useDraft(draftOf(experience.id, 'hours', entry?.id), `Hours for ${experience.title}`, {
    mode: entry ? modeOf(entry) : experience.status === 'planned' ? 'planned' : 'day' as HoursMode,
    hours: entry ? String(entry.hours) : '',
    day: entry?.start_on?.length === 10 ? entry.start_on : now,
    start: entry?.start_on ?? '',
    end: entry?.end_on ?? '',
    // Until the user says otherwise, a day is exact and a total is an estimate.
    estimate: entry ? !!entry.estimated : null as boolean | null,
    note: entry?.note ?? '',
  }, !!entry);
  const { mode, hours, day, start, end, note } = draft.values;
  const estimated = draft.values.estimate ?? mode !== 'day';
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});

  const submit = async () => {
    const n = readHours(hours);
    const most = mode === 'day' ? 24 : MOST;
    const range = mode === 'day' ? {} : rangeProblems(start, end, mode === 'total' ? now : undefined);
    const found = {
      hours: n > 0 && n <= most ? undefined : mode === 'day' && n > 24 ? 'A day has 24 hours. For more, pick "Past total".' : NOT_HOURS,
      day: mode !== 'day' ? undefined : !day ? 'Pick a day. If you do not know it, pick "Past total".' : dateProblem(day, now),
      start: range.start, end: range.end,
    };
    setProblems(found);
    if (hasProblem(found)) return;
    const id = await save('hours', {
      id: entry?.id, experience_id: experience.id, kind: mode === 'planned' ? 'planned' : 'done', hours: n, estimated: Number(estimated),
      start_on: (mode === 'day' ? day : start) || null, end_on: (mode === 'day' ? '' : end) || null, note: text(note),
    });
    draft.clear();
    onDone(id);
  };

  return (
    <Form submit={submit} action="Save hours" restored={draft.restored} onCancel={() => { draft.clear(); onCancel(); }}>
      <div className="ui-field is-wide">
        <Segments
          label="What to log" value={mode} onChange={(v) => draft.set({ mode: v })}
          options={[{ value: 'day', label: 'One day' }, { value: 'total', label: 'Past total' }, { value: 'planned', label: 'Planned' }]}
        />
        {mode === 'total' && <p className="ui-muted ui-small">Only hours you have not logged day by day. Dates can be rough or empty.</p>}
        {mode === 'planned' && <p className="ui-muted ui-small">Hours still to come. They are never added to your completed hours.</p>}
      </div>
      <TextField label="Hours" autoFocus inputMode="decimal" value={hours} error={problems.hours} onChange={(e) => draft.set({ hours: e.target.value })} />
      {mode === 'day' ? (
        <TextField label="Date" type="date" max={now} value={day} error={problems.day} onChange={(e) => draft.set({ day: e.target.value })} />
      ) : (
        <>
          <DateField label={mode === 'total' ? 'When (optional)' : 'From (optional)'} value={start} error={problems.start} onChange={(v) => draft.set({ start: v })} />
          <DateField label={mode === 'total' ? 'Until, if longer (optional)' : 'Done by (optional)'} value={end} error={problems.end} onChange={(v) => draft.set({ end: v })} />
        </>
      )}
      {mode !== 'planned' && <CheckField label="These hours are an estimate" checked={estimated} onChange={(v) => draft.set({ estimate: v })} />}
      <TextArea label="Note (optional)" hint={PRIVACY} rows={2} value={note} onChange={(e) => draft.set({ note: e.target.value })} />
    </Form>
  );
}

/** One stretch of time. An experience that stopped and started again has several. */
export function PeriodForm({ experience, period, save, onDone, onCancel }: FormProps & { experience: Experience; period?: Period }) {
  const draft = useDraft(draftOf(experience.id, 'dates', period?.id), `Dates of ${experience.title}`, { start: period?.start_on ?? '', end: period?.end_on ?? '' }, !!period);
  const { start, end } = draft.values;
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});
  const submit = async () => {
    const found = rangeProblems(start, end);
    if (!start && !end) found.start = 'Fill in at least a year.';
    setProblems(found);
    if (hasProblem(found)) return;
    const id = await save('periods', { id: period?.id, experience_id: experience.id, start_on: start || null, end_on: end || null });
    draft.clear();
    onDone(id);
  };
  return (
    <Form submit={submit} action="Save dates" restored={draft.restored} onCancel={() => { draft.clear(); onCancel(); }}>
      <DateField label="Started" value={start} error={problems.start} onChange={(v) => draft.set({ start: v })} />
      <DateField label="Ended (empty if not)" value={end} error={problems.end} onChange={(v) => draft.set({ end: v })} />
    </Form>
  );
}

/** Changes an answer from a brainstorm. The question stays as it was asked. */
export function AnswerForm({ answer: a, change, onDone, onCancel }: Closes & { answer: Answer; change: Actions['change'] }) {
  const draft = useDraft(draftOf(a.experience_id, 'answers', a.id), `Answer to "${a.question}"`, { answer: a.answer }, true);
  const { answer } = draft.values;
  const [problem, setProblem] = useState<string>();
  const submit = async () => {
    const found = answer.trim() ? undefined : 'Write something, or cancel and delete the answer.';
    setProblem(found);
    if (found) return;
    if (answer !== a.answer) await change('answers', a.id, { answer }, { answer: a.answer }, `the answer to "${a.question}"`);
    draft.clear();
    onDone(a.id);
  };
  return (
    <Form submit={submit} action="Save answer" restored={draft.restored} onCancel={() => { draft.clear(); onCancel(); }}>
      <TextArea label={a.question} autoFocus rows={4} value={answer} error={problem} onChange={(e) => draft.set({ answer: e.target.value })} />
    </Form>
  );
}
