import { useState, type ReactNode } from 'react';
import { firstDay, lastDay, pieces, showDate, showRange, today } from '../../core/dates';
import type { DatedGroup } from '../../core/module';
import { go } from '../../core/navigation';
import { Button, Facts, Lanes, Message, Page, Section, Table, type Lane } from '../../ui';
import { entryYear, isPast, KINDS, milestones, planTerms, scoreWarning, SOURCES, type Event, type Milestone, type Plan } from './plan';
import type { Actions } from './store';

/** Anything further away is cut off, so one old date does not squeeze the rest. */
const YEARS_BACK = 10;
const YEARS_AHEAD = 12;
/** Up to this many years, terms are wide enough for their names. */
const NAMED_TERMS = 5;

type Props = { plan: Plan; events: Event[]; groups: DatedGroup[]; actions: Actions; notice?: ReactNode };

/** The whole timeline, and under it every milestone with its reason and what can be done with it. */
export function View({ plan, events, groups, actions: { remove, reset, bringBack }, notice }: Props) {
  const [error, setError] = useState('');
  const now = today();
  const entry = entryYear(plan);
  const { shown, hidden } = milestones(plan, events, now);
  const terms = planTerms(plan);
  const run = (work: Promise<unknown>) => void work.then(() => setError(''), (e) => setError(String(e)));

  const thisYear = +now.slice(0, 4);
  const others = groups.flatMap((g) => g.items.flatMap((i) => i.spans.flatMap((s) => pieces(s, now))));
  const days = [
    now, ...others.flatMap((p) => [p.from, p.to]), ...terms.flatMap((t) => [t.start, t.end]),
    ...shown.flatMap((m) => [m.start, m.end ?? m.start]), ...(plan.graduated_on ? [plan.graduated_on] : []),
  ].map((d) => +d.slice(0, 4));
  const [min, max] = [Math.min(...days), Math.max(...days)];
  const years: [number, number] = [Math.max(min, thisYear - YEARS_BACK), Math.min(max, thisYear + YEARS_AHEAD)];
  const cut = [min < years[0] && `before ${years[0]}`, max > years[1] && `after ${years[1]}`].filter(Boolean).join(' or ');

  const school: Lane[] = [];
  const named = years[1] - years[0] < NAMED_TERMS;
  if (terms.length) {
    school.push({
      id: 'terms', label: 'Terms', note: `${terms[0]?.name} to ${terms.at(-1)?.name}`,
      pieces: terms.map((t) => ({ from: firstDay(t.start), to: lastDay(t.end), rough: false, text: named ? t.short : ' ' })),
    });
  }
  if (plan.graduated_on) school.push({ id: 'graduated', label: 'Graduated', note: showDate(plan.graduated_on), pieces: pieces({ start: plan.graduated_on, end: null }, now) });
  const lane = (m: Milestone): Lane => ({ id: m.id, label: m.title, note: when(m), pieces: pieces(m, now) });
  const lanes = [
    ...KINDS.map((k) => ({ title: k.label, lanes: [...(k.value === 'school' ? school : []), ...shown.filter((m) => m.kind === k.value).map(lane)] })),
    ...groups.map((g) => ({
      title: g.name,
      lanes: g.items.map((i): Lane => ({ id: i.id, label: <a className="ui-link" href={i.href}>{i.title}</a>, note: i.text, pieces: i.spans.flatMap((s) => pieces(s, now)) })),
    })),
  ].filter((g) => g.lanes.length);

  const gap = plan.gap_years ? `, after ${plan.gap_years} gap ${plan.gap_years === 1 ? 'year' : 'years'}` : '';
  return (
    <Page
      title="Timeline"
      summary={entry && `Applying in summer ${entry - 1} to start medical school in summer ${entry}${gap}.`}
      action={
        <div className="ui-form-actions">
          <Button kind="text" onClick={() => go('timeline', 'setup')}>Change setup</Button>
          <Button kind="primary" onClick={() => go('timeline', 'new')}>Add an event</Button>
        </div>
      }
    >
      {notice}
      {error && <Message tone="bad" title="That did not work">{error} Nothing was changed. Try again.</Message>}
      <Section
        title="All years"
        note={`The strong line is today. Filled is past, an outline is ahead, and dashes mean only the year is known.${cut ? ` Dates ${cut} do not fit and are only written out.` : ''}`}
      >
        <Lanes groups={lanes} years={years} now={now} />
      </Section>
      <Section title="Milestones" note="Suggestions follow your setup until you change them. After that they stay as you left them.">
        {shown.length ? (
          <Table
            label="Milestones" rows={shown} rowKey={(m) => m.id}
            columns={[
              { head: 'When', cell: (m) => <><div className="ui-title">{when(m)}</div><div className="ui-muted ui-small">{isPast(m, now) && 'Passed. '}{basis(m)}</div></> },
              { head: 'What', cell: (m) => <What milestone={m} entry={entry} onReset={() => run(reset(m))} /> },
              {
                head: 'Change', kind: 'number',
                cell: (m) => (
                  <div className="ui-row-actions">
                    <Button kind="text" aria-label={`Change ${m.title}`} onClick={() => go('timeline', m.id)}>Change</Button>
                    <Button kind="text" aria-label={`Remove ${m.title}`} onClick={() => run(remove(m))}>Remove</Button>
                  </div>
                ),
              },
            ]}
          />
        ) : <p className="ui-muted">None left. Add an event, or bring back a suggestion.</p>}
      </Section>
      {hidden.length > 0 && (
        <Section title="Removed suggestions">
          <Table
            label="Removed suggestions" stack={false} rows={hidden} rowKey={(e) => e.id}
            columns={[
              { head: 'What', cell: (e) => e.title },
              { head: 'Change', kind: 'number', cell: (e) => <Button kind="text" aria-label={`Bring back ${e.title}`} onClick={() => run(bringBack(e))}>Bring back</Button> },
            ]}
          />
        </Section>
      )}
      <Section title="Where the dates come from" note="Expected dates give only the month, because the official day for that year was not published when this was checked. Check the official site before you rely on any of them.">
        <Facts items={SOURCES.map((s) => ({ label: `${s.name}, checked ${showDate(s.checked)}`, value: s.from ?? 'General rules on test months, scoring time and score age. No page is on record for these.' }))} />
      </Section>
    </Page>
  );
}

export const when = (m: Milestone) => `${showRange(m.start, m.end)}${m.basis === 'expected' ? ', expected' : ''}`;

function basis({ basis: b, suggestion: s }: Milestone) {
  if (b === 'official') return 'Official date';
  if (b === 'expected') return `Same month as in ${s?.from}`;
  return { suggested: 'Suggested', changed: 'Changed by you', own: 'Added by you' }[b];
}

function What({ milestone: m, entry, onReset }: { milestone: Milestone; entry: number | null; onReset: () => void }) {
  const warning = scoreWarning(m, entry);
  const s = m.suggestion;
  return (
    <>
      <div className="ui-title">{m.title}</div>
      {s && <div className="ui-muted">{s.why}</div>}
      {m.note && <div className="ui-text">{m.note}</div>}
      {warning && <div>{warning}</div>}
      {m.basis === 'changed' && s && (
        <div>
          The suggestion is {showRange(s.start, s.end)}{s.basis === 'expected' && ', expected'}.{' '}
          <Button kind="text" aria-label={`Use the suggestion for ${m.title}`} onClick={onReset}>Use the suggestion</Button>
        </div>
      )}
    </>
  );
}
