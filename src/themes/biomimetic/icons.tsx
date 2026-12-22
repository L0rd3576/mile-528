import type { Style } from '../style';

const cell = 'M8.2 1.2c3.6-.2 6.4 2.5 6.6 6.2.2 4-2.7 7.2-6.5 7.4C4.3 15 1.4 12.2 1.2 8.5 1 4.7 4.2 1.4 8.2 1.2Z';

/** The mark sits inside a small cell. */
export const icons: Style['icons'] = {
  right: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d={cell} /><path d="M4.8 8.4c1 .6 1.6 1.3 2.1 2.3.9-2.4 2.2-4.1 4.4-5.4" strokeWidth="1.8" />
    </svg>
  ),
  wrong: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeLinecap="round">
      <path d={cell} /><path d="M5.3 5.3c1.7 1.5 3.6 3.3 5.4 5.4M10.7 5.3c-1.6 1.7-3.4 3.5-5.4 5.4" strokeWidth="1.8" />
    </svg>
  ),
};
