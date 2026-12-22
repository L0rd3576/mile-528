import { useEffect, useState } from 'react';
import { lastWeek, showDate, today } from '../../core/dates';
import { hasDraft } from '../../core/drafts';
import { go, href } from '../../core/navigation';
import { useSetting } from '../../core/settings';
import { Button, CheckField, Message, Section, Table } from '../../ui';
import { draftOf, HoursForm } from './forms';
import { activeIn, hoursText, hoursWhen, inOrder, recent, type Log } from './log';
import type { Actions } from './store';

const ROWS = 5;

/** Whether home may ask each week, and whether it asks now. A week is answered by its first day. */
export function useWeekly() {
  const [on, setOn] = useSetting('experiences.weekly', true);
  const [answered, setAnswered] = useSetting<string | null>('experiences.weekAnswered', null);
  return { on, setOn, setAnswered, asking: on && answered !== lastWeek(today()).start };
}

/** Logs hours for a recent experience without leaving home. `open` starts with the form of that experience showing. */
export function QuickLog({ log, actions: { save, remove }, open: first }: { log: Log; actions: Actions; open?: string }) {
  // Hours that were left half-filled are open again.
  const [openId, setOpen] = useState(() => first ?? recent(log).find((e) => hasDraft(draftOf(e.id, 'hours')))?.id);
  // Where the keyboard returns to when the form closes.
  const [last, setLast] = useState<string>();
  const [savedId, setSaved] = useState<string>();
  const [error, setError] = useState('');
  const { asking } = useWeekly();
  const rows = recent(log).slice(0, ROWS);
  const open = log.experiences.find((e) => e.id === openId);
  const saved = log.hours.find((h) => h.id === savedId);

  const show = (id: string) => { setOpen(id); setLast(id); setSaved(undefined); setError(''); };
  const close = () => setOpen(undefined);

  useEffect(() => {
    if (open) return;
    const press = (e: KeyboardEvent) => {
      const row = rows[Number(/^Digit(\d)$/.exec(e.code)?.[1]) - 1];
      if (!row || !e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      show(row.id);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });

  if (open) {
    return (
      <Section title={`Log hours for ${open.title}`}>
        <HoursForm key={open.id} experience={open} save={save} onDone={(id) => { setSaved(id); close(); }} onCancel={close} />
      </Section>
    );
  }
  const offerWeek = !asking && activeIn(log, lastWeek(today())).length > 0;
  const undo = () => saved && remove('hours', saved.id, hoursText(saved.hours)).then(() => setError(''), (e) => setError(String(e)));
  return (
    <Section title="Log hours" action={offerWeek && <Button kind="text" onClick={() => go('experiences', 'week')}>Fill in last week</Button>}>
      {saved && (
        <Message tone="good" title={`Saved for ${log.experiences.find((e) => e.id === saved.experience_id)?.title}`} action={<Button onClick={undo}>Undo</Button>}>
          {hoursText(saved.hours)}, {hoursWhen(saved)}.
        </Message>
      )}
      {error && <Message tone="bad" title="This could not be undone">{error} The hours are still saved. Try again.</Message>}
      {rows.length ? (
        <Table
          label="Recent experiences" rows={rows} rowKey={(e) => e.id}
          columns={[
            { head: 'Experience', cell: (e) => <><a className="ui-link" href={href('experiences', e.id)}>{e.title}</a><div className="ui-muted">{e.organization}</div></> },
            {
              head: 'Latest hours',
              cell: (e) => {
                const latest = inOrder(log.hours.filter((h) => h.experience_id === e.id && h.kind === 'done')).at(-1);
                return latest ? <>{hoursText(latest.hours)}<div className="ui-muted">{hoursWhen(latest)}</div></> : <span className="ui-muted">None yet</span>;
              },
            },
            { head: 'Shortcut', kind: 'nowrap', stackLabel: 'Shortcut', cell: (e) => `Alt+${rows.indexOf(e) + 1}` },
            {
              head: 'Log', kind: 'number',
              cell: (e) => (
                <Button autoFocus={e.id === last} aria-label={`Log hours for ${e.title}`} aria-keyshortcuts={`Alt+${rows.indexOf(e) + 1}`} onClick={() => show(e.id)}>Log hours</Button>
              ),
            },
          ]}
        />
      ) : <p className="ui-muted">Experiences with the status Current are listed here. For any other, open it and log hours there.</p>}
    </Section>
  );
}

/** Asks once a week about the week that ended, until it is answered. */
export function WeekPrompt({ log }: { log: Log }) {
  const { asking, setOn, setAnswered } = useWeekly();
  const [error, setError] = useState('');
  const week = lastWeek(today());
  const active = activeIn(log, week);
  const keep = (saving: Promise<void>) => void saving.then(() => setError(''), (e) => setError(String(e)));

  if (error) return <Message tone="bad" title="This choice was not saved">{error} It lasts until the app closes. You can also change it in Settings.</Message>;
  if (!asking || !active.length) return null;
  return (
    <Message
      title="Any hours to add from last week?"
      action={
        <div className="ui-form-actions">
          <Button kind="primary" onClick={() => go('experiences', 'week')}>Add hours</Button>
          <Button onClick={() => keep(setAnswered(week.start))}>Not this week</Button>
          <Button kind="text" onClick={() => keep(setOn(false))}>Stop asking</Button>
        </div>
      }
    >
      {showDate(week.start)} to {showDate(week.end)}, all on one screen: {new Intl.ListFormat('en-US').format(active.map((e) => e.title))}. Settings can turn this question on or off.
    </Message>
  );
}

export function WeeklySetting() {
  const { on, setOn } = useWeekly();
  const [error, setError] = useState('');
  return (
    <Section title="Experiences">
      <CheckField label="Ask on home once a week about last week's hours" checked={on} onChange={(v) => void setOn(v).then(() => setError(''), (e) => setError(String(e)))} />
      {error && <Message tone="bad" title="This choice was not saved">{error} It lasts until the app closes. Pick it again to retry.</Message>}
    </Section>
  );
}
