// An invented pack for behavior tests, so that new or changed content cannot break them.
// It has one of everything that screens and activities treat differently. To change it, edit trial/ and convert:
// node tools/content.mjs convert src/modules/mcat/testing/trial invented "Invented" src/modules/mcat/testing/packs
import type { PackFile, Source, TopicFile } from '../pack';

export const packs = import.meta.glob<PackFile>('./packs/*/pack.json', { eager: true, import: 'default' });
export const topicFiles = import.meta.glob<TopicFile>('./packs/*/topics/*.json', { import: 'default' });
export const sourceFiles = import.meta.glob<Source[]>('./packs/*/sources.json', { import: 'default' });
export const figureFiles: Record<string, string> = {};
