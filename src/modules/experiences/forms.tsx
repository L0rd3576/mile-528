import { useId, useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { firstDay, today } from '../../core/dates';
import { Button, CheckField, DateField, Message, Segments, SelectField, TextArea, TextField } from '../../ui';
import { rangeProblems, readHours, STATUSES, typeOf, TYPES, type Experience, type Hours, type Log, type Period, type Status } from './log';
import type { Actions } from './store';

const PRIVACY = 'Leave out names, dates of birth and anything else that could identify a patient.';
export const NOT_HOURS = 'Enter hours as a number, such as 40 or 7.5.';
const MOST = 99_999;

const text = (value: string) => value.trim() || null;
export const hasProblem = (problems: Record<string, string | undefined>) => Object.values(problems).some(Boolean);

type FormProps = { save: Actions['save']; onDone: (id: string) => void; onCancel: () => void };

/** Saves once at a time, and keeps what was typed when saving fails. */
export function Form({ submit, action, onCancel, children }: { submit: () => Promise<void> | void; action: string; onCancel: () => void; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (e: SubmitEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await submit();
    } catch (reason) {
      setError(String(reason));
    }
    setBusy(false);
  };
  return (
    <form className="ui-form" noValidate onSubmit={run}>
      {children}
      <div className="ui-form-actions">
        <Button kind="primary" type="submit" disabled={busy}>{action}</Button>
        <Button kind="text" onClick={onCancel}>Cancel</Button>
      </div>
      {error && <div className="ui-form-actions"><Message tone="bad" title="This was not saved">{error} What you typed is still here. Try again.</Message></div>}
    </form>
  );
}

/** Adds an experience, or changes the details of one. Only the type and the name are needed. */
export function ExperienceForm({ log, experience, save, onDone, onCancel }: FormProps & { log: Log; experience?: Experience }) {
  const [f, setF] = useState({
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
  });
  const [pickedStatus, setStatus] = useState<Status | null>(experience?.status ?? null);
  const [estimated, setEstimated] = useState(true);
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});
  // What a failed attempt already saved, so trying again does not add it twice.
  const saved = useRef<{ experience?: string; period?: string; hours?: string }>({ experience: experience?.id });
  const places = useId();

  const set = (key: keyof typeof f) => (value: string) => setF((all) => ({ ...all, [key]: value }));
  const field = (key: keyof typeof f) => ({ value: f[key], error: problems[key], onChange: (e: { target: { value: string } }) => set(key)(e.target.value) });
  const date = (key: keyof typeof f) => ({ value: f[key], error: problems[key], onChange: set(key) });

  const type = f.type ? typeOf(f.type) : undefined;
  const status = type?.once ? 'finished' : pickedStatus ?? (type?.received ? 'finished' : 'current');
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

    const id = saved.current.experience = await save('experiences', {
      id: saved.current.experience,
      type: f.type, title: f.title.trim(), organization: text(f.organization), status,
      location: text(f.location), contact_name: text(f.contact), contact_details: text(f.reach), notes: text(f.notes),
      // Fields the type does not show keep what they had.
      ...(type?.received && { received_on: f.received || null }),
      ...(type?.expires && { issuer: text(f.issuer), expires_on: f.expires || null }),
    });
    if (asksDates && (f.start || end)) {
      saved.current.period = await save('periods', { id: saved.current.period, experience_id: id, start_on: f.start || null, end_on: end || null });
    }
    if (hours !== null) {
      // Hours so far on something current run until this month.
      const until = status === 'current' ? now.slice(0, 7) : end;
      saved.current.hours = await save('hours', {
        id: saved.current.hours, experience_id: id, kind: 'done', hours, estimated: Number(estimated), start_on: f.start || null, end_on: until || null,
      });
    }
    onDone(id);
  };

  return (
    <Form submit={submit} action={experience ? 'Save changes' : 'Save experience'} onCancel={onCancel}>
      <SelectField label="Type" autoFocus={!experience} options={[...(experience ? [] : [{ value: '', label: 'Pick a type' }]), ...TYPES.map((t) => ({ value: t.id, label: t.name }))]} {...field('type')} />
      <TextField label={type?.received ? 'Name' : 'Your role'} {...field('title')} />
      <TextField label="Organization (optional)" list={places} {...field('organization')} />
      <datalist id={places}>
        {[...new Set(log.experiences.map((e) => e.organization))].map((o) => o && <option key={o} value={o} />)}
      </datalist>
      {type?.expires && <TextField label="Granted by, if someone else (optional)" {...field('issuer')} />}
      {type?.received && <DateField label={`${type.received} (optional)`} {...date('received')} />}
      {type?.expires && <DateField label="Expires (optional)" {...date('expires')} />}
      {!type?.once && <SelectField label="Status" options={STATUSES} value={status} onChange={(e) => setStatus(e.target.value as Status)} />}
      {asksDates && <DateField label="Started (optional)" {...date('start')} />}
      {asksEnd && <DateField label="Ended (optional)" {...date('end')} />}
      {asksHours && <TextField label="Hours so far (optional)" inputMode="decimal" {...field('hours')} />}
      {asksHours && f.hours.trim() && <CheckField label="These hours are an estimate" checked={estimated} onChange={setEstimated} />}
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
  const [mode, setMode] = useState<HoursMode>(entry ? modeOf(entry) : experience.status === 'planned' ? 'planned' : 'day');
  const [hours, setHours] = useState(entry ? String(entry.hours) : '');
  const [day, setDay] = useState(entry?.start_on?.length === 10 ? entry.start_on : now);
  const [start, setStart] = useState(entry?.start_on ?? '');
  const [end, setEnd] = useState(entry?.end_on ?? '');
  // Until the user says otherwise, a day is exact and a total is an estimate.
  const [pickedEstimate, setEstimated] = useState<boolean | null>(entry ? !!entry.estimated : null);
  const estimated = pickedEstimate ?? mode !== 'day';
  const [note, setNote] = useState(entry?.note ?? '');
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});

  const submit = async () => {
    const n = readHours(hours);
    const most = mode === 'day' ? 24 : MOST;
    const range = mode === 'day' ? {} : rangeProblems(start, end, mode === 'total' ? now : undefined);
    const found = {
      hours: n > 0 && n <= most ? undefined : mode === 'day' && n > 24 ? 'A day has 24 hours. For more, pick "Past total".' : NOT_HOURS,
      day: mode !== 'day' ? undefined : !day ? 'Pick a day. If you do not know it, pick "Past total".' : firstDay(day) > now ? 'This is in the future.' : undefined,
      start: range.start, end: range.end,
    };
    setProblems(found);
    if (hasProblem(found)) return;
    onDone(await save('hours', {
      id: entry?.id, experience_id: experience.id, kind: mode === 'planned' ? 'planned' : 'done', hours: n, estimated: Number(estimated),
      start_on: (mode === 'day' ? day : start) || null, end_on: (mode === 'day' ? '' : end) || null, note: text(note),
    }));
  };

  return (
    <Form submit={submit} action="Save hours" onCancel={onCancel}>
      <div className="ui-field is-wide">
        <Segments
          label="What to log" value={mode} onChange={setMode}
          options={[{ value: 'day', label: 'One day' }, { value: 'total', label: 'Past total' }, { value: 'planned', label: 'Planned' }]}
        />
        {mode === 'total' && <p className="ui-muted ui-small">Only hours you have not logged day by day. Dates can be rough or empty.</p>}
        {mode === 'planned' && <p className="ui-muted ui-small">Hours still to come. They are never added to your completed hours.</p>}
      </div>
      <TextField label="Hours" autoFocus inputMode="decimal" value={hours} error={problems.hours} onChange={(e) => setHours(e.target.value)} />
      {mode === 'day' ? (
        <TextField label="Date" type="date" max={now} value={day} error={problems.day} onChange={(e) => setDay(e.target.value)} />
      ) : (
        <>
          <DateField label={mode === 'total' ? 'When (optional)' : 'From (optional)'} value={start} error={problems.start} onChange={setStart} />
          <DateField label={mode === 'total' ? 'Until, if longer (optional)' : 'Done by (optional)'} value={end} error={problems.end} onChange={setEnd} />
        </>
      )}
      {mode !== 'planned' && <CheckField label="These hours are an estimate" checked={estimated} onChange={setEstimated} />}
      <TextArea label="Note (optional)" hint={PRIVACY} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
    </Form>
  );
}

/** One stretch of time. An experience that stopped and started again has several. */
export function PeriodForm({ experience, period, save, onDone, onCancel }: FormProps & { experience: Experience; period?: Period }) {
  const [start, setStart] = useState(period?.start_on ?? '');
  const [end, setEnd] = useState(period?.end_on ?? '');
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});
  const submit = async () => {
    const found = rangeProblems(start, end);
    if (!start && !end) found.start = 'Fill in at least a year.';
    setProblems(found);
    if (hasProblem(found)) return;
    onDone(await save('periods', { id: period?.id, experience_id: experience.id, start_on: start || null, end_on: end || null }));
  };
  return (
    <Form submit={submit} action="Save dates" onCancel={onCancel}>
      <DateField label="Started" value={start} error={problems.start} onChange={setStart} />
      <DateField label="Ended (empty if not)" value={end} error={problems.end} onChange={setEnd} />
    </Form>
  );
}
