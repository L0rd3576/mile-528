import { createContext, createElement, useContext, useLayoutEffect, type ComponentType, type ReactNode } from 'react';
import { baseIcons } from './base/icons';

/** Colors have no shared fallback, so every style sets all of them, as six-digit hex. */
export const COLORS = [
  'bg', 'control-bg', 'head', 'text', 'muted', 'line', 'control',
  'accent', 'accent-strong', 'accent-soft', 'on-accent',
  'good', 'good-soft', 'bad', 'bad-soft',
  'nav', 'nav-text', 'nav-muted', 'nav-current',
] as const;

/** full: everything moves. calm: scenes and animations hold still. off: no scene and no transitions either. */
export const EFFECTS = ['full', 'calm', 'off'] as const;
export type Effects = (typeof EFFECTS)[number];

export type IconName = keyof typeof baseIcons;

/** Screens a style may rearrange. Each screen adds its own entry, so styles never import screens. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ScreenData {}
export type Arrangement<K extends keyof ScreenData> = ComponentType<{ data: ScreenData[K] }>;
type Arrangements = { [K in keyof ScreenData]?: Arrangement<K> };

/** What a folder's `style.ts` exports. Looks that are plain CSS are imported by that file instead. */
export type Style = {
  name: string;
  scheme: 'light' | 'dark';
  /** Used while nobody has picked a style and the computer is set to this scheme. */
  systemDefault?: boolean;
  /** Only offered in the workbench. */
  draft?: boolean;
  /** Drawn behind everything. CSS animations stop by themselves; anything else must stop when `moving` is false. */
  Scene?: ComponentType<{ moving: boolean }>;
  icons?: Partial<Record<IconName, ReactNode>>;
  screens?: Arrangements;
};

type Current = { style?: Style; setQuiet: (change: (count: number) => number) => void };
export const StyleContext = createContext<Current>({ setQuiet: () => {} });

export function useIcon(name: IconName): ReactNode {
  return useContext(StyleContext).style?.icons?.[name] ?? baseIcons[name];
}

/** Shows a screen's data in the current style's arrangement, or in the screen's standard one. */
export function Arranged<K extends keyof ScreenData>({ screen, standard, data }: { screen: K; standard: Arrangement<K>; data: ScreenData[K] }) {
  const screens: Arrangements = useContext(StyleContext).style?.screens ?? {};
  return createElement((screens[screen] as Arrangement<K> | undefined) ?? standard, { data });
}

/** Holds the scene still while the calling screen is open. For reading and timed work. */
export function useQuiet() {
  const { setQuiet } = useContext(StyleContext);
  useLayoutEffect(() => {
    setQuiet((n) => n + 1);
    return () => setQuiet((n) => n - 1);
  }, [setQuiet]);
}
