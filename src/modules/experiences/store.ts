import { useCallback, useEffect, useState } from 'react';
import { records, saveAll, type Change } from '../../core/data';
import { dropDrafts } from '../../core/drafts';
import { dated, type ExperienceFields, type HoursFields, type Log, type PeriodFields } from './log';

type Fields = { experiences: ExperienceFields; periods: PeriodFields; hours: HoursFields };
type Table = keyof Fields;

export const tables = {
  experiences: records<ExperienceFields>('experiences'),
  periods: records<PeriodFields>('experience_periods'),
  hours: records<HoursFields>('experience_hours'),
};

export type Actions = {
  /** Adds or changes one record and gives its id. */
  save: <T extends Table>(table: T, fields: Partial<Fields[T]> & { id?: string }) => Promise<string>;
  /** Adds or changes several records, made with `tables`. Either all of them are saved or none. */
  saveAll: (changes: Change[]) => Promise<void>;
  /** Deletes one record and offers to undo it. `what` names it for the user. */
  remove: (table: Table, id: string, what: string) => Promise<void>;
};

export const hasData = async () => (await tables.experiences.list()).length > 0;

/** Deleting an experience leaves its dates and hours alone, so undo brings them back. Until then they do not count. */
async function readLog(): Promise<Log> {
  const [experiences, periods, hours] = await Promise.all([tables.experiences.list(), tables.periods.list(), tables.hours.list()]);
  const kept = new Set(experiences.map((e) => e.id));
  const belongs = (r: PeriodFields) => kept.has(r.experience_id);
  return { experiences, periods: periods.filter(belongs), hours: hours.filter(belongs) };
}

export const readDated = async () => dated(await readLog());

export function useLog() {
  const [log, setLog] = useState<Log | null>(null);
  const [error, setError] = useState('');
  const [removed, setRemoved] = useState<{ table: Table; id: string; what: string } | null>(null);

  const load = useCallback(() => readLog().then((l) => { setLog(l); setError(''); }, (e) => setError(String(e))), []);
  useEffect(() => { void load(); }, [load]);

  const save: Actions['save'] = async (table, fields) => {
    const { id } = await tables[table].save(fields as never);
    setRemoved(null);
    await load();
    return id;
  };
  const saveSeveral: Actions['saveAll'] = async (changes) => {
    await saveAll(changes);
    setRemoved(null);
    await load();
  };
  const remove: Actions['remove'] = async (table, id, what) => {
    await tables[table].remove(id);
    dropDrafts(id);
    setRemoved({ table, id, what });
    await load();
  };
  const undo = async () => {
    if (removed) await save(removed.table, { id: removed.id });
  };
  return { log, error, load, removed, undo, actions: { save, saveAll: saveSeveral, remove } };
}
