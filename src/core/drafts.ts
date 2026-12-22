// What was typed in a form and not saved yet. It outlives the screen, so leaving a form and coming back loses nothing.
// It is kept in memory only. Closing the window asks first when there is any (src-tauri/src/lib.rs).
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { reportUnsaved } from './data';

type Values = Record<string, unknown>;
/** `base` is what the form showed before anything was typed. */
type Kept = { name: string; base: Values; values: Values };

const drafts = new Map<string, Kept>();
let reported = '[]';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The names of all forms with something unsaved, each once. */
export const unsavedNames = () => [...new Set([...drafts.values()].map((d) => d.name))];
export const hasDraft = (key: string) => drafts.has(key);

function report() {
  const names = unsavedNames();
  if (same(names, JSON.parse(reported))) return;
  reported = JSON.stringify(names);
  // If this fails, closing does not ask. Nothing else depends on it.
  reportUnsaved(names).catch(() => {});
}

/** Forgets the drafts with this id in their key, or all of them. Needed when what they belong to is deleted or replaced. */
export function dropDrafts(id?: string) {
  for (const key of [...drafts.keys()]) if (id === undefined || key.split('/').includes(id)) drafts.delete(key);
  report();
}

/**
 * The fields of a form. Call `clear` once they are saved or cancelled.
 * `key` is the form's own place, such as "experiences/<id>/hours/new", and `name` is how the user knows it.
 * With `editing`, fields nobody typed in follow the saved record. Otherwise they stay as they were when the form was first filled in.
 */
export function useDraft<T extends Values>(key: string, name: string, initial: T, editing = false) {
  const [{ base, start, restored }] = useState(() => {
    const kept = drafts.get(key) as { base: T; values: T } | undefined;
    if (!kept) return { base: initial, start: initial, restored: false };
    if (!editing) return { base: kept.base, start: kept.values, restored: true };
    const typed = Object.entries(kept.values).filter(([k, v]) => !same(v, kept.base[k]));
    return { base: initial, start: { ...initial, ...Object.fromEntries(typed) } as T, restored: true };
  });
  const [values, setValues] = useState(start);
  // Two changes in one event must both count, and `values` only changes after it.
  const latest = useRef(start);

  const set = (changes: Partial<T>) => {
    const next = latest.current = { ...latest.current, ...changes };
    setValues(next);
    if (same(next, base)) drafts.delete(key);
    else drafts.set(key, { name, base, values: next });
    report();
  };
  const clear = () => {
    drafts.delete(key);
    report();
  };
  return { values, set, clear, restored };
}

/** How long typing has to pause before it is saved. */
const PAUSE = 500;

/**
 * One text that saves itself: when typing pauses, when the screen closes, and when `flush` is called.
 * Until it is saved it is a draft, so a failed save loses nothing. `saved` is only read at first.
 */
export function useAutosave(key: string, name: string, saved: string, save: (text: string) => Promise<unknown>) {
  const { values: { text }, set, clear } = useDraft(key, name, { text: saved }, true);
  const [stored, setStored] = useState(saved);
  const [error, setError] = useState('');
  const now = useRef({ typed: text, stored: saved });
  // One save at a time, so an older text can never land on a newer one.
  const queue = useRef(Promise.resolve(true));

  /** Saves what is typed now. False if that failed, with the reason in `error`. */
  const flush = () => {
    queue.current = queue.current.then(async () => {
      const { typed } = now.current;
      if (typed === now.current.stored) return true;
      try {
        await save(typed);
      } catch (reason) {
        setError(String(reason));
        return false;
      }
      now.current.stored = typed;
      setStored(typed);
      setError('');
      if (now.current.typed === typed) clear();
      return true;
    });
    return queue.current;
  };
  const latestFlush = useEffectEvent(flush);
  useEffect(() => {
    const timer = setTimeout(() => void latestFlush(), PAUSE);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => () => void latestFlush(), []);

  const type = (typed: string) => {
    now.current.typed = typed;
    set({ text: typed });
  };
  return { text, type, flush, error, saved: text === stored };
}
