//! Named questions to the database, for tables too large to list whole. The SQL is in src-tauri/queries, and the screen
//! tests run the same files. Only these can be asked for, and they only read.
use crate::{
    records::{to_record, to_sql, Record},
    text, Result,
};
use rusqlite::Connection;

const QUERIES: &[(&str, &str)] = &[
    ("mcat_items", include_str!("../../queries/mcat_items.sql")),
    ("mcat_history", include_str!("../../queries/mcat_history.sql")),
    ("mcat_last", include_str!("../../queries/mcat_last.sql")),
    ("mcat_reports", include_str!("../../queries/mcat_reports.sql")),
];

/// `args` must hold exactly the values the query names.
pub fn query(conn: &Connection, name: &str, args: Record) -> Result<Vec<Record>> {
    let (_, sql) = QUERIES.iter().find(|(n, _)| *n == name).ok_or_else(|| format!("there is no query \"{name}\""))?;
    let mut s = conn.prepare(sql).map_err(text)?;
    if args.len() != s.parameter_count() {
        return Err(format!("\"{name}\" needs {} values", s.parameter_count()));
    }
    let names: Vec<String> = s.column_names().map(Into::into).collect();
    for (key, value) in args {
        let at = s.parameter_index(&format!(":{key}")).map_err(text)?;
        let at = at.ok_or_else(|| format!("\"{name}\" does not use \"{key}\""))?;
        s.raw_bind_parameter(at, to_sql(&key, value)?).map_err(text)?;
    }
    let mut rows = s.raw_query();
    let mut found = Vec::new();
    while let Some(row) = rows.next().map_err(text)? {
        found.push(to_record(row, &names).map_err(text)?);
    }
    Ok(found)
}
