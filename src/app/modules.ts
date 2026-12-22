import type { DatedGroup, ListedModule, Module } from '../core/module';

/** The modules in the app, by folder name, in the order they are shown. */
const LISTED: string[] = [
  'experiences',
  'timeline',
  'mcat',
];

const found = import.meta.glob<{ default: Module }>('../modules/*/index.tsx', { eager: true });

export const modules: ListedModule[] = LISTED.map((id) => {
  const file = found[`../modules/${id}/index.tsx`];
  if (!file) throw new Error(`src/modules/${id}/index.tsx is missing`);
  return { ...file.default, id };
});

/** What every module offers the timeline. Modules never import each other, so the app passes this on. */
export const dated = async (): Promise<DatedGroup[]> => {
  const groups = await Promise.all(modules.map(async (m) => ({ name: m.name, items: (await m.dated?.()) ?? [] })));
  return groups.filter((g) => g.items.length);
};
