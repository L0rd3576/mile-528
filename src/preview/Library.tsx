import { findConcept, forStudy, topics } from '../modules/mcat/library';
import { Outline } from '../modules/mcat/Outline';
import type { Source, TopicFile } from '../modules/mcat/pack';
import { ConceptPage, TopicPage } from '../modules/mcat/Reader';
import type { Confidence } from '../modules/mcat/study/activity';
import { AttemptList } from '../modules/mcat/study/History';
import { activities, itemsOf } from '../modules/mcat/study/items';
import { Menu } from '../modules/mcat/study/Menu';
import { FitMessage, Loosen, Mixer } from '../modules/mcat/study/Mixer';
import { looser, shipped } from '../modules/mcat/study/mix';
import { ReportList, ReportProblem } from '../modules/mcat/study/Report';
import { reviewed, type Outcome, type Review } from '../modules/mcat/study/review';
import { Between, End, StageView } from '../modules/mcat/study/Session';
import { conceptShown, type Attempt } from '../modules/mcat/study/store';
import { Page } from '../ui';
import { question as invented } from './sample';

// The app reads a topic when it is opened. Samples need it at once.
const files = import.meta.glob<TopicFile>('/content/enzyme-kinetics/topics/1a-control-of-enzyme-activity.json', { eager: true, import: 'default' });
const sources = import.meta.glob<Source[]>('/content/enzyme-kinetics/sources.json', { eager: true, import: 'default' });
const file = Object.values(files)[0]!;
const taught = new Set(file.concepts.map((c) => c.id).filter(findConcept));
const topic = forStudy(topics.find((t) => t.id === file.id)!, [{ file, sources: Object.values(sources)[0]!, figureUrl: () => '' }], taught);
const lesson = (id: string) => topic.lessons.find((l) => l.id === id)!;

const NOW = new Date(2026, 11, 21, 15);
const nothing = () => {};
const { items } = itemsOf(topic);
/** No real passage is approved yet, so this one is invented, like the other samples. */
const drawing = "<svg xmlns='http://www.w3.org/2000/svg' width='360' height='180' fill='none' stroke='gray' stroke-width='3'><path d='M20 10V160H350'/><path d='M20 160Q60 40 350 30'/><path d='M20 160Q140 50 350 36' stroke-dasharray='8'/></svg>";
const inPassage = itemsOf({
  ...topic,
  questions: [{
    ...topic.questions[0]!, id: 'q-sample', body: [{ kind: 'text', text: invented.stem }], explanation: invented.why,
    options: invented.answers.map((a, i) => ({ ...topic.questions[0]!.options[0]!, key: 'ABCD'[i]!, text: a.label, correct: a.value === invented.correct })),
    figures: [{ id: 'curves', url: `data:image/svg+xml,${encodeURIComponent(drawing)}`, alt: 'Two curves that level off at the same height', caption: 'Initial velocity against [S], alone and with X (dashed).' }],
    passage: {
      ...topic.questions[0]!, id: 'p-sample', title: 'Compound X', uses: ['passage'],
      body: [...invented.passage.map((text) => ({ kind: 'text' as const, text })), { kind: 'figure', figure: 'curves' }],
    },
  }],
}).items.find((c) => c.item.passage)!;

/** One step of a real item, open or already answered. */
function step(key: string, at: number, sample?: { given: unknown; confidence: Confidence; correct: boolean | null }) {
  const c = [...items, inPassage].find((x) => x.key === key)!;
  const place = `Item 3${c.item.stages.length > 1 ? `, step ${at + 1} of ${c.item.stages.length}` : ''}`;
  return <StageView key={`${key} ${at} ${!!sample}`} activity={activities[c.activity]!} stage={c.item.stages[at]!} seed="sample" place={place} save={async () => {}} next={nothing} stop={nothing} sample={sample} foot={<ReportProblem about={{ kind: 'item', topic: topic.entry.id, target: key, shown: c.item.stages[at]!.shown }} />} />;
}
const back = (id: string, outcome: Outcome): [string, Review] => [id, reviewed(undefined, { id, topic: topic.entry.id, activity: '', run: '', outcome }, NOW)];
const reviews = new Map([back('c-competitive', 'known'), back('c-km', 'misconception'), back('c-mixed', 'lucky')]);
const answers = [
  { item: '1', concepts: ['c-km'], correct: false, confidence: 'confident' as const },
  { item: '2', concepts: ['c-competitive'], correct: true, confidence: 'confident' as const },
  { item: '3', concepts: ['c-mixed'], correct: true, confidence: 'guessing' as const },
];
const attempts = ['flip/q-binding-mode/edit', 'which-one/c-mixed/apparent_Km', 'flashcard/c-km/mistake'].map((key, i): Attempt => {
  const c = items.find((x) => x.key === key)!;
  return {
    id: key, created_at: new Date(NOW.getTime() - i * 40_000_000).toISOString(), activity: c.activity, stage_no: 1, stages: c.item.stages.length, answer: 'D. It binds ES but not E.',
    correct: i % 2, self_rated: Number(i === 2), confidence: 'confident', shown: c.item.stages[0]!.shown,
  };
});

