import { useState } from 'react';
import { firstDay, isDate, rangeProblems, today } from '../../core/dates';
import { useDraft } from '../../core/drafts';
import { DateField, Form, hasProblem, Segments, SelectField, TextArea, TextField } from '../../ui';
import { CALENDARS, cycleStarted, endsLate, entryYear, KINDS, termAt, termsOf, type Kind, type Milestone, type Plan, type PlanFields } from './plan';
import type { Actions } from './store';

const YEARS_AHEAD = 8;
const GAP_YEARS = ['No gap year', '1 gap year', '2 gap years', '3 gap years', '4 gap years', '5 gap years'];

/** Where the user is now and when they want to start. Everything on the timeline follows from it. */
export function SetupForm({ plan, save, onDone, onCancel }: { plan: Plan | null; save: Actions['savePlan']; onDone: () => void; onCancel?: () => void }) {
  const now = today();
  const year = +now.slice(0, 4);
  const draft = useDraft('timeline/setup', 'Timeline setup', {
    graduated: !!plan?.graduated,
    calendar: plan?.calendar ?? 'semester',
    pickedCurrent: plan?.current_term ?? '',
    pickedLast: plan?.graduation_term ?? '',
    gap: plan?.gap_years ?? 0,
    graduatedOn: plan?.graduated_on ?? '',
    // The first year whose applications have not started yet.
    entry: plan?.entry_year ?? (cycleStarted(year + 1, now) ? year + 2 : year + 1),
  }, !!plan);
  const { graduated, calendar, pickedCurrent, pickedLast, gap, graduatedOn, entry } = draft.values;
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});

  // A term that does not exist in the chosen calendar, or lies before the current one, counts as not picked.
  const near = termsOf(calendar, Math.min(year - 1, Number(pickedCurrent.slice(0, 4)) || year), year + 1);
  const current = near.find((t) => t.id === pickedCurrent) ?? near.find((t) => t.id === termAt(calendar, now)?.id);
  const ahead = termsOf(calendar, year - 1, Math.max(year + YEARS_AHEAD, Number(pickedLast.slice(0, 4)) || 0)).filter((t) => !current || t.start >= current.start);
  const last = ahead.find((t) => t.id === pickedLast);

  const fields: PlanFields = graduated
    ? { graduated: 1, calendar: null, current_term: null, graduation_term: null, gap_years: null, graduated_on: graduatedOn || null, entry_year: entry }
    : { graduated: 0, calendar, current_term: current?.id ?? null, graduation_term: last?.id ?? null, gap_years: gap, graduated_on: null, entry_year: null };
  const start = entryYear(fields);

  const submit = async () => {
    const date = rangeProblems(graduatedOn, '', now).start;
    const found = {
      last: graduated || last ? undefined : 'Pick a term. A guess is fine, and you can change it later.',
      graduatedOn: graduated ? date : undefined,
    };
    setProblems(found);
    if (hasProblem(found)) return;
    await save(fields);
    draft.clear();
    onDone();
  };

  const entries = Array.from({ length: YEARS_AHEAD + 1 }, (_, i) => year + i);
  if (!entries.includes(entry)) entries.unshift(entry);
  return (
    <Form submit={submit} action={plan ? 'Save changes' : 'Make my timeline'} restored={draft.restored} onCancel={onCancel && (() => { draft.clear(); onCancel(); })}>
      <div className="ui-field is-wide">
        <Segments
          label="Where are you now?" value={graduated ? 'graduated' : 'student'} onChange={(v) => draft.set({ graduated: v === 'graduated' })}
          options={[{ value: 'student', label: 'In college' }, { value: 'graduated', label: 'Already graduated' }]}
        />
      </div>
      {graduated ? (
        <>
          <DateField label="Graduated (optional)" value={graduatedOn} error={problems.graduatedOn} onChange={(v) => draft.set({ graduatedOn: v })} />
          <SelectField label="Start medical school in" value={entry} onChange={(e) => draft.set({ entry: +e.target.value })} options={entries.map((y) => ({ value: String(y), label: `Summer ${y}` }))} />
        </>
      ) : (
        <>
          <SelectField label="Your school uses" value={calendar} onChange={(e) => draft.set({ calendar: e.target.value })} options={CALENDARS.map((c) => ({ value: c.id, label: c.name }))} />
          <SelectField label="Current term" value={current?.id} onChange={(e) => draft.set({ pickedCurrent: e.target.value })} options={near.map((t) => ({ value: t.id, label: t.name }))} />
          <SelectField
            label="Last term before you graduate" value={last?.id ?? ''} error={problems.last} onChange={(e) => draft.set({ pickedLast: e.target.value })}
            options={[{ value: '', label: 'Pick a term' }, ...ahead.map((t) => ({ value: t.id, label: t.name }))]}
          />
          <SelectField label="Years off before medical school" value={gap} onChange={(e) => draft.set({ gap: +e.target.value })} options={GAP_YEARS.map((label, i) => ({ value: String(i), label }))} />
        </>
      )}
      {start && (
        <div className="ui-field is-wide" role="status">
          <p>You would apply in summer {start - 1} and start medical school in summer {start}.</p>
          {!graduated && endsLate(fields) && <p className="ui-muted">Your last term ends after most schools start, so the first start possible is the summer after it.</p>}
          {cycleStarted(start, now) && (
            <p>Applications for that start have already begun. If you have not applied, {graduated ? 'pick a later start' : 'add a gap year'}.</p>
          )}
        </div>
      )}
    </Form>
  );
}

