import { go, href } from '../../core/navigation';
import { Button, Page, Section } from '../../ui';
import { categories, outline, type TopicEntry } from './library';

const count = (n: number) => `${n} ${n === 1 ? 'concept' : 'concepts'}`;

/** The whole exam outline, with links where there is something to read. */
export function Outline({ topics }: { topics: TopicEntry[] }) {
  const covered = new Set(topics.map((t) => t.category)).size;
  return (
    <Page
      title="MCAT" summary="Read a topic here, practice it, or look through everything the exam covers."
      action={
        <div className="ui-form-actions">
          <Button kind="text" onClick={() => go('mcat', 'history')}>Past answers</Button>
          <Button kind="primary" onClick={() => go('mcat', 'study')}>Practice</Button>
        </div>
      }
    >
      <Section title="Ready to read">
        <ul className="ui-rows">
          {topics.map((t) => (
            <li key={t.id}>
              <div>
                <a className="ui-link" href={href('mcat', t.id)}>{t.name}</a>
                <div className="ui-muted">{count(t.concepts.length)} in category {t.category}, {categories.find((c) => c.id === t.category)?.name}</div>
              </div>
              <Button onClick={() => go('mcat', t.id)}>Open</Button>
            </li>
          ))}
        </ul>
      </Section>
      <Section
        title="The whole exam"
        note={`The library is just getting started: ${covered} of the ${categories.length} content categories ${covered === 1 ? 'has' : 'have'} a topic so far, linked below. The others are listed so you can see what the exam covers.`}
      >
        <p className="ui-muted ui-small">Names and approximate shares are from the AAMC's outline of the exam. Shares vary from test to test.</p>
      </Section>
      {outline.sections.map((s) => (
        <Section key={s.id} title={s.name}>
          {s.concepts.map((c) => (
            <div key={c.id} className="ui-outline">
              <h3>{c.name}</h3>
              <p className="ui-muted ui-small">Foundational concept {c.id}, about {c.percent}% of this section</p>
              <ul>
                {c.categories.map((k) => (
                  <li key={k.id}>
                    <span className="ui-muted">{k.id}</span>
                    <div>
                      {k.name}
                      {topics.filter((t) => t.category === k.id).map((t) => (
                        <div key={t.id}><a className="ui-link" href={href('mcat', t.id)}>{t.name}</a> <span className="ui-muted">{count(t.concepts.length)}</span></div>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      ))}
      <Section title="Critical Analysis and Reasoning Skills (CARS)">
        <p className="ui-text">This section tests reading and reasoning, not facts, so it has no content categories.</p>
      </Section>
    </Page>
  );
}
