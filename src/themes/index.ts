import './fonts.css';
import './plain.css';

export type Mode = 'light' | 'dark';

/** Restyles the whole page. Components only read tokens, so nothing else has to change. */
export function applyTheme(theme: string, mode: Mode) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.mode = mode;
}

/** Applies a theme in the light or dark mode the computer is set to, and follows later changes. */
export function followSystemMode(theme: string) {
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => applyTheme(theme, dark.matches ? 'dark' : 'light');
  apply();
  dark.addEventListener('change', apply);
}
