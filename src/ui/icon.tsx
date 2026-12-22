import { useIcon } from '../themes/style';

/** A mark for good or bad. Always put it beside words that say the same thing. */
export function Icon({ tone }: { tone: 'good' | 'bad' }) {
  return <span className="ui-icon" aria-hidden="true">{useIcon(tone === 'good' ? 'right' : 'wrong')}</span>;
}
