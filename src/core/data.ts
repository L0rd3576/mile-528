// The only way the interface reaches saved data. The work is done in src-tauri/data.
import { invoke } from '@tauri-apps/api/core';

/** `madeAt` is UTC. */
export type BackupFile = { name: string; madeAt: string; kind: 'daily' | 'before-update' | 'before-restore' };

export type DataStatus = {
  /** Why the data could not be opened. Nothing can be read or saved while this is set. */
  problem: string | null;
  backupProblem: string | null;
  backupFolder: string;
  /** Newest first. */
  backups: BackupFile[];
};

export const dataStatus = () => invoke<DataStatus>('data_status');

/** Asks where to save. False if the user cancels. */
export const exportData = (name: string) => invoke<boolean>('export_data', { name });

/** Replaces all data. Without a backup name it asks for a file, and gives false if the user cancels. */
export const restoreData = (backup?: string) => invoke<boolean>('restore_data', { backup });

type Value = string | number | boolean | null;

/** What the database adds to every record. Dates are UTC. */
export type Saved<T> = T & { id: string; created_at: string; updated_at: string; deleted_at: string | null };

/** The records of one table. `T` describes its own columns; true and false come back as 1 and 0. */
export const records = <T extends Record<string, Value>>(table: string) => ({
  /** Everything not deleted, oldest first. */
  list: () => invoke<Saved<T>[]>('list_records', { table }),
  /** Adds a record, or changes the given fields of the one with this id. Saving a deleted record brings it back. */
  save: (fields: Partial<T> & { id?: string }) => invoke<Saved<T>>('save_record', { table, fields }),
  /** Can be undone with `save({ id })`. */
  remove: (id: string) => invoke<void>('remove_record', { table, id }),
});
