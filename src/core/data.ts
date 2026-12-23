// The only way the interface reaches saved data. The work is done in src-tauri/data.
import { invoke } from '@tauri-apps/api/core';

/** `madeAt` is UTC. */
export type BackupFile = { name: string; madeAt: string; kind: 'daily' | 'latest' | 'before-update' | 'before-restore' };

export type DataStatus = {
  /** Why the data could not be opened. Nothing can be read or saved while this is set. */
  problem: string | null;
  backupProblem: string | null;
  backupFolder: string;
  /** Newest first. */
  backups: BackupFile[];
  /** The newest backup with entries in it, when the app has none. */
  offer: BackupFile | null;
};

/** `folder` is null when none was chosen. */
export type SecondFolder = { folder: string | null; problem: string | null };

export const dataStatus = () => invoke<DataStatus>('data_status');

/** Asks where to save. False if the user cancels. */
export const exportData = (name: string) => invoke<boolean>('export_data', { name });

/** Saves a JSON file where the user chooses. False if the user cancels. */
export const exportText = (name: string, text: string) => invoke<boolean>('export_text', { name, text });

/** Replaces all data. Without a backup name it asks for a file, and gives false if the user cancels. */
export const restoreData = (backup?: string) => invoke<boolean>('restore_data', { backup });

/** Copies any missing backups to the second folder, then says how it went. Can be slow. */
export const secondFolder = () => invoke<SecondFolder>('second_folder');

/** Null if the user cancels. */
export const chooseSecondFolder = () => invoke<SecondFolder | null>('choose_second_folder');

/** Copies already made stay. */
export const stopSecondFolder = () => invoke<SecondFolder>('stop_second_folder');

/** The window is hidden until this is called. The background is a six-digit hex color. */
export const showWindow = (background: string) => invoke<void>('show_window', { background });

/** The names of forms with unsaved entries. Closing the window asks first while there are any. */
export const reportUnsaved = (names: string[]) => invoke<void>('set_unsaved', { names });

type Value = string | number | boolean | null;

/** What the database adds to every record. Dates are UTC. */
export type Saved<T> = T & { id: string; created_at: string; updated_at: string; deleted_at: string | null };

/** The records of one table. `T` describes its own columns; true and false come back as 1 and 0. */
export const records = <T extends Record<string, Value>>(table: string) => ({
  /** Everything not deleted, oldest first. */
  list: () => invoke<Saved<T>[]>('list_records', { table }),
  /** Adds a record, or changes the given fields of the one with this id. Saving a deleted record brings it back. */
  save: (fields: Partial<T> & { id?: string }) => invoke<Saved<T>>('save_record', { table, fields }),
  /** The same as `save`, but for `saveAll`. */
  change: (fields: Partial<T> & { id?: string }): Change => ({ table, fields }),
  /** Can be undone with `save({ id })`. */
  remove: (id: string) => invoke<void>('remove_record', { table, id }),
});

/** Runs one of the queries in src-tauri/queries, for tables too large to list whole. */
export const query = <T>(name: string, args: Record<string, Value>) => invoke<T[]>('query_records', { name, args });

/** One record to save, made with `records(table).change(fields)`. */
export type Change = { table: string; fields: Record<string, Value | undefined> };

/** Saves several records of any tables, in order. Either all of them are saved or none. */
export const saveAll = (changes: Change[]) => invoke<Saved<Record<string, Value>>[]>('save_records', { changes });

/** An id for a new record, for when others saved together with it must point to it. */
export const newId = () => invoke<string>('new_id');
