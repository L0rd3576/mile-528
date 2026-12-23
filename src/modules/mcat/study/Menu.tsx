import type { ReactNode } from 'react';
import { go } from '../../../core/navigation';
import { Button, Page, Section } from '../../../ui';
import type { Activities } from './activity';
import { describe, shipped, THINKING, timeText, type NamedRecipe, type Recipe } from './mix';

function Row({ name, about, start, change }: { name: string; about: string; start: () => void; change?: () => void }) {
  return (
    <li>
      <div>
        <div className="ui-title">{name}</div>
        <div className="ui-muted">{about}</div>
      </div>
      <span className="ui-row-actions">
        {change && <Button kind="text" aria-label={`Change ${name}`} onClick={change}>Change</Button>}
        <Button aria-label={`Start ${name}`} onClick={start}>Start</Button>
      </span>
    </li>
  );
}

type Props = {
  activities: Activities;
  /** The user's own mixes. */
  own: NamedRecipe[];
  /** How many concepts are due. */
  due: number;
  begin: (recipe: Recipe) => void;
  notice?: ReactNode;
};

/** The ways to practice: one button to start, then other recipes, the mixer, and single styles. */
export function Menu({ activities, own, due, begin, notice }: Props) {
  const [first, ...others] = shipped(activities);
  return (
    <Page
      title="Practice" summary={due ? `${due} ${due === 1 ? 'concept is' : 'concepts are'} ready to come back.` : 'Nothing has to be repeated right now.'}
      action={<Button kind="text" onClick={() => go('mcat')}>All topics</Button>}
    >
      {notice}
      <Section title={first!.name} note={first!.about}>
        <Button kind="primary" autoFocus={!notice} onClick={() => begin(first!)}>Start</Button>
      </Section>
      <Section title="Other ways to practice" action={<Button onClick={() => go('mcat', 'study', 'mix')}>Make your own mix</Button>}>
        <ul className="ui-rows">
          {[...own, ...others].map((r) => (
            <Row key={r.id} name={r.name} about={r.about ?? describe(r, activities)} start={() => begin(r)} change={() => go('mcat', 'study', 'mix', r.id)} />
          ))}
        </ul>
      </Section>
      <Section title="One style only">
        <ul className="ui-rows">
          {Object.entries(activities).map(([id, a]) => (
            <Row key={id} name={a.name} about={`${a.about} ${THINKING[a.thinking]}, ${timeText(a.seconds)}.`} start={() => begin({ ...first!, styles: { [id]: 1 } })} />
          ))}
        </ul>
      </Section>
    </Page>
  );
}
