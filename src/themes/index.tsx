import { useInsertionEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Guard } from '../ui/layout';
import './base/fonts.css';
import './base/tokens.css';
import './base/effects.css';
import { StyleContext, type Effects, type Style } from './style';

// Every folder with a style file is a style. There is no list to update.
const found = import.meta.glob<{ default: Style }>('./*/style.ts', { eager: true });

export const styles = Object.entries(found)
  .map(([file, { default: style }]) => ({ ...style, id: file.split('/')[1] ?? '' }))
  .sort((a, b) => Number(!!a.draft) - Number(!!b.draft) || a.name.localeCompare(b.name));

export function systemStyle(scheme: Style['scheme']) {
  const style = styles.find((s) => s.systemDefault && s.scheme === scheme) ?? styles[0];
  if (!style) throw new Error('src/themes has no style folders');
  return style;
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', changed);
      return () => media.removeEventListener('change', changed);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Styles the page and everything inside. Without an id it follows the computer's light or dark setting. */
export function StyleRoot({ id, effects = 'full', children }: { id?: string; effects?: Effects; children: ReactNode }) {
  const dark = useMedia('(prefers-color-scheme: dark)');
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const [quiet, setQuiet] = useState(0);
  const style = styles.find((s) => s.id === id) ?? systemStyle(dark ? 'dark' : 'light');
  const level = effects === 'full' && (reduced || quiet > 0) ? 'calm' : effects;

  // Runs before fields take focus. Otherwise a focused field scrolls to where it was without styles.
  useInsertionEffect(() => {
    const root = document.documentElement;
    root.dataset.style = style.id;
    root.dataset.effects = level;
    root.style.colorScheme = style.scheme;
  }, [style, level]);

  const current = useMemo(() => ({ style, setQuiet }), [style]);
  const { Scene } = style;
  return (
    <StyleContext value={current}>
      {/* A background that cannot be drawn is left out. */}
      {Scene && level !== 'off' && <Guard at={style.id} instead={() => null}><div className="st-scene" aria-hidden="true"><Scene moving={level === 'full'} /></div></Guard>}
      {children}
    </StyleContext>
  );
}
