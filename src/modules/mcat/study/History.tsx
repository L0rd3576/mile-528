import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { showDate, today } from '../../../core/dates';
import { go } from '../../../core/navigation';
import { Button, Facts, Message, Page, Section } from '../../../ui';
import { Blocks, Text } from '../Blocks';
import { CONFIDENCE, type Shown } from './activity';
import { activities } from './items';
import { PAGE, readHistory, type Attempt } from './store';

/** Everything answered so far, each as it was on screen then. */
export function History() {
  const [list, setList] = useState<Attempt[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback((last?: Attempt) => readHistory(last).then((page) => {
    setList((old) => (last ? [...old ?? [], ...page] : page));
    setMore(page.length === PAGE);
    setError('');
  }, (e) => setError(String(e))), []);
  useEffect(() => { void load(); }, [load]);

  return (
    <Page title="Past answers" summary="As they were on screen when you answered." action={<Button kind="text" onClick={() => go('mcat')}>All topics</Button>}>
      {error && <Message tone="bad" title="Your answers could not be read" action={<Button onClick={() => void load(list?.at(-1))}>Try again</Button>}>{error} Nothing is lost.</Message>}
      {list?.length === 0 && <Message title="No answers yet" action={<Button onClick={() => go('mcat', 'study')}>Practice</Button>}>Answers appear here once you practice a topic.</Message>}
      {!!list?.length && <AttemptList list={list} />}
      {more && <Button onClick={() => void load(list?.at(-1))}>Show older answers</Button>}
    </Page>
  );
}

const days = (list: Attempt[]) => [...new Set(list.map((a) => today(new Date(a.created_at))))];

export const AttemptList = ({ list }: { list: Attempt[] }) => days(list).map((day) => (
  <Section key={day} title={showDate(day)}>
    {list.filter((a) => today(new Date(a.created_at)) === day).map((a) => <One key={a.id} attempt={a} />)}
  </Section>
));

const text = (value?: string) => value && <span className="ui-text"><Text>{value}</Text></span>;

/** A screen as it was saved. `given` is what the user answered. */
export const Shot = ({ shown: { body, passage, choices, answer, why }, given }: { shown: Shown; given?: ReactNode }) => (
  <>
    {passage && <details className="ui-details"><summary>{passage.title}</summary><div className="ui-reading"><Blocks body={passage.body} figures={[]} /></div></details>}
    <div className="ui-reading"><Blocks body={body} figures={[]} /></div>
    {choices && <ul className="ui-list">{choices.map((c) => <li key={c}><Text>{c}</Text></li>)}</ul>}
    <Facts items={[{ label: 'Your answer', value: given }, { label: 'Right answer', value: text(answer) }, { label: 'Why', value: text(why) }]} />
  </>
);

function One({ attempt: a }: { attempt: Attempt }) {
  const sure = CONFIDENCE.find((c) => c.value === a.confidence)?.label.toLowerCase();
  // The activity may be gone by now.
  const name = activities[a.activity]?.name;
  return (
    <details className="ui-details">
      <summary>{a.correct ? 'Right' : 'Wrong'}, {sure}: {[name, a.shown.title].filter(Boolean).join(', ')}{a.stages > 1 && `, step ${a.stage_no} of ${a.stages}`}</summary>
      <Shot shown={a.shown} given={a.self_rated ? 'You rated it yourself.' : text(a.answer)} />
    </details>
  );
}
