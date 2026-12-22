// Settings are read once before the first screen, so every screen can use them without waiting.
import { useSyncExternalStore } from 'react';
import { records } from './data';

const table = records<{ value: string }>('settings');
let values: Record<string, unknown> = {};
let lastSave: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

const read = () => values;
const subscribe = (changed: () => void) => {
  listeners.add(changed);
  return () => listeners.delete(changed);
};
function change(next: Record<string, unknown>) {
  values = next;
  listeners.forEach((changed) => changed());
}

/** Reads every setting again. Needed at the start and after a restore. */
export async function loadSettings() {
  change(Object.fromEntries((await table.list()).map((r) => [r.id, JSON.parse(r.value)])));
}

/**
 * A saved setting and how to change it. A module's settings start with its id, such as "mcat.examOn".
 * A change shows at once; its promise fails if it could not be saved.
 */
export function useSetting<T>(id: string, fallback: T): [T, (value: T) => Promise<void>] {
  const all = useSyncExternalStore(subscribe, read, read);
  const save = async (value: T) => {
    change({ ...values, [id]: value });
    // One at a time, or two quick changes could be saved in the wrong order.
    const saving = lastSave.catch(() => {}).then(() => table.save({ id, value: JSON.stringify(value) }));
    lastSave = saving;
    await saving;
  };
  return [id in all ? (all[id] as T) : fallback, save];
}
