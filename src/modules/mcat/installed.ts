// The content packs in the app. Behavior tests put the invented pack of testing/installed.ts in their place.
import type { PackFile, Source, TopicFile } from './pack';

export const packs = import.meta.glob<PackFile>('/content/*/pack.json', { eager: true, import: 'default' });
export const topicFiles = import.meta.glob<TopicFile>('/content/*/topics/*.json', { import: 'default' });
export const sourceFiles = import.meta.glob<Source[]>('/content/*/sources.json', { import: 'default' });
export const figureFiles = import.meta.glob<string>('/content/*/figures/*', { eager: true, query: '?url', import: 'default' });
