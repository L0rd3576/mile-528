import { Fragment, type ReactNode } from 'react';
import type { Piece } from '../core/dates';

/** One line of the chart. The label must also say the dates, because the marks are not read out. */
export type Lane = { id: string; label: ReactNode; note: ReactNode; pieces: (Piece & { text?: string })[] };

const DAY = 86_400_000;
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Things in time, one line each, from January of the first year to December of the last. */
export function Lanes({ groups, years: [first, last], now }: { groups: { title: string; lanes: Lane[] }[]; years: [number, number]; now: string }) {
  const start = time(`${first}-01-01`);
  const length = time(`${last + 1}-01-01`) - start;
  const at = (ms: number) => Math.min(100, Math.max(0, ((ms - start) / length) * 100));
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  // Long timelines label only some years, so the labels do not touch.
  const every = Math.ceil(years.length / 6);
  const yearAt = (y: number) => ({ left: `${at(time(`${y}-01-01`))}%` });

  const mark = ({ from, to, rough, text }: Lane['pieces'][number], key: number) => {
    const past = from <= now;
    if (from === to && !text) return <span key={key} className={`ui-dot ${past ? 'is-past' : ''}`} style={{ left: `${at(time(from))}%` }} />;
    const left = at(time(from));
    const until = (day: string) => ({ left: `${left}%`, width: `${at(time(day) + DAY) - left}%` });
    if (text) return <span key={key} className={`ui-span has-text ${past ? 'is-past' : ''}`} style={until(to)}>{text}</span>;
    if (rough) return <span key={key} className="ui-span is-rough" style={until(to)} />;
    return (
      <Fragment key={key}>
        <span className="ui-span" style={until(to)} />
        {past && <span className="ui-span is-past" style={until(to < now ? to : now)} />}
      </Fragment>
    );
  };
  const inside = (p: Piece) => time(p.to) >= start && time(p.from) < start + length;

  return (
    <>
      <div className="ui-lane" aria-hidden="true">
        <span />
        <div className="ui-track">
          {years.map((y, i) => i % every === 0 && <span key={y} className="ui-year" style={yearAt(y)}>{y}</span>)}
        </div>
      </div>
      {groups.map((g) => (
        <Fragment key={g.title}>
          <h3 className="ui-lane-group">{g.title}</h3>
          <ul>
            {g.lanes.map((lane) => (
              <li key={lane.id} className="ui-lane">
                <div className="ui-lane-label">{lane.label}<span className="ui-muted ui-small">{lane.note}</span></div>
                <div className="ui-track" aria-hidden="true">
                  {years.map((y) => <span key={y} className="ui-tick" style={yearAt(y)} />)}
                  {lane.pieces.filter(inside).map(mark)}
                  <span className="ui-now" style={{ left: `${at(time(now))}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
    </>
  );
}
