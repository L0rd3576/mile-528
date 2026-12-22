import type { ComponentType } from 'react';
import type { Span } from './dates';

/** Something with dates that a module offers to the timeline. `text` says the dates as exactly as they are known. */
export type Dated = { id: string; title: string; text: string; href: string; spans: Span[] };
/** Everything one module offers. */
export type DatedGroup = { name: string; items: Dated[] };

/**
 * What a module's `src/modules/<id>/index.tsx` exports by default. The folder name is its id and the start of its addresses.
 * To add it to the app, list the id in `src/app/modules.ts`. Its tables go in `src-tauri/migrations`.
 */
export type Module = {
  /** Shown in the navigation. */
  name: string;
  /** Every screen of the module. `path` is the address after the module's id. `dated` reads what all modules offer the timeline. */
  Page: ComponentType<{ path: string[]; dated: () => Promise<DatedGroup[]> }>;
  /** Shown on home once the module has data. Each one is made of `Section`s. */
  cards?: ComponentType[];
  /** Shown on the settings screen, as a `Section`. */
  Settings?: ComponentType;
  /** What home suggests while nothing has been entered anywhere. The button opens the module. */
  start: { title: string; text: string; action: string };
  hasData: () => Promise<boolean>;
  /** What the timeline shows from this module. */
  dated?: () => Promise<Dated[]>;
};

export type ListedModule = Module & { id: string };
