import { useState, type SubmitEvent } from 'react';
import { Bars, Button, Page, Section, Segments, SelectField, Split, Stats, Table, TextField } from '../ui';
import { day, experiences, hourEntries, month, TODAY, type HourEntry } from './sample';

const byId = Object.fromEntries(experiences.map((e) => [e.id, e]));

function HoursForm({ onSave, onClose }: { onSave: (h: HourEntry) => void; onClose: () => void }) {
  const [experience, setExperience] = useState('scribe');
  const [date, setDate] = useState(TODAY);
  const [hours, setHours] = useState('');
  const [error, setError] = useState('');
  const submit = (e: SubmitEvent) => {
    e.preventDefault();
    const n = Number(hours);
    if (!(n > 0 && n <= 24)) return setError('Enter hours between 0 and 24.');
    onSave({ id: crypto.randomUUID(), experience, date, hours: n });
  };
  return (
    <form className="ui-form" onSubmit={submit}>
      <SelectField
        label="Experience" autoFocus value={experience} onChange={(e) => setExperience(e.target.value)}
        options={experiences.filter((e) => !e.end).map((e) => ({ value: e.id, label: `${e.role}, ${e.place}` }))}
      />
      <TextField label="Hours" inputMode="decimal" value={hours} error={error} onChange={(e) => setHours(e.target.value)} />
      <TextField label="Date" type="date" required max={TODAY} value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="ui-form-actions">
        <Button kind="primary" type="submit">Save hours</Button>
        <Button kind="text" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

export function Experiences({ log = false }: { log?: boolean }) {
  const [added, setAdded] = useState<HourEntry[]>([]);
  const [logging, setLogging] = useState(log);
  const [show, setShow] = useState<'all' | 'current' | 'finished'>('all');

  const all = experiences.map((e) => ({ ...e, done: e.done + added.filter((a) => a.experience === e.id).reduce((s, a) => s + a.hours, 0) }));
  const sum = (key: 'done' | 'planned') => all.reduce((s, e) => s + e[key], 0).toLocaleString('en-US');
  const shown = all.filter((e) => show === 'all' || (show === 'current') === !e.end);
  const recent = [...added, ...hourEntries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  return (
    <Page
      title="Experiences"
      summary="Everything you may put on your application."
      action={<Button kind="primary" onClick={() => setLogging(true)}>Log hours</Button>}
    >
      {logging && <HoursForm onClose={() => setLogging(false)} onSave={(h) => { setAdded((a) => [h, ...a]); setLogging(false); }} />}
      <Stats
        items={[
          { label: 'hours completed', value: sum('done') },
          { label: 'more hours planned', value: sum('planned') },
          { label: 'experiences', value: all.length },
        ]}
      />
      <Split
        aside={
          <>
            <Section title="Hours by type" note="Filled is completed. Outlined is planned.">
              <Bars
                max={Math.max(...all.map((e) => e.done + e.planned)) * 1.05}
                items={all.map((e) => ({ label: e.type, value: e.done, extra: e.planned, text: String(e.done) }))}
              />
            </Section>
            <Section title="Recently logged">
              <Table
                label="Recently logged hours" stack={false} rows={recent} rowKey={(h) => h.id}
                columns={[
                  { head: 'Date', kind: 'nowrap', cell: (h) => day(h.date) },
                  { head: 'Experience', cell: (h) => byId[h.experience]?.role },
                  { head: 'Hours', kind: 'number', cell: (h) => h.hours },
                ]}
              />
            </Section>
          </>
        }
      >
        <Section
          title="Your experiences"
          action={
            <Segments
              label="Show experiences" hideLabel value={show} onChange={setShow}
              options={[{ value: 'all', label: 'All' }, { value: 'current', label: 'Current' }, { value: 'finished', label: 'Finished' }]}
            />
          }
        >
          <Table
            label="Your experiences" rows={shown} rowKey={(e) => e.id}
            columns={[
              { head: 'Role', cell: (e) => <><div className="ui-title">{e.role}</div><div className="ui-muted">{e.place}</div></> },
              { head: 'Type and dates', cell: (e) => <><div>{e.type}</div><div className="ui-muted">{month(e.start)} to {e.end ? month(e.end) : 'now'}</div></> },
              { head: 'Hours', kind: 'number', stackLabel: 'Hours', cell: (e) => <span className="ui-title">{e.done}</span> },
            ]}
          />
        </Section>
      </Split>
    </Page>
  );
}
