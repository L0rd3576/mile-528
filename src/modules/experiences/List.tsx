import { useState, type ReactNode } from 'react';
import { showDate, today } from '../../core/dates';
import { go, href } from '../../core/navigation';
import { Bars, Button, Message, Page, Section, Segments, Split, Stats, Table } from '../../ui';
import { isOverdue, periodTexts, showHours, STATUSES, totals, typeOf, TYPES, type Experience, type Log } from './log';

const add = () => go('experiences', 'new');
const NO_HOURS = '–';

/** The dates of an experience in one or more short lines. */
function when(e: Experience, log: Log) {
  const type = typeOf(e.type);
  if (type.received && e.received_on) return [showDate(e.received_on)];
  if (type.once) return [];
  const periods = periodTexts(e.status, log.periods.filter((p) => p.experience_id === e.id)).map((p) => p.text);
  return periods.length ? periods : [STATUSES.find((s) => s.value === e.status)?.label ?? ''];
}

export function List({ log, notice }: { log: Log; notice?: ReactNode }) {
  const [show, setShow] = useState<'all' | 'current' | 'finished'>('all');
  const now = today();
  if (!log.experiences.length) {
    return (
      <Page title="Experiences">
        {notice}
        <Message title="No experiences yet" action={<Button kind="primary" onClick={add}>Add your first experience</Button>}>
          Add anything you may put on an application: volunteering, work, shadowing, research, clubs, awards. A type and a name are enough to start, and rough dates are fine.
        </Message>
      </Page>
    );
  }
  const all = totals(log.hours, now);
  const of = (e: Experience) => log.hours.filter((h) => h.experience_id === e.id);
  const shown = log.experiences.filter((e) => show === 'all' || e.status === show);
  const known = [...new Set([...TYPES.map((t) => t.id), ...log.experiences.map((e) => e.type)])];
  const byType = known
    .map((id) => ({ name: typeOf(id).name, ...totals(log.experiences.filter((e) => e.type === id).flatMap(of), now) }))
    .filter((t) => t.done || t.planned)
    .sort((a, b) => b.done - a.done);

  return (
    <Page title="Experiences" summary="Everything you may put on your application." action={<Button kind="primary" onClick={add}>Add an experience</Button>}>
      {notice}
      <Stats
        items={[
          { label: all.estimated ? `hours completed, ${showHours(all.estimated)} of them estimated` : 'hours completed', value: showHours(all.done) },
          { label: 'more hours planned', value: showHours(all.planned) },
          { label: log.experiences.length === 1 ? 'experience' : 'experiences', value: log.experiences.length },
        ]}
      />
      <Split
        aside={byType.length > 0 && (
          <Section title="Hours by type" note="Filled is completed. Outlined is planned.">
            <Bars
              max={Math.max(...byType.map((t) => t.done + t.planned)) * 1.05}
              items={byType.map((t) => ({ label: t.name, value: t.done, extra: t.planned, text: showHours(t.done) }))}
            />
          </Section>
        )}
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
          {shown.length ? (
            <Table
              label="Your experiences" rows={shown} rowKey={(e) => e.id}
              columns={[
                { head: 'Experience', cell: (e) => <><a className="ui-link" href={href('experiences', e.id)}>{e.title}</a><div className="ui-muted">{e.organization}</div></> },
                { head: 'Type and dates', cell: (e) => <><div>{typeOf(e.type).name}</div>{when(e, log).map((t, i) => <div className="ui-muted" key={i}>{t}</div>)}</> },
                {
                  head: 'Hours', kind: 'number', stackLabel: 'Hours',
                  cell: (e) => {
                    const { done, planned } = totals(of(e), now);
                    return (
                      <>
                        <span className="ui-title">{done ? showHours(done) : NO_HOURS}</span>
                        {planned > 0 && <div className="ui-muted">{showHours(planned)} planned</div>}
                        {of(e).some((h) => isOverdue(h, now)) && <div className="ui-muted">Plan to check</div>}
                      </>
                    );
                  },
                },
              ]}
            />
          ) : (
            <Message title={`No ${show} experiences`} action={<Button onClick={() => setShow('all')}>Show all</Button>}>
              An experience's status is set in its details.
            </Message>
          )}
        </Section>
      </Split>
    </Page>
  );
}
