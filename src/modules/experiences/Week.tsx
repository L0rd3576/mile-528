import { useRef, useState } from 'react';
import { lastWeek, showDate, today } from '../../core/dates';
import { go } from '../../core/navigation';
import { Button, CheckField, Form, hasProblem, Message, Page, TextField } from '../../ui';
import { NOT_HOURS } from './forms';
import { activeIn, hoursText, readHours, weekHours, type Log } from './log';
import { useWeekly } from './QuickLog';
import type { Actions } from './store';

const WEEK_HOURS = 7 * 24;

/** Last week's hours for every current experience, on one screen. Each filled-in field becomes one total for that week. */
export function Week({ log: latest, actions: { save, remove } }: { log: Log; actions: Actions }) {
  // Both stay as they were on opening: midnight must not change the week, nor a half-finished save what was logged before.
  const [week] = useState(() => lastWeek(today()));
  const [log] = useState(latest);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [estimated, setEstimated] = useState(false);
  const [problems, setProblems] = useState<Record<string, string | undefined>>({});
  const [added, setAdded] = useState<number>();
  // What a failed attempt already saved, so trying again does not add it twice.
  const saved = useRef<Record<string, string>>({});
  const { setAnswered } = useWeekly();

  const active = activeIn(log, week);
  const dates = `${showDate(week.start)} to ${showDate(week.end)}`;
  const home = (kind: 'primary' | 'normal') => <Button kind={kind} autoFocus onClick={() => go()}>Back to home</Button>;

  if (added !== undefined) {
    return (
      <Page title="Last week" summary={dates}>
        <Message tone="good" title={`Added ${hoursText(added)}`} action={home('primary')}>To change or delete them, open the experience.</Message>
      </Page>
    );
  }
  if (!active.length) {
    return (
      <Page title="Last week" summary={dates}>
        <Message title="No current experiences that week" action={home('normal')}>This screen lists experiences with the status Current. For any other, open it and log hours there.</Message>
      </Page>
    );
  }

  const submit = async () => {
    const filled = active.flatMap((e) => (typed[e.id]?.trim() ? [{ id: e.id, hours: readHours(typed[e.id]!) }] : []));
    const found = Object.fromEntries(filled.map(({ id, hours }) => [
      id, hours > 0 && hours <= WEEK_HOURS ? undefined : hours > WEEK_HOURS ? `A week has ${WEEK_HOURS} hours.` : NOT_HOURS,
    ]));
    if (!filled.length) found[active[0]!.id] = 'Fill in hours for at least one experience, or cancel.';
    setProblems(found);
    if (hasProblem(found)) return;

    for (const [id, record] of Object.entries(saved.current)) {
      if (filled.some((f) => f.id === id)) continue;
      await remove('hours', record, 'hours');
      delete saved.current[id];
    }
    for (const { id, hours } of filled) {
      saved.current[id] = await save('hours', {
        id: saved.current[id], experience_id: id, kind: 'done', hours, estimated: Number(estimated), start_on: week.start, end_on: week.end,
      });
    }
    // The hours are safe by now. If this fails, home only asks once more.
    await setAnswered(week.start).catch(() => {});
    setAdded(filled.reduce((sum, f) => sum + f.hours, 0));
  };

  const hint = (id: string) => {
    const { logged, maybe } = weekHours(log, id, week);
    return [
      logged > 0 && `${hoursText(logged)} already logged for this week.`,
      maybe && 'A longer total you entered may already include this week.',
    ].filter(Boolean).join(' ') || undefined;
  };
  return (
    <Page title="Last week" summary={`${dates}. Enter only hours you have not logged yet, and leave the rest empty.`}>
      <Form submit={submit} action="Add these hours" onCancel={() => go()}>
        {active.map((e, i) => (
          <TextField
            key={e.id} label={[e.title, e.organization].filter(Boolean).join(', ')} hint={hint(e.id)} placeholder="Hours" inputMode="decimal" autoFocus={i === 0}
            value={typed[e.id] ?? ''} error={problems[e.id]} onChange={(x) => setTyped((all) => ({ ...all, [e.id]: x.target.value }))}
          />
        ))}
        <CheckField label="These hours are an estimate" checked={estimated} onChange={setEstimated} />
      </Form>
    </Page>
  );
}
