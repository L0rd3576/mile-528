import { useEffect, useRef, type ComponentProps } from 'react';
import { Choices } from '../../../ui';

/** Calls `press` with each key, except while a field that needs the keys itself has the keyboard. */
export function useKeys(press: (key: string, e: KeyboardEvent) => void) {
  const latest = useRef(press);
  useEffect(() => { latest.current = press; });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const at = e.target as Element | null;
      if (at?.closest?.('select, textarea, input:not([type=radio])')) return;
      // A key held down must not run through several screens.
      if (e.repeat) return void (e.key === 'Enter' && e.preventDefault());
      latest.current(e.key, e);
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}

/** `Choices` that also take the letter of an answer as a key. */
export function Pick({ letters = 'ABCDEFGHIJ', ...props }: ComponentProps<typeof Choices>) {
  useKeys((key) => {
    const option = key.length === 1 ? props.options[letters.indexOf(key.toUpperCase())] : undefined;
    if (option && !props.disabled) props.onChange(option.value);
  });
  return <Choices letters={letters} {...props} />;
}

/** Marks the right answer and the user's, once checked. */
export const marked = <T extends { value: string }>(options: T[], right: string, given: string | null, checked: boolean) => options.map((o) => {
  if (!checked) return o;
  if (o.value === right) return { ...o, tone: 'good' as const, note: given === right ? 'Correct, your answer' : 'Correct answer' };
  return o.value === given ? { ...o, tone: 'bad' as const, note: 'Your answer' } : o;
});
