import type { ListedModule, Module } from '../core/module';

/** The modules in the app, by folder name, in the order they are shown. */
const LISTED: string[] = [
  'experiences',
];

const found = import.meta.glob<{ default: Module }>('../modules/*/index.tsx', { eager: true });

export const modules: ListedModule[] = LISTED.map((id) => {
  const file = found[`../modules/${id}/index.tsx`];
  if (!file) throw new Error(`src/modules/${id}/index.tsx is missing`);
  return { ...file.default, id };
});
