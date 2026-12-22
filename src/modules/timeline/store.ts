import { useCallback, useEffect, useState } from 'react';
import { records } from '../../core/data';
import { dropDrafts } from '../../core/drafts';
import type { Event, EventFields, Milestone, Plan, PlanFields } from './plan';

const plans = records<PlanFields>('timeline_plans');
const events = records<EventFields>('timeline_events');
/** There is one plan, so it always has this id. */
const PLAN = 'plan';

export type Data = { plan: Plan | null; events: Event[] };
export type Actions = {
  savePlan: (fields: PlanFields) => Promise<void>;
  /** With the id of a suggestion, it takes that suggestion's place. */
  saveEvent: (fields: Omit<EventFields, 'hidden'> & { id?: string }) => Promise<void>;
  remove: (m: Milestone) => Promise<void>;
  /** Drops the user's changes to a suggestion. */
  reset: (m: Milestone) => Promise<void>;
  bringBack: (e: Event) => Promise<void>;
};

export const hasData = async () => (await plans.list()).length > 0;

export function useTimeline() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  /** The last thing removed or reset, and how to take that back. */
  const [last, setLast] = useState<{ title: string; undo: () => Promise<unknown> } | null>(null);

  const load = useCallback(
    () => Promise.all([plans.list(), events.list()]).then(([p, e]) => { setData({ plan: p.find((x) => x.id === PLAN) ?? null, events: e }); setError(''); }, (e) => setError(String(e))),
    [],
  );
  useEffect(() => { void load(); }, [load]);

  /** With the id of what is taken away, its half-filled form goes too. */
  const run = async (work: Promise<unknown>, undo: typeof last = null, gone?: string) => {
    await work;
    if (gone) dropDrafts(gone);
    setLast(undo);
    await load();
  };
  const actions: Actions = {
    savePlan: (fields) => run(plans.save({ id: PLAN, ...fields })),
    saveEvent: (fields) => run(events.save({ ...fields, hidden: 0 })),
    remove: ({ id, kind, title, basis }) => {
      const done = `Removed ${title}`;
      if (basis === 'own') return run(events.remove(id), { title: done, undo: () => events.save({ id }) }, id);
      if (basis === 'changed') return run(events.save({ id, hidden: 1 }), { title: done, undo: () => events.save({ id, hidden: 0 }) }, id);
      // Nothing of it was saved so far. Without dates, it is worked out again if it comes back.
      return run(events.save({ id, kind, title, start_on: null, end_on: null, note: null, hidden: 1 }), { title: done, undo: () => events.remove(id) }, id);
    },
    reset: ({ id, title }) => run(events.remove(id), { title: `Your changes to ${title} are gone`, undo: () => events.save({ id }) }, id),
    bringBack: ({ id, start_on }) => run(start_on ? events.save({ id, hidden: 0 }) : events.remove(id)),
  };
  const undo = async () => { if (last) await run(last.undo()); };
  return { data, error, load, last, undo, actions };
}
