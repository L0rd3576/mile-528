import type { ReactNode } from 'react';
import { showDate } from '../../core/dates';
import { go, href } from '../../core/navigation';
import { useQuiet } from '../../themes/style';
import { Button, Facts, Page, Section, Split, Table } from '../../ui';
import { Blocks, Text } from './Blocks';
import { categories, findConcept, type Lesson, type Topic } from './library';
import { TYPES, type Group, type Source } from './pack';

const open = (l: { id: string; topic: string }) => go('mcat', l.topic, l.id);

/** Links to concepts of any topic. */
const Links = ({ ids }: { ids: string[] }) => ids.map((id) => {
  const c = findConcept(id);
  return c && <div key={id}><a className="ui-link" href={href('mcat', c.topic, id)}><Text>{c.title}</Text></a></div>;
});

/** Concepts of one group side by side, feature by feature. */
export function Comparison({ group, lessons, onlyDifferent }: { group: Pick<Group, 'name' | 'note' | 'features'>; lessons: Lesson[]; onlyDifferent?: boolean }) {
  const value = (l: Lesson, feature: string) => l.features?.[feature] ?? '';
  const rows = group.features.filter((f) => !onlyDifferent || new Set(lessons.map((l) => value(l, f.id))).size > 1);
  return (
    <>
      <Table
        label={onlyDifferent ? 'How they differ' : group.name} rows={rows} rowKey={(f) => f.id}
        columns={[
          { head: 'Feature', cell: (f) => <span className="ui-title"><Text>{f.label}</Text></span> },
          ...lessons.map((l) => ({ head: l.title, stackLabel: `${l.title}:`, cell: (f: Group['features'][number]) => <Text>{value(l, f.id)}</Text> })),
        ]}
      />
      {group.note && <p className="ui-muted ui-text ui-after">{group.note}</p>}
    </>
  );
}

/** A topic's concepts in reading order, then its groups compared. */
export function TopicPage({ topic: { entry, lessons, groups } }: { topic: Topic }) {
  const parts = [...new Set(lessons.map((l) => l.part))];
  const first = entry.concepts[0];
  return (
    <Page
      title={entry.name}
      summary={`Category ${entry.category}, ${categories.find((c) => c.id === entry.category)?.name}`}
      action={
        <div className="ui-form-actions">
          <Button kind="text" onClick={() => go('mcat')}>All topics</Button>
          <Button onClick={() => go('mcat', 'study', entry.id)}>Practice</Button>
          {first && <Button kind="primary" onClick={() => open(first)}>Start reading</Button>}
        </div>
      }
    >
      {parts.map((part) => (
        <Section key={part} title={part}>
          <ol className="ui-rows">
            {lessons.filter((l) => l.part === part).map((l) => (
              <li key={l.id}>
                <a className="ui-link" href={href('mcat', entry.id, l.id)}><Text>{l.title}</Text></a>
                <span className="ui-muted">{TYPES[l.type]}</span>
              </li>
            ))}
          </ol>
        </Section>
      ))}
      {groups.map((g) => (
        <Section key={g.id} title={g.name} note="Side by side, once you have read them.">
          <Comparison group={g} lessons={lessons.filter((l) => g.members.includes(l.id))} />
        </Section>
      ))}
      <p className="ui-muted ui-text">This topic can still grow. It covers only what is listed here, so use another resource for the rest of it.</p>
    </Page>
  );
}

const citation = (s: Source) => `${s.authors}. ${s.title}. ${s.publisher}, ${s.date.slice(0, 4)}.`;

