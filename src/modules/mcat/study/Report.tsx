// "Report a problem" on a concept or an item, and the list of reports in Settings.
import { useCallback, useEffect, useState } from 'react';
import { exportText } from '../../../core/data';
import { showDate, today } from '../../../core/dates';
import { hasDraft, useDraft } from '../../../core/drafts';
import { APP_NAME } from '../../../core/name';
import { Button, Form, Message, Section, SelectField, TextArea } from '../../../ui';
import { Shot } from './History';
import { reasons } from './reports.json';
import { bringBackReport, readReports, removeReport, saveReport, type Report, type Reported } from './store';

const keyOf = (about: Reported) => `mcat/report/${about.kind}/${about.target}`;
const reasonText = (value: string) => reasons.find((r) => r.value === value)?.label ?? value;

function ReportForm({ about, onDone, onCancel }: { about: Reported; onDone: () => void; onCancel: () => void }) {
  const { values, set, clear, restored } = useDraft(keyOf(about), 'Problem report', { reason: reasons[0]!.value, note: '' });
  return (
    <Form
      action="Save report" restored={restored} onCancel={() => { clear(); onCancel(); }}
      submit={async () => {
        await saveReport(about, { reason: values.reason, note: values.note.trim() });
        clear();
        onDone();
      }}
    >
      <SelectField label="What is the problem?" autoFocus value={values.reason} onChange={(e) => set({ reason: e.target.value })} options={reasons} />
      <TextArea label="Anything to add?" hint="What is on this screen is saved with it." value={values.note} onChange={(e) => set({ note: e.target.value })} />
    </Form>
  );
}

/** Give it the reported thing's id as its key. */
export function ReportProblem({ about }: { about: Reported }) {
  const [state, setState] = useState<'closed' | 'open' | 'saved'>(() => (hasDraft(keyOf(about)) ? 'open' : 'closed'));
  if (state === 'open') return <div className="ui-after"><ReportForm about={about} onDone={() => setState('saved')} onCancel={() => setState('closed')} /></div>;
  return (
    <div className="ui-form-actions ui-after">
      {state === 'saved' && <span role="status">Report saved. You find it in Settings.</span>}
      <Button kind="text" onClick={() => setState('open')}>{state === 'saved' ? 'Report another problem' : 'Report a problem'}</Button>
    </div>
  );
}

type ListProps = { reports: Report[]; remove: (id: string) => void; save: () => void };

export const ReportList = ({ reports, remove, save }: ListProps) => (
  <Section
    title="Problem reports" action={reports.length > 0 && <Button onClick={save}>Save to a file</Button>}
    note="Problems you reported in MCAT. They stay on this computer until you save them to a file and pass it on."
  >
    {!reports.length && <p className="ui-muted">None. Every concept and every practice item has a button for it at the bottom.</p>}
    {reports.map((r) => (
      <details key={r.id} className="ui-details">
        <summary>{reasonText(r.reason)}: {r.shown.title}, {showDate(today(new Date(r.created_at)))}</summary>
        {r.note && <p className="ui-text">{r.note}</p>}
        <Shot shown={r.shown} />
        <Button kind="text" onClick={() => remove(r.id)}>Remove this report</Button>
      </details>
    ))}
  </Section>
);

/** For the settings screen. */
export function Reports() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [removed, setRemoved] = useState('');
  const [result, setResult] = useState<{ tone: 'good' | 'bad'; title: string; text: string } | null>(null);
  const load = useCallback(() => readReports().then(setReports, (e) => setResult({ tone: 'bad', title: 'Your problem reports could not be read', text: `${String(e)} Restart the app to try again.` })), []);
  useEffect(() => { void load(); }, [load]);

  const run = async (work: () => Promise<void>, failed: string) => {
    setResult(null);
    try {
      await work();
    } catch (e) {
      setResult({ tone: 'bad', title: failed, text: `${String(e)} Your reports are still here. Try again.` });
    }
  };
  const save = () => run(async () => {
    const list = (reports ?? []).map((r) => ({ ...r, reason: reasonText(r.reason) }));
    if (await exportText(`${APP_NAME} problem reports ${today()}.json`, JSON.stringify(list, null, 1))) {
      setResult({ tone: 'good', title: 'Reports saved', text: 'The file has each report with what was on screen. Remove the reports here when you no longer need them.' });
    }
  }, 'The file was not saved');
  const remove = (id: string) => run(async () => { await removeReport(id); setRemoved(id); await load(); }, 'The report was not removed');
  const undo = () => run(async () => { await bringBackReport(removed); setRemoved(''); await load(); }, 'The report could not be brought back');

  return (
    <>
      {reports && <ReportList reports={reports} remove={(id) => void remove(id)} save={() => void save()} />}
      {result && <Message tone={result.tone} title={result.title}>{result.text}</Message>}
      {removed && <Message tone="good" title="Report removed" action={<Button autoFocus onClick={() => void undo()}>Undo</Button>}>Undo works until you leave Settings.</Message>}
    </>
  );
}
