import { useState, type ReactNode } from 'react';
import { showDate, today } from '../../core/dates';
import { hasDraft } from '../../core/drafts';
import { go, href } from '../../core/navigation';
import { Button, Facts, Message, Page, Section, Split, Stats, Table } from '../../ui';
import { Answers } from './Answers';
import { AnswerForm, draftOf, HoursForm, PeriodForm } from './forms';
import { categories, hoursWhen, inOrder, isOverdue, localDay, periodTexts, showHours, STATUSES, totals, typeOf, type Answer, type Experience, type Hours, type Log, type Period } from './log';
import { RowActions } from './RowActions';
import type { Actions } from './store';

type Open = { form: 'hours'; entry?: Hours } | { form: 'period'; period?: Period } | { form: 'answer'; answer: Answer };
type Props = { log: Log; experience: Experience; actions: Actions; notice?: ReactNode; open?: Open };

/** The form that was left half-filled, if any. */
function leftOpen(log: Log, id: string): Open | null {
  if (hasDraft(draftOf(id, 'hours'))) return { form: 'hours' };
  if (hasDraft(draftOf(id, 'dates'))) return { form: 'period' };
  const entry = log.hours.find((h) => hasDraft(draftOf(id, 'hours', h.id)));
  if (entry) return { form: 'hours', entry };
  const period = log.periods.find((p) => hasDraft(draftOf(id, 'dates', p.id)));
  if (period) return { form: 'period', period };
  const answer = log.answers.find((a) => hasDraft(draftOf(id, 'answers', a.id)));
  return answer ? { form: 'answer', answer } : null;
}

