import type { ComponentType } from 'react';

/**
 * What a module's `src/modules/<id>/index.tsx` exports by default. The folder name is its id and the start of its addresses.
 * To add it to the app, list the id in `src/app/modules.ts`. Its tables go in `src-tauri/migrations`.
 */
export type Module = {
  /** Shown in the navigation. */
  name: string;
  /** Every screen of the module. `path` is the address after the module's id. */
  Page: ComponentType<{ path: string[] }>;
  /** Shown on home once the module has data. Each one is made of `Section`s. */
  cards?: ComponentType[];
  /** Shown on the settings screen, as a `Section`. */
  Settings?: ComponentType;
  /** What home suggests while nothing has been entered anywhere. The button opens the module. */
  start: { title: string; text: string; action: string };
  hasData: () => Promise<boolean>;
};

export type ListedModule = Module & { id: string };
