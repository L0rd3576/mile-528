import { useCallback, useEffect, useState } from 'react';
import { go } from '../../../core/navigation';
import { Button, Message, Page, Section } from '../../../ui';
import { loadTopic, topics as listed, type StudyTopic, type TopicEntry } from '../library';
import { activities } from './items';
import { isDue, type Review } from './review';
import { Session, type Start } from './Session';
import { readPast, readReviews, saveAnswer } from './store';

/** The topics a session needs: those with something due, and the first one with something new. */
export function topicsFor(entries: TopicEntry[], reviews: Map<string, Review>, now: Date) {
  const due = new Set([...reviews.values()].filter((r) => isDue(r, now)).map((r) => r.topic));
  const fresh = entries.find((t) => t.concepts.some((c) => !reviews.has(c.id)));
  const chosen = entries.filter((t) => due.has(t.id) || t === fresh);
  return chosen.length ? chosen : entries.slice(0, 1);
}

/** A session on one topic, or on whatever is due in all of them. */
export function Study({ entry }: { entry?: TopicEntry }) {
  const [ready, setReady] = useState<{ topics: StudyTopic[]; start: Start } | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const reviews = await readReviews();
      const entries = entry ? [entry] : topicsFor(listed, reviews, new Date());
      const [topics, past] = await Promise.all([Promise.all(entries.map(loadTopic)), readPast(entries.map((t) => t.id))]);
      // Concepts of other topics have no items here.
      const mine = new Map([...reviews].filter(([, r]) => entries.some((t) => t.id === r.topic)));
      setReady({ topics, start: { reviews: mine, past } });
      setError('');
    } catch (e) {
      setError(String(e));
    }
  }, [entry]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- it sets nothing before the data has arrived
  useEffect(() => { void load(); }, [load]);

  if (error) {
    return (
      <Page title="Practice">
        <Message tone="bad" title="Practice could not start" action={<Button onClick={() => void load()}>Try again</Button>}>{error} Your saved answers are not affected.</Message>
      </Page>
    );
  }
  if (!ready) return <Page title="Practice" />;
  return <Session topics={ready.topics} activities={activities} start={ready.start} save={saveAnswer} leave={() => (entry ? go('mcat', entry.id) : go('mcat'))} />;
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
