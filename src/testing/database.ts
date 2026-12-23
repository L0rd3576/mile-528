// The database for screen tests: the real migrations in Node's own SQLite, with the rules of src-tauri/data/src/records.rs
// and the queries of src-tauri/queries.
// Only tests import this.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export type Row = Record<string, string | number | null> & { id: string };
type Fields = Record<string, unknown>;
type Action = 'list' | 'save' | 'remove';

const MIGRATIONS = 'src-tauri/migrations';
const STAMPS = ['created_at', 'updated_at', 'deleted_at'];

export function testDatabase() {
  const sql = new DatabaseSync(':memory:', { enableForeignKeyConstraints: true });
  for (const file of readdirSync(MIGRATIONS).sort()) sql.exec(readFileSync(`${MIGRATIONS}/${file}`, 'utf8'));
  let last = 0;
  // Follows the test's clock. The counter keeps the order of records made in the same instant.
  const stamp = () => new Date(Date.now() + ++last).toISOString();

  const rows = (table: string, where = 'deleted_at IS NULL') => {
    const names = (sql.prepare('SELECT name FROM pragma_table_info(?)').all(table) as { name: string }[]).map((c) => c.name);
    if (!['id', ...STAMPS].every((n) => names.includes(n))) throw new Error(`there is no record table "${table}"`);
    return { names, all: sql.prepare(`SELECT * FROM "${table}" WHERE ${where} ORDER BY created_at, id`).all() as Row[] };
  };
  const newId = () => `id-${String(++last).padStart(6, '0')}`;

  const save = (table: string, { id: given, ...fields }: Fields): Row => {
    const { names, all } = rows(table, 'true');
    const id = given === undefined || given === null ? newId() : given;
    if (typeof id !== 'string' || !id) throw new Error('an id must be text');
    // What JSON leaves out on the way to the real database.
    const keys = Object.keys(fields).filter((k) => fields[k] !== undefined);
    const values = keys.map((key) => {
      if (STAMPS.includes(key) || !names.includes(key)) throw new Error(`"${key}" cannot be saved in "${table}"`);
      const value = fields[key];
      if (value === null || typeof value === 'string') return value;
      if (typeof value === 'boolean') return BigInt(value);
      if (typeof value === 'number') return Number.isInteger(value) ? BigInt(value) : value;
      throw new Error(`"${key}" must be text or a number`);
    });
    const now = stamp();
    if (all.some((r) => r.id === id)) {
      sql.prepare(`UPDATE "${table}" SET ${keys.map((k) => `"${k}" = ?, `).join('')}updated_at = ?, deleted_at = NULL WHERE id = ?`).run(...values, now, id);
    } else {
      sql.prepare(`INSERT INTO "${table}" (id, created_at, updated_at${keys.map((k) => `, "${k}"`).join('')}) VALUES (?, ?, ?${', ?'.repeat(keys.length)})`)
        .run(id, now, now, ...values);
    }
    return rows(table, 'true').all.find((r) => r.id === id)!;
  };

  const db = {
    /** Makes the disk full for some actions. When several records are saved at once, it is asked about each. */
    failing: (() => false) as (action: Action, table: string) => boolean,
    /** What is saved and not deleted. */
    live: (table: string) => rows(table).all,
    save,
    /** Answers the app's data commands, and throws text like the app. */
    answer(cmd: string, args: unknown): unknown {
      const { table = '', fields = {}, id = '', changes = [], name = '', args: values = {} } = (args ?? {}) as { table?: string; fields?: Fields; id?: string; changes?: { table: string; fields: Fields }[]; name?: string; args?: Record<string, string | number | null> };
      const check = (action: Action, name: string) => { if (db.failing(action, name)) throw new Error('The disk is full.'); };
      try {
        switch (cmd) {
          case 'new_id': return newId();
          case 'list_records': check('list', table); return rows(table).all.map((r) => ({ ...r }));
          case 'query_records': check('list', name); return sql.prepare(readFileSync(`src-tauri/queries/${name}.sql`, 'utf8')).all(values).map((r) => ({ ...r }));
          case 'save_record': check('save', table); return save(table, fields);
          case 'save_records':
            sql.exec('BEGIN');
            try {
              const saved = changes.map((c) => { check('save', c.table); return save(c.table, c.fields); });
              sql.exec('COMMIT');
              return saved;
            } catch (e) {
              sql.exec('ROLLBACK');
              throw e;
            }
          case 'remove_record': {
            check('remove', table);
            const now = stamp();
            if (!sql.prepare(`UPDATE "${table}" SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`).run(now, now, id).changes) {
              throw new Error('that record does not exist or is already deleted');
            }
            return null;
          }
          default: return undefined;
        }
      } catch (e) {
        // The app's commands fail with plain text.
        throw e instanceof Error ? e.message : e;
      }
    },
  };
  return db;
}