/** One experience: its hours, dates and details. `open` starts with a form showing. */
export function Detail({ log, experience: e, actions, notice, open: first }: Props) {
  const { save, remove } = actions;
  const [open, setOpen] = useState<Open | null>(() => first ?? leftOpen(log, e.id));
  // The keyboard returns to the button of the form that closed.
  const [closed, setClosed] = useState<Open | null>();
  const [error, setError] = useState('');
  const now = today();
  const type = typeOf(e.type);
  const mine = (r: { experience_id: string }) => r.experience_id === e.id;
  // Plans first, then the newest.
  const newest = inOrder(log.hours.filter(mine)).reverse();
  const hours = [...newest.filter((h) => h.kind === 'planned'), ...newest.filter((h) => h.kind === 'done')];
  const periods = periodTexts(e.status, log.periods.filter(mine));
  const { done, estimated, planned } = totals(hours, now);
  const others = e.organization ? log.experiences.filter((o) => o.id !== e.id && o.organization === e.organization) : [];

  const close = () => { setClosed(open); setOpen(null); };
  const run = (work: Promise<unknown>) => work.then(() => setError(''), (reason) => setError(String(reason)));
  const forms = { experience: e, save, onDone: close, onCancel: close };
  const show = (next: Open) => () => { setClosed(undefined); setOpen(next); };

  return (
    <Page
      title={e.title}
      summary={[type.name, e.organization].filter(Boolean).join(', ')}
      action={
        <div className="ui-form-actions">
          <Button kind="text" onClick={() => go('experiences')}>All experiences</Button>
          <Button onClick={() => go('experiences', e.id, 'edit')}>Edit details</Button>
        </div>
      }
    >
      {notice}
      {error && <Message tone="bad" title="That did not work">{error} Nothing was changed. Try again.</Message>}
      {hours.length > 0 && (
        <Stats
          items={[
            { label: estimated ? `hours completed, ${showHours(estimated)} of them estimated` : 'hours completed', value: showHours(done) },
            { label: 'more hours planned', value: showHours(planned) },
          ]}
        />
      )}
      <Split
        aside={
          <>
            <Section title="Details">
              <Facts
                items={[
                  { label: 'Status', value: !type.once && STATUSES.find((s) => s.value === e.status)?.label },
                  { label: type.received ?? 'Date received', value: e.received_on && showDate(e.received_on) },
                  { label: 'Expires', value: e.expires_on && showDate(e.expires_on) },
                  { label: 'Granted by', value: e.issuer },
                  { label: 'Location', value: e.location },
                  { label: 'Contact', value: [e.contact_name, e.contact_details].filter(Boolean).join(', ') },
                  ...categories(type).map((c) => ({ label: `${c.guide} category`, value: c.category })),
                  {
                    label: `Also at ${e.organization}`,
                    value: others.length > 0 && others.map((o) => <div key={o.id}><a className="ui-link" href={href('experiences', o.id)}>{o.title}</a></div>),
                  },
                ]}
              />
              {type.once && !e.received_on && <p className="ui-muted">No date yet. Add it with Edit details.</p>}
              <Button kind="text" onClick={() => run(remove('experiences', e.id, e.title))}>Delete this experience</Button>
            </Section>
            {(!type.once || periods.length > 0) && (
              <Section title="Dates" action={open?.form !== 'period' && <Button kind="text" autoFocus={closed?.form === 'period'} onClick={show({ form: 'period' })}>Add dates</Button>}>
                {open?.form === 'period' && <PeriodForm key={open.period?.id ?? 'new'} {...forms} period={open.period} />}
                {periods.length ? (
                  <Table
                    label="Dates" stack={false} rows={periods} rowKey={(p) => p.period.id}
                    columns={[
                      { head: 'When', cell: (p) => p.text },
                      {
                        head: 'Change', kind: 'number',
                        cell: (p) => <RowActions name={p.text} onEdit={show({ form: 'period', period: p.period })} onDelete={() => run(remove('periods', p.period.id, `the dates ${p.text}`))} />,
                      },
                    ]}
                  />
                ) : <p className="ui-muted">Unknown. If it stopped and started again, add each stretch.</p>}
              </Section>
            )}
          </>
        }
      >
        {(!type.once || hours.length > 0) && (
          <Section title="Hours" action={open?.form !== 'hours' && <Button kind="primary" autoFocus={closed?.form === 'hours'} onClick={show({ form: 'hours' })}>Log hours</Button>}>
            {open?.form === 'hours' && <HoursForm key={open.entry?.id ?? 'new'} {...forms} entry={open.entry} />}
            {hours.length ? (
              <Table
                label="Hours" rows={hours} rowKey={(h) => h.id}
                columns={[
                  {
                    head: 'When',
                    cell: (h) => (
                      <>
                        <div className="ui-title">{hoursWhen(h)}</div>
                        {h.kind === 'planned' && !isOverdue(h, now) && <div className="ui-muted">Planned, as of {showDate(localDay(h.updated_at))}</div>}
                        {isOverdue(h, now) && (
                          <>
                            <div>This plan's time has passed, so it is not counted. Delete it if you logged these hours another way.</div>
                            <Button kind="text" onClick={() => run(save('hours', { id: h.id, kind: 'done', estimated: 1 }))}>Count as completed</Button>
                          </>
                        )}
                        {h.note && <div className="ui-muted ui-text">{h.note}</div>}
                      </>
                    ),
                  },
                  { head: 'Hours', kind: 'number', stackLabel: 'Hours', cell: (h) => <><span className="ui-title">{showHours(h.hours)}</span>{h.kind === 'done' && !!h.estimated && <div className="ui-muted">estimate</div>}</> },
                  {
                    head: 'Change', kind: 'number',
                    cell: (h) => <RowActions name={`${showHours(h.hours)} hours, ${hoursWhen(h)}`} onEdit={show({ form: 'hours', entry: h })} onDelete={() => run(remove('hours', h.id, `${showHours(h.hours)} hours`))} />,
                  },
                ]}
              />
            ) : !open && <p className="ui-muted">None logged. Log a day, a rough total for the past, or hours you plan.</p>}
          </Section>
        )}
        <Answers
          log={log} experience={e} actions={actions} focusOn={closed?.form === 'answer' ? closed.answer.id : undefined}
          onEdit={(answer) => show({ form: 'answer', answer })()}
          onDelete={(a) => run(remove('answers', a.id, `the answer to "${a.question}"`))}
          form={open?.form === 'answer' && <AnswerForm key={open.answer.id} answer={open.answer} change={actions.change} onDone={close} onCancel={close} />}
        />
        <Section title="Notes">
          {e.notes ? <p className="ui-text">{e.notes}</p> : <p className="ui-muted">None. Add them with Edit details.</p>}
        </Section>
      </Split>
    </Page>
  );
}