const recipes = shipped(activities);
const mine = { ...recipes[0]!, id: 'mine', name: 'Before breakfast', about: undefined, styles: { flashcard: 6, flip: 2 } };
const person = { reviews, now: NOW, chance: () => 0.5 };
const fewer = looser({ ...recipes[0]!, choices: { sections: [], topics: [topic.entry.id], which: 'due', hard: true } }, activities).single.map((l, i) => ({ ...l, count: 12 - i }));
const later = async () => {};
const mixer = (key: string, styles: Record<string, number>) => (
  <Mixer key={key} recipe={{ ...mine, styles }} from={key === 'mine' ? mine : undefined} mine={key === 'mine'} activities={activities} person={person} begin={nothing} save={later} remove={later} />
);
const reports = [
  { id: '1', created_at: NOW.toISOString(), kind: 'concept' as const, topic: topic.entry.id, target: 'c-km', reason: 'unclear', note: 'What does half of the maximum mean here?', shown: conceptShown(lesson('c-km')) },
  { id: '2', created_at: NOW.toISOString(), kind: 'item' as const, topic: topic.entry.id, target: 'x', reason: 'answers', note: '', shown: items[0]!.item.stages[0]!.shown },
];

/** The app's own library screens, with the real content. */
export const LIBRARY = {
  library: <Outline key="outline" topics={topics} />,
  'library-topic': <TopicPage key="topic" topic={topic} />,
  'library-concept': <ConceptPage key="concept" topic={topic} lesson={lesson('c-competitive')} foot={<ReportProblem about={{ kind: 'concept', topic: topic.entry.id, target: 'c-competitive', shown: conceptShown(lesson('c-competitive')) }} />} />,
  'library-equation': <ConceptPage key="equation" topic={topic} lesson={lesson('c-mm-equation')} />,
  'study-menu': <Menu key="menu" activities={activities} own={[mine]} due={3} begin={nothing} />,
  'study-mix': mixer('mine', mine.styles),
  'study-mix-recognise': mixer('new', { 'which-one': 5 }),
  'study-few': <Page key="few" title="Too few items"><FitMessage fit={{ count: 0, needed: 10, advice: fewer }} use={nothing} /><FitMessage fit={{ count: 3, needed: 10, advice: fewer.slice(0, 1) }} use={nothing} /></Page>,
  'study-reports': <Page key="reports" title="Settings"><ReportList reports={reports} remove={nothing} save={nothing} /></Page>,
  'study-card': step('flashcard/c-competitive/explain', 0),
  'study-card-open': step('flashcard/c-competitive/explain', 0, { given: null, confidence: 'unsure', correct: null }),
  'study-which': step('which-one/c-competitive/double_reciprocal_lines_cross', 0),
  'study-which-wrong': step('which-one/c-competitive/double_reciprocal_lines_cross', 0, { given: 'c-uncompetitive', confidence: 'confident', correct: false }),
  'study-question': step('flip/q-plot-pattern/choose', 0),
  'study-passage': step(inPassage.key, 0),
  'study-choose': step('flip/q-binding-mode/choose', 1, { given: 'B', confidence: 'unsure', correct: false }),
  'study-edit': step('flip/q-binding-mode/edit', 3),
  'study-edit-right': step('flip/q-binding-mode/edit', 3, { given: { apparent_Km: 'decreases', apparent_Vmax: 'decreases' }, confidence: 'confident', correct: true }),
  'study-between': <Between key="between" answers={answers.slice(1, 2)} reviews={reviews} now={NOW} progress={{ value: 3, max: 10, text: '3 of up to 10' }} next={nothing} stop={nothing} />,
  'study-end': <End key="end" answers={answers} reviews={reviews} now={NOW} done={3} more={nothing} back={nothing} />,
  'study-nothing': <End key="nothing" answers={[]} reviews={reviews} now={NOW} done={0} more={null} back={nothing} advice={<Loosen advice={fewer} use={nothing} />} />,
  'study-history': <Page key="history" title="Past answers" summary="As they were on screen when you answered."><AttemptList list={attempts} /></Page>,
};
