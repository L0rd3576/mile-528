import { findConcept, forReading, topics } from '../modules/mcat/library';
import { Outline } from '../modules/mcat/Outline';
import type { Source, TopicFile } from '../modules/mcat/pack';
import { ConceptPage, TopicPage } from '../modules/mcat/Reader';

// The app reads a topic when it is opened. Samples need it at once.
const files = import.meta.glob<TopicFile>('/content/enzyme-kinetics/topics/*.json', { eager: true, import: 'default' });
const sources = import.meta.glob<Source[]>('/content/enzyme-kinetics/sources.json', { eager: true, import: 'default' });
const file = Object.values(files)[0]!;
const taught = new Set(file.concepts.map((c) => c.id).filter(findConcept));
const topic = forReading(topics.find((t) => t.id === file.id)!, [{ file, sources: Object.values(sources)[0]!, figureUrl: () => '' }], taught);
const lesson = (id: string) => topic.lessons.find((l) => l.id === id)!;

/** The app's own library screens, with the real content. */
export const LIBRARY = {
  library: <Outline key="outline" topics={topics} />,
  'library-topic': <TopicPage key="topic" topic={topic} />,
  'library-concept': <ConceptPage key="concept" topic={topic} lesson={lesson('c-competitive')} />,
  'library-equation': <ConceptPage key="equation" topic={topic} lesson={lesson('c-mm-equation')} />,
};
