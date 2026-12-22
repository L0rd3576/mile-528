import type { ReactNode } from 'react';

type Column<T> = {
  head: string;
  cell: (row: T) => ReactNode;
  /** Right-aligned figures, or text that must stay on one line. */
  kind?: 'number' | 'nowrap';
  /** Shown before the value when rows stack in a narrow window. */
  stackLabel?: string;
};

export function Table<T>({ label, rows, rowKey, columns, stack = true }: { label: string; rows: T[]; rowKey: (row: T) => string; columns: Column<T>[]; stack?: boolean }) {
  const cls = (c: Column<T>) => (c.kind ? `is-${c.kind}` : undefined);
  return (
    <table className={`ui-table ${stack ? 'is-stacking' : ''}`} aria-label={label}>
      <thead>
        <tr>{columns.map((c) => <th key={c.head} scope="col" className={cls(c)}>{c.head}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={rowKey(r)}>
            {columns.map((c) => <td key={c.head} className={cls(c)} data-label={c.stackLabel}>{c.cell(r)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Stats({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="ui-stats">
      {items.map((i) => <div className="ui-stat" key={i.label}><dt>{i.label}</dt><dd>{i.value}</dd></div>)}
    </dl>
  );
}

/** Labelled details. Ones without a value are left out. */
export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="ui-facts">
      {items.filter((i) => i.value).map((i) => <div key={i.label}><dt>{i.label}</dt><dd>{i.value}</dd></div>)}
    </dl>
  );
}

type Bar = { label: string; value: number; text: string; note?: string; extra?: number };

/** Horizontal bars. `track` shows the full scale behind each bar, for shares of 100%. `extra` is an outlined part after the filled one. */
export function Bars({ items, max, track }: { items: Bar[]; max: number; track?: boolean }) {
  const width = (n: number) => ({ width: `${(n / max) * 100}%` });
  return (
    <ul className="ui-bars">
      {items.map((b) => (
        <li key={b.label}>
          <div className="ui-bar-head"><span>{b.label}</span><span className="ui-title">{b.text}</span></div>
          <div className={`ui-bar ${track ? 'ui-bar-track' : ''}`} aria-hidden="true">
            <span className="ui-bar-fill" style={width(b.value)} />
            {!!b.extra && <span className="ui-bar-extra" style={width(b.extra)} />}
          </div>
          {b.note && <div className="ui-muted ui-small">{b.note}</div>}
        </li>
      ))}
    </ul>
  );
}

/** A short series with every point labelled, so it needs no axis or hover. The area under the line is empty unless a style fills it. */
export function LineChart({ label, points, target, min, max }: { label: string; points: { label: string; value: number }[]; target: number; min: number; max: number }) {
  const y = (v: number) => ((v - min) / (max - min)) * 100;
  const x = (i: number) => (points.length < 2 ? 50 : (i / (points.length - 1)) * 100);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${100 - y(p.value)}`).join(' ');
  return (
    <figure className="ui-line" aria-label={label}>
      <div className="ui-line-target" style={{ bottom: `${y(target)}%` }}><span>Target {target}</span></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="ui-line-area" d={`${path} L${x(points.length - 1)} 100 L${x(0)} 100 Z`} /><path d={path} /></svg>
      {points.map((p, i) => (
        <div key={p.label}>
          <span className="ui-line-point" style={{ left: `${x(i)}%`, bottom: `${y(p.value)}%` }} />
          <span className="ui-line-value" style={{ left: `${x(i)}%`, bottom: `${y(p.value)}%` }}>{p.value}</span>
          <span className="ui-line-label" style={{ left: `${x(i)}%` }}>{p.label}</span>
        </div>
      ))}
    </figure>
  );
}
