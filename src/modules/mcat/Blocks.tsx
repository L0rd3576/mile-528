import { Fragment } from 'react';
import { Table } from '../../ui';
import type { Figure } from './library';
import type { Block } from './pack';
import { symbols } from './symbols.json';

const known = new Map(Object.entries(symbols));
// Longer symbols first, so "Km,app" is not read as "Km".
const SYMBOL = new RegExp(`\\b(${[...known.keys()].sort((a, b) => b.length - a.length).join('|')})(?!\\w)`);

/** Content text, with symbols such as Km set with a subscript. The words and characters stay the same. */
export function Text({ children }: { children: string }) {
  return children.split(SYMBOL).map((part, i) => {
    const [base, below] = (i % 2 && known.get(part)) || [];
    return <Fragment key={i}>{below ? <>{base}<sub>{below}</sub></> : part}</Fragment>;
  });
}

/** The body of a concept, passage or question. */
export function Blocks({ body, figures }: { body: Block[]; figures: Figure[] }) {
  return body.map((b, i) => {
    if (b.kind === 'text') return <p key={i}><Text>{b.text}</Text></p>;
    if (b.kind === 'table') {
      return (
        <Table
          key={i} label={b.head.filter(Boolean).join(', ')} stack={false} rows={b.rows} rowKey={(r) => r.join('|')}
          columns={b.head.map((head, n) => ({ head, cell: (r: string[]) => <Text>{r[n] ?? ''}</Text> }))}
        />
      );
    }
    const figure = figures.find((f) => f.id === b.figure);
    return figure && (
      <figure key={i} className="ui-figure">
        <img src={figure.url} alt={figure.alt} />
        {(figure.caption || figure.source) && (
          <figcaption className="ui-muted ui-small">
            {figure.caption && <Text>{figure.caption}</Text>}{figure.source && ` From ${figure.source.authors}, ${figure.source.title}, ${figure.source.license}.`}
          </figcaption>
        )}
      </figure>
    );
  });
}
