import { useCallback, useEffect, useState } from 'react';
import type { Module } from '../../core/module';
import { go } from '../../core/navigation';
import { Button, Message, Page } from '../../ui';
import { loadTopic, topics, type Topic, type TopicEntry } from './library';
import { Outline } from './Outline';
import { ConceptPage, TopicPage } from './Reader';
import { History } from './study/History';
import { ReportProblem, Reports } from './study/Report';
import { conceptShown } from './study/store';
import { hasAnswers, Study, StudyCard } from './study/Study';

const NotHere = ({ what, back }: { what: string; back: string[] }) => (
  <Page title="MCAT">
    <Message title={`This ${what} is not here`} action={<Button onClick={() => go('mcat', ...back)}>{back.length ? 'See the topic' : 'See all topics'}</Button>}>
      It may have been withdrawn to be checked again.
    </Message>
  </Page>
);

function OpenTopic({ entry, conceptId }: { entry: TopicEntry; conceptId?: string }) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => loadTopic(entry).then((t) => { setTopic(t); setError(''); }, (e) => setError(String(e))), [entry]);
  useEffect(() => { void load(); }, [load]);

  if (error) {
    return (
      <Page title={entry.name}>
        <Message tone="bad" title="This topic could not be read" action={<Button onClick={() => void load()}>Try again</Button>}>{error} Your own data is not affected.</Message>
      </Page>
    );
  }
  if (!topic) return <Page title={entry.name} />;
  if (!conceptId) return <TopicPage topic={topic} />;
  const lesson = topic.lessons.find((l) => l.id === conceptId);
  if (!lesson) return <NotHere what="concept" back={[entry.id]} />;
  const report = <ReportProblem about={{ kind: 'concept', topic: entry.id, target: lesson.id, shown: conceptShown(lesson) }} />;
  return <ConceptPage key={lesson.id} topic={topic} lesson={lesson} foot={report} />;
}

/** Addresses: nothing for the outline, `<topic>`, `<topic>/<concept>`, `study` for the ways to practice, `study/<topic>`,
 *  `study/mix`, `study/mix/<recipe>` and `history`. */
const Mcat: Module['Page'] = ({ path: [topicId, conceptId, recipeId = ''] }) => {
  if (!topicId) return <Outline topics={topics} />;
  if (topicId === 'history') return <History />;
  const studying = topicId === 'study';
  const entry = topics.find((t) => t.id === (studying ? conceptId : topicId));
  const mixing = studying && conceptId === 'mix';
  if (studying && (entry || mixing || !conceptId)) return <Study key={entry?.id} entry={entry} mix={mixing ? recipeId : undefined} />;
  return entry ? <OpenTopic key={entry.id} entry={entry} conceptId={conceptId} /> : <NotHere what="topic" back={[]} />;
};

const module: Module = {
  name: 'MCAT',
  Page: Mcat,
  start: {
    title: 'Read and practice an MCAT topic',
    text: 'Short explanations with common mistakes and sources, practice that comes back when you need it, and an outline of the whole exam. The library is still small.',
    action: 'Open MCAT',
  },
  cards: [StudyCard],
  Settings: Reports,
  // The library itself is not the user's data.
  hasData: hasAnswers,
};
export default module;
