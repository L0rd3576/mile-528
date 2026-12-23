import { useCallback, useEffect, useState } from 'react';
import { dropDrafts } from '../../../core/drafts';
import { go } from '../../../core/navigation';
import { useSetting } from '../../../core/settings';
import { Button, Message, Page, Section } from '../../../ui';
import type { TopicEntry } from '../library';
import type { Activities } from './activity';
import { inScope } from './content';
import { activities as installed } from './items';
import { Menu } from './Menu';
import { fitOf, Loosen, Mixer } from './Mixer';
import { parseRecipe, shipped, type NamedRecipe, type Recipe } from './mix';
import { gather, type Advice, type Person } from './pool';
import { isDue, unfinished, type Past } from './review';
import { End, Session, type Start } from './Session';
import { bringBackRecipe, readLast, readPast, readRecipes, readReviews, removeRecipe, saveAnswer, saveRecipe } from './store';

const readPerson = async (): Promise<Person> => {
  const [reviews, last] = await Promise.all([readReviews(), readLast()]);
  return { reviews, last, now: new Date(), chance: Math.random };
};

type Ready = { recipe: Recipe; person: Person; items: Awaited<ReturnType<typeof gather>>['items']; past: Map<string, Past>; advice: Advice[] | null };
/** Everything a session needs. `advice` is set when there is nothing to start with. */
async function prepare(recipe: Recipe, activities: Activities): Promise<Ready> {
  const person = await readPerson();
  const { items, topics, count } = await gather(recipe, activities, person);
  const past = await readPast(topics);
  const nothing = !count && !unfinished(items, past);
  return { recipe, person, items, past, advice: nothing ? (await fitOf(recipe, activities, person)).advice : null };
}

const Failed = ({ error, again }: { error: string; again: () => void }) => (
  <Page title="Practice">
    <Message tone="bad" title="Practice could not start" action={<Button onClick={again}>Try again</Button>}>{error} Your saved answers are not affected.</Message>
  </Page>
);

/** One session, or what to change when the choices leave nothing. */
function Run({ recipe: first, activities, leave }: { recipe: Recipe; activities: Activities; leave: () => void }) {
  const [recipe, setRecipe] = useState(first);
  const [ready, setReady] = useState<Ready | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => prepare(recipe, activities).then((r) => { setReady(r); setError(''); }, (e) => setError(String(e))), [recipe, activities]);
  useEffect(() => { void load(); }, [load]);

  if (error) return <Failed error={error} again={() => void load()} />;
  if (ready?.recipe !== recipe) return <Page title="Practice" />;
  const { person, items, past, advice } = ready;
  // Concepts outside of the choices have no items here.
  const reviews = new Map([...person.reviews].filter(([, r]) => inScope(r.topic, recipe.choices)));
  if (advice) {
    return <End answers={[]} reviews={reviews} now={person.now} done={0} more={null} back={leave} advice={advice.length > 0 && <Loosen advice={advice} use={setRecipe} />} />;
  }
  const start: Start = { reviews: person.reviews, past };
  return <Session items={items} activities={activities} recipe={recipe} start={start} save={saveAnswer} leave={leave} />;
}

type Props = {
  /** A session on this topic at once, without the menu. */
  entry?: TopicEntry;
  /** The mixer, with the recipe of this id, or a new one when it is empty. */
  mix?: string;
  activities?: Activities;
};

/** Practice: the menu, the mixer, and the sessions they start. */
export function Study({ entry, mix, activities = installed }: Props) {
  const [recipes] = useState(() => shipped(activities));
  const today = recipes[0]!;
  const [running, setRunning] = useState<Recipe | null>(() => (entry ? { ...today, choices: { ...today.choices, topics: [entry.id] } } : null));
  const [person, setPerson] = useState<Person | null>(null);
  const [own, setOwn] = useState<NamedRecipe[]>([]);
  const [removed, setRemoved] = useState<NamedRecipe | null>(null);
  const [error, setError] = useState('');
  const [undoError, setUndoError] = useState('');
  const [lastMix, setLastMix] = useSetting<Recipe | null>('mcat.lastMix', null);

  const load = useCallback(async () => {
    try {
      const [p, saved] = await Promise.all([readPerson(), readRecipes()]);
      setPerson(p);
      setOwn(saved.map((r) => ({ id: r.id, name: r.name, ...parseRecipe(r.recipe, today) })));
      setError('');
    } catch (e) {
      setError(String(e));
    }
  }, [today]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- it sets nothing before the data has arrived
  useEffect(() => { if (!running) void load(); }, [load, running]);

  if (running) return <Run recipe={running} activities={activities} leave={() => (entry ? go('mcat', entry.id) : setRunning(null))} />;
  if (error) return <Failed error={error} again={() => void load()} />;
  if (!person) return <Page title="Practice" />;

  if (mix !== undefined) {
    const mine = own.find((r) => r.id === mix);
    const from = mine ?? recipes.find((r) => r.id === mix);
    if (mix && !from) {
      return (
        <Page title="Practice">
          <Message title="This mix is not here" action={<Button onClick={() => go('mcat', 'study')}>See all ways to practice</Button>}>It may have been deleted, or a restore replaced it.</Message>
        </Page>
      );
    }
    return (
      <Mixer
        key={mix} recipe={from ?? parseRecipe(JSON.stringify(lastMix ?? today), today)} from={from} mine={!!mine} activities={activities} person={person}
        begin={(r) => {
          // Only a convenience, so a failed save is not worth a message.
          if (!from) setLastMix(r).catch(() => {});
          setRunning(r);
        }}
        save={async (name, r) => { await saveRecipe(name, r, mine?.id); setRemoved(null); await load(); }}
        remove={async () => { await removeRecipe(mine!.id); dropDrafts(mine!.id); setRemoved(mine!); setUndoError(''); go('mcat', 'study'); await load(); }}
      />
    );
  }
  const undo = () => bringBackRecipe(removed!.id).then(async () => { setRemoved(null); await load(); }, (e) => setUndoError(String(e)));
  const notice = removed && (
    <Message tone="good" title={`Deleted ${removed.name}`} action={<Button autoFocus onClick={() => void undo()}>Undo</Button>}>
      {undoError ? `It could not be brought back (${undoError}). Try again.` : 'Undo works until you leave this page.'}
    </Message>
  );
  const due = [...person.reviews.values()].filter((r) => isDue(r, person.now)).length;
  return <Menu activities={activities} own={own} due={due} begin={(r) => { setRemoved(null); setRunning(r); }} notice={notice} />;
}

export const hasAnswers = async () => (await readReviews()).size > 0;

/** For home: what is due. */
export function StudyCard() {
  const [due, setDue] = useState<number | null>(null);
  useEffect(() => { void readReviews().then((all) => setDue([...all.values()].filter((r) => isDue(r, new Date())).length), () => setDue(null)); }, []);
  return (
    <Section title="MCAT" action={<Button onClick={() => go('mcat', 'study')}>Practice</Button>}>
      <p>{due === null ? 'Practice what you have read.' : due ? `${due} ${due === 1 ? 'concept is' : 'concepts are'} ready to come back.` : 'Nothing has to be repeated right now.'}</p>
    </Section>
  );
}
