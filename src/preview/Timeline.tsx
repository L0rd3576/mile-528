import { Fragment } from 'react';
import { Page, Section, Stats } from '../ui';
import { daysBetween, events, exam, experiences, month, terms, TODAY, type Event } from './sample';

const START = '2024-08-01';
const END = '2028-08-01';
const YEARS = [2024, 2025, 2026, 2027];
const at = (iso: string) => (daysBetween(START, iso) / daysBetween(START, END)) * 100;
const yearAt = (y: number) => ({ left: `${at(`${y}-08-01`)}%` });

const groups: { group: string; items: Event[] }[] = [
  ...events,
  {
    group: 'Experiences',
    items: experiences.map((e) => ({ label: e.role, note: `${month(e.start)} to ${e.end ? month(e.end) : 'now'}`, start: e.start, end: e.end ?? TODAY })),
  },
];

/** A dot for one day or a bar for a range. The part up to today is filled. */
function Mark({ event: { start, end } }: { event: Event }) {
  const left = `${at(start)}%`;
  if (!end) return <span className={`pv-dot ${start <= TODAY ? 'is-past' : ''}`} style={{ left }} />;
  const width = (to: string) => `${at(to) - at(start)}%`;
  return (
    <>
      <span className="pv-span" style={{ left, width: width(end) }} />
      {start <= TODAY && <span className="pv-span is-past" style={{ left, width: width(end < TODAY ? end : TODAY) }} />}
    </>
  );
}

export function Timeline() {
  return (
    <Page title="Timeline" summary="Third year. Applying in June 2027, graduating in May 2028.">
      <Stats
        items={[
          { label: 'days to the MCAT', value: daysBetween(TODAY, exam.date) },
          { label: 'days to your primary application', value: daysBetween(TODAY, '2027-06-01') },
        ]}
      />
      <Section title="Four years" note="The strong vertical line is today. Outlines are still ahead.">
        <div className="pv-lane" aria-hidden="true">
          <span />
          <div className="pv-track">
            {YEARS.map((y) => <span key={y} className="pv-year" style={yearAt(y)}>{y}–{y - 1999}</span>)}
          </div>
        </div>
        {groups.map((g) => (
          <Fragment key={g.group}>
            <h3 className="pv-group">{g.group}</h3>
            <ul>
              {g.items.map((e) => (
                <li key={e.label} className="pv-lane">
                  <span className="pv-lane-label">{e.label}<span className="ui-muted ui-small">{e.note}</span></span>
                  <div className="pv-track" aria-hidden="true">
                    {YEARS.map((y) => <span key={y} className="pv-tick" style={yearAt(y)} />)}
                    <span className="pv-today" style={{ left: `${at(TODAY)}%` }} />
                    <Mark event={e} />
                  </div>
                </li>
              ))}
            </ul>
          </Fragment>
        ))}
      </Section>
      <Section title="Courses">
        <div className="pv-terms">
          {terms.map((t) => (
            <section key={t.name}>
              <h3>{t.name}</h3>
              <p className="ui-muted ui-small">{t.status}, {t.courses.reduce((s, c) => s + c[1], 0)} credits</p>
              <ul>
                {t.courses.map(([name, credits, grade]) => (
                  <li key={name}><span>{name}</span><span className="ui-muted">{grade ?? `${credits} cr`}</span></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Section>
    </Page>
  );
}
