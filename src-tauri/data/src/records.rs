//! Reading and writing records. Ids, dates and soft deletes are handled here so no module can forget them.
use crate::{text, Result};
use rusqlite::{params_from_iter, types::Value as Sql, types::ValueRef, Connection, OptionalExtension, Row};
use serde::Deserialize;
use serde_json::{Map, Value};

pub type Record = Map<String, Value>;

/// One record to save, in any table.
#[derive(Deserialize)]
pub struct Change {
    pub table: String,
    pub fields: Record,
}

/// Set by this file only.
const STAMPS: [&str; 3] = ["created_at", "updated_at", "deleted_at"];
/// UTC with milliseconds.
pub(crate) const NOW: &str = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

/// Table and column names go into SQL as text, so only names found in the database are ever used.
fn columns(conn: &Connection, table: &str) -> Result<Vec<String>> {
    let mut s = conn.prepare("SELECT name FROM pragma_table_info(?1)").map_err(text)?;
    let names: Vec<String> = s.query_map([table], |r| r.get(0)).and_then(Iterator::collect).map_err(text)?;
    let has = |name: &str| names.iter().any(|n| n == name);
    if has("id") && STAMPS.iter().all(|s| has(s)) {
        Ok(names)
    } else {
        Err(format!("there is no record table \"{table}\""))
    }
}

pub(crate) fn to_sql(name: &str, value: Value) -> Result<Sql> {
    Ok(match value {
        Value::Null => Sql::Null,
        Value::Bool(b) => Sql::Integer(b.into()),
        Value::Number(n) => match n.as_i64() {
            Some(i) => Sql::Integer(i),
            None => Sql::Real(n.as_f64().ok_or("number out of range")?),
        },
        Value::String(s) => Sql::Text(s),
        Value::Array(_) | Value::Object(_) => return Err(format!("\"{name}\" must be text or a number")),
    })
}

pub(crate) fn to_record(row: &Row, names: &[String]) -> rusqlite::Result<Record> {
    let mut record = Record::new();
    for name in names {
        let value = match row.get_ref(name.as_str())? {
            ValueRef::Null => Value::Null,
            ValueRef::Integer(i) => i.into(),
            ValueRef::Real(f) => f.into(),
            ValueRef::Text(t) => String::from_utf8_lossy(t).into(),
            ValueRef::Blob(_) => return Err(rusqlite::Error::InvalidColumnName(format!("{name} holds binary data"))),
        };
        record.insert(name.clone(), value);
    }
    Ok(record)
}

/// Ids made later sort later.
pub fn new_id() -> String {
    uuid::Uuid::now_v7().to_string()
}

/// Every record that is not deleted, oldest first.
pub fn list(conn: &Connection, table: &str) -> Result<Vec<Record>> {
    let names = columns(conn, table)?;
    let sql = format!("SELECT * FROM \"{table}\" WHERE deleted_at IS NULL ORDER BY created_at, id");
    let mut s = conn.prepare(&sql).map_err(text)?;
    let rows = s.query_map([], |r| to_record(r, &names)).map_err(text)?;
    rows.collect::<rusqlite::Result<_>>().map_err(text)
}

/// Adds a record, or changes only the given fields of the one with this id. Saving a deleted record brings it back.
pub fn save(conn: &Connection, table: &str, mut fields: Record) -> Result<Record> {
    let names = columns(conn, table)?;
    let id = match fields.remove("id") {
        None | Some(Value::Null) => new_id(),
        Some(Value::String(s)) if !s.is_empty() => s,
        Some(_) => return Err("an id must be text".into()),
    };
    let mut keys = Vec::new();
    let mut values = vec![Sql::Text(id.clone())];
    for (key, value) in fields {
        if STAMPS.contains(&key.as_str()) || !names.contains(&key) {
            return Err(format!("\"{key}\" cannot be saved in \"{table}\""));
        }
        values.push(to_sql(&key, value)?);
        keys.push(key);
    }
    let exists = conn
        .query_row(&format!("SELECT 1 FROM \"{table}\" WHERE id = ?1"), [&id], |_| Ok(()))
        .optional()
        .map_err(text)?
        .is_some();
    let sql = if exists {
        let sets: String = keys.iter().enumerate().map(|(i, k)| format!("\"{k}\" = ?{}, ", i + 2)).collect();
        format!("UPDATE \"{table}\" SET {sets}updated_at = {NOW}, deleted_at = NULL WHERE id = ?1")
    } else {
        let into: String = keys.iter().map(|k| format!(", \"{k}\"")).collect();
        let marks: String = (0..keys.len()).map(|i| format!(", ?{}", i + 2)).collect();
        format!("INSERT INTO \"{table}\" (id, created_at, updated_at{into}) VALUES (?1, {NOW}, {NOW}{marks})")
    };
    conn.execute(&sql, params_from_iter(values)).map_err(text)?;
    conn.query_row(&format!("SELECT * FROM \"{table}\" WHERE id = ?1"), [&id], |r| to_record(r, &names)).map_err(text)
}

/// Saves several records in order, in one transaction: a failure leaves nothing of any of them behind.
pub fn save_all(conn: &Connection, changes: Vec<Change>) -> Result<Vec<Record>> {
    // Dropping it without a commit takes everything back.
    let all = conn.unchecked_transaction().map_err(text)?;
    let saved = changes.into_iter().map(|c| save(&all, &c.table, c.fields)).collect::<Result<_>>()?;
    all.commit().map_err(text)?;
    Ok(saved)
}

/// Marks a record deleted. The row stays, so it can be brought back and a later sync can pass the deletion on.
pub fn remove(conn: &Connection, table: &str, id: &str) -> Result<()> {
    columns(conn, table)?;
    let sql = format!("UPDATE \"{table}\" SET deleted_at = {NOW}, updated_at = {NOW} WHERE id = ?1 AND deleted_at IS NULL");
    match conn.execute(&sql, [id]).map_err(text)? {
        0 => Err("that record does not exist or is already deleted".into()),
        _ => Ok(()),
    }
}
