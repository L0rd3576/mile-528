// Reads the content packs in `content/`. The short lists in each pack.json are in memory; a topic's text is read when it is opened.
import outline from '../../../docs/mcat-outline.json';
import type { Concept, ConceptType, Group, PackFile, Passage, Question, Source, TopicFile } from './pack';

const packs = import.meta.glob<PackFile>('/content/*/pack.json', { eager: true, import: 'default' });
const topicFiles = import.meta.glob<TopicFile>('/content/*/topics/*.json', { import: 'default' });
const sourceFiles = import.meta.glob<Source[]>('/content/*/sources.json', { import: 'default' });
const figureFiles = import.meta.glob<string>('/content/*/figures/*', { eager: true, query: '?url', import: 'default' });

export { outline };
export const categories = outline.sections.flatMap((s) => s.concepts.flatMap((c) => c.categories));

type Listed = { id: string; title: string; type: ConceptType; topic: string };
export type TopicEntry = { id: string; name: string; category: string; concepts: Listed[] };

/** The topics with something approved for teaching. A topic spread over several packs is one entry. */
export function readable(all: PackFile[]): TopicEntry[] {
  const topics = new Map<string, TopicEntry>();
  for (const { id, name, category, concepts } of all.flatMap((p) => p.topics)) {
    const taught = concepts.filter((c) => c.uses.includes('teach')).map((c) => ({ id: c.id, title: c.title, type: c.type, topic: id }));
    if (!taught.length) continue;
    const entry = topics.get(id) ?? { id, name, category, concepts: [] };
    entry.concepts.push(...taught);
    topics.set(id, entry);
  }
  return [...topics.values()];
}

export type Cited = Omit<Concept['evidence'][number], 'source'> & { source: Source };
export type Figure = { id: string; url: string; alt: string; caption?: string; source?: Source };
export type Lesson = Omit<Concept, 'evidence'> & { evidence: Cited[]; figures: Figure[] };
export type Topic = { entry: TopicEntry; lessons: Lesson[]; groups: Group[] };

/** One pack's share of a topic. `figureUrl` finds an image file of that pack. */
export type Part = { file: TopicFile; sources: Source[]; figureUrl: (file: string) => string };

const figuresOf = ({ file, sources, figureUrl }: Part): Figure[] => file.figures.map((f) => ({
  id: f.id, url: figureUrl(f.file), alt: f.alt, caption: f.caption, source: sources.find((s) => s.id === f.source),
}));

/** What the reader shows of a topic: only what is approved for teaching, linked only to what is too. */
export function forReading(entry: TopicEntry, parts: Part[], taught: Set<string>): Topic {
  const known = (ids: string[]) => ids.filter((id) => taught.has(id));
  const lessons = parts.flatMap((part) => {
    const { file, sources } = part;
    const source = (id: string) => sources.find((s) => s.id === id)!;
    const figures = figuresOf(part);
    return file.concepts.filter((c) => taught.has(c.id)).map((c): Lesson => ({
      ...c,
      needs: known(c.needs), partOf: known(c.partOf), confusedWith: known(c.confusedWith),
      switches: c.switches.filter((s) => taught.has(s.then)),
      evidence: c.evidence.map((e) => ({ ...e, source: source(e.source) })),
      figures,
    }));
  });
  const groups = parts.flatMap((p) => p.file.groups).map((g) => ({ ...g, members: known(g.members) })).filter((g) => g.members.length > 1);
  return { entry, lessons, groups };
}

export type StudyQuestion = Omit<Question, 'passage'> & { passage?: Passage; figures: Figure[] };
export type StudyTopic = Topic & { questions: StudyQuestion[] };

/** What activities can use: what the reader shows, and the approved questions about only that. */
export function forStudy(entry: TopicEntry, parts: Part[], taught: Set<string>): StudyTopic {
  const questions = parts.flatMap((part) => part.file.questions.flatMap((q): StudyQuestion[] => {
    const passage = part.file.passages.find((p) => p.id === q.passage);
    const ready = q.uses.includes('practice question') && q.tests.every((id) => taught.has(id)) && (!q.passage || passage?.uses.includes('passage'));
    return ready ? [{ ...q, passage, figures: figuresOf(part) }] : [];
  }));
  return { ...forReading(entry, parts, taught), questions };
}

export const topics = readable(Object.values(packs));
const listed = new Map(topics.flatMap((t) => t.concepts.map((c) => [c.id, c])));
/** A concept the reader can show, from any topic. */
export const findConcept = (id: string) => listed.get(id);

/** Reads a topic from every pack that has a part of it. */
export async function loadTopic(entry: TopicEntry): Promise<StudyTopic> {
  const folders = Object.keys(packs).map((file) => file.replace(/\/pack\.json$/, ''));
  const parts = await Promise.all(folders.map(async (folder): Promise<Part[]> => {
    const read = topicFiles[`${folder}/topics/${entry.id}.json`];
    if (!read) return [];
    const [file, sources] = await Promise.all([read(), sourceFiles[`${folder}/sources.json`]!()]);
    return [{ file, sources, figureUrl: (name) => figureFiles[`${folder}/figures/${name}`] ?? '' }];
  }));
  return forStudy(entry, parts.flat(), new Set(listed.keys()));
}