/** Adds an event, or changes one. A changed suggestion belongs to the user from then on. */
export function EventForm({ milestone: m, save, onDone, onCancel }: { milestone?: Milestone; save: Actions['saveEvent']; onDone: () => void; onCancel: () => void }) {
  const draft = useDraft(`timeline/event/${m?.id ?? 'new'}`, m?.title ?? 'New event', {
    title: m?.title ?? '', kind: m?.kind ?? 'other' as Kind, start: m?.start ?? '', end: m?.end ?? '', note: m?.note ?? '',
  }, !!m);
  const { title, kind, start, end, note } = draft.values;
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});
  const submit = async () => {
    const range = rangeProblems(start, end);
    const found = {
      title: title.trim() ? undefined : 'Give it a name.',
      start: start ? range.start : 'Fill in at least a year.',
      end: range.end,
    };
    setProblems(found);
    if (hasProblem(found)) return;
    await save({ id: m?.id, title: title.trim(), kind, start_on: start, end_on: end || null, note: note.trim() || null });
    draft.clear();
    onDone();
  };
  // For most people an MCAT that is over has one exact day, which matters for how long the score counts.
  const hint = kind === 'mcat' && isDate(start) && start.length < 10 && firstDay(start) <= today();
  return (
    <Form submit={submit} action={m ? 'Save changes' : 'Add event'} restored={draft.restored} onCancel={() => { draft.clear(); onCancel(); }}>
      <TextField label="Name" autoFocus={!m} value={title} error={problems.title} onChange={(e) => draft.set({ title: e.target.value })} />
      <SelectField label="Part of the timeline" options={KINDS} value={kind} onChange={(e) => draft.set({ kind: e.target.value as Kind })} />
      <DateField label="When" value={start} error={problems.start} onChange={(v) => draft.set({ start: v })} />
      <DateField label="Until, if longer (optional)" value={end} error={problems.end} onChange={(v) => draft.set({ end: v })} />
      {hint && <p className="ui-field is-wide ui-muted ui-small">If you know the exact test day, add it. Schools count a score's age from it.</p>}
      <TextArea label="Note (optional)" rows={2} value={note} onChange={(e) => draft.set({ note: e.target.value })} />
    </Form>
  );
}