/** One concept: the idea, what it is confused with, the common mistake, when it holds, and the sources last. `foot` comes after everything. */
export function ConceptPage({ topic: { entry, lessons, groups }, lesson: l, foot }: { topic: Topic; lesson: Lesson; foot?: ReactNode }) {
  useQuiet();
  const at = lessons.indexOf(l);
  const [before, after] = [lessons[at - 1], lessons[at + 1]];
  const group = groups.find((g) => g.id === l.group);
  const rivals = lessons.filter((x) => l.confusedWith.includes(x.id) && group?.members.includes(x.id));
  const sources = [...new Map(l.evidence.map((e) => [e.source.id, e.source])).values()];
  const goTo = (next: Lesson) => go('mcat', entry.id, next.id);

  return (
    <Page
      title={l.title} summary={`${TYPES[l.type]} in ${l.part}, ${at + 1} of ${lessons.length}`}
      action={<Button kind="text" onClick={() => go('mcat', entry.id)}>{entry.name}</Button>}
    >
      <Split
        aside={
          <>
            {(l.needs.length > 0 || l.partOf.length > 0) && (
              <Section title="Connections">
                <Facts
                  items={[
                    { label: 'Read first', value: l.needs.length > 0 && <Links ids={l.needs} /> },
                    { label: 'Part of', value: l.partOf.length > 0 && <Links ids={l.partOf} /> },
                  ]}
                />
              </Section>
            )}
            <Section title="In this topic">
              <ol className="ui-contents">
                {lessons.map((x) => (
                  <li key={x.id}><a className="ui-link" aria-current={x === l ? 'page' : undefined} href={href('mcat', entry.id, x.id)}><Text>{x.title}</Text></a></li>
                ))}
              </ol>
            </Section>
          </>
        }
      >
        <Section title="The idea">
          <div className="ui-reading"><Blocks body={l.body} figures={l.figures} /></div>
        </Section>
        {l.confusedWith.length > 0 && (
          <Section title="Often confused with">
            <ul className="ui-rows">
              {l.confusedWith.map((id) => (
                <li key={id}>
                  <div>
                    <Links ids={[id]} />
                    {l.switches.filter((s) => s.then === id).map((s) => <div key={s.if}>It would be this one if <Text>{s.if}</Text>.</div>)}
                  </div>
                </li>
              ))}
            </ul>
            {group && rivals.length > 0 && <div className="ui-after"><Comparison group={group} lessons={[l, ...rivals]} onlyDifferent /></div>}
          </Section>
        )}
        <Section title="Common mistake">
          <div className="ui-reading"><p><Text>{l.mistake}</Text></p></div>
        </Section>
        {l.conditions.length > 0 && (
          <Section title="Conditions and limits">
            <ul className="ui-list">{l.conditions.map((c) => <li key={c}><Text>{c}</Text></li>)}</ul>
          </Section>
        )}
        <Section title="Sources" note={`Written in our own words with AI, then checked by AI against these sources on ${showDate(l.checked)}.`}>
          <ul className="ui-list">
            {sources.map((s) => (
              <li key={s.id}>{citation(s)} <span className="ui-muted">{s.license}. {s.doi ? `https://doi.org/${s.doi}` : s.url}</span></li>
            ))}
          </ul>
          <details className="ui-details">
            <summary>What each claim is based on</summary>
            <ul className="ui-list">
              {l.evidence.map((e) => (
                <li key={`${e.claim} ${e.quote}`}>
                  <div>{e.claim}</div>
                  <div className="ui-muted">{e.kind === 'verbatim' ? <q>{e.quote}</q> : e.quote}</div>
                  <div className="ui-muted ui-small">{e.source.authors}, {e.location}</div>
                </li>
              ))}
            </ul>
            {l.derived && (
              <>
                <h3>Worked out from the sources, not stated in them</h3>
                <ul className="ui-list">{l.derived.map((d) => <li key={d}>{d}</li>)}</ul>
              </>
            )}
          </details>
        </Section>
        <div className="ui-form-actions ui-wrap">
          {after ? <Button kind="primary" onClick={() => goTo(after)}>Next: {after.title}</Button> : <Button kind="primary" onClick={() => go('mcat', entry.id)}>Back to the topic</Button>}
          {before && <Button kind="text" onClick={() => goTo(before)}>Previous: {before.title}</Button>}
        </div>
        {foot}
      </Split>
    </Page>
  );
}
