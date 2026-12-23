//! Numbered files in src-tauri/migrations, applied in order. A module's tables go there too, in files named after the module.
use crate::{text, Result};
use rusqlite::{Connection, TransactionBehavior};

/// Add new files at the end. Committed ones never change.
pub const MIGRATIONS: &[&str] = &[
    include_str!("../../migrations/0001_settings.sql"),
    include_str!("../../migrations/0002_experiences.sql"),
    include_str!("../../migrations/0003_timeline.sql"),
    include_str!("../../migrations/0004_brainstorm.sql"),
    include_str!("../../migrations/0005_mcat.sql"),
    include_str!("../../migrations/0006_mcat_study.sql"),
];

/// Marks a file as this app's data ("PMED").
const APP_ID: i64 = 0x504D_4544;

fn pragma(conn: &Connection, name: &str) -> Result<i64> {
    conn.pragma_query_value(None, name, |r| r.get(0)).map_err(text)
}

pub fn version(conn: &Connection) -> Result<usize> {
    usize::try_from(pragma(conn, "user_version")?).map_err(text)
}

pub fn is_empty(conn: &Connection) -> Result<bool> {
    let objects: i64 = conn.query_row("SELECT count(*) FROM sqlite_master", [], |r| r.get(0)).map_err(text)?;
    Ok(objects == 0 && version(conn)? == 0)
}

/// Refuses files that are damaged, from another program, or from a newer version of the app.
pub fn check(conn: &Connection, migrations: &[&str]) -> Result<()> {
    let result: String = conn
        .query_row("PRAGMA integrity_check(1)", [], |r| r.get(0))
        .map_err(|e| format!("The file cannot be read as app data ({e})."))?;
    if result != "ok" {
        return Err(format!("The file is damaged ({result})."));
    }
    if pragma(conn, "application_id")? != APP_ID {
        return Err("The file was not made by this app.".into());
    }
    if version(conn)? > migrations.len() {
        return Err("The data was saved by a newer version of the app. Install the latest version to open it.".into());
    }
    Ok(())
}

/// Applies everything missing in one transaction, so a failure leaves the data exactly as it was.
pub fn migrate(conn: &mut Connection, migrations: &[&str]) -> Result<()> {
    // Rebuilding a table needs this off, and it cannot change inside a transaction. Links are checked before the commit.
    conn.pragma_update(None, "foreign_keys", false).map_err(text)?;
    let result = apply(conn, migrations);
    conn.pragma_update(None, "foreign_keys", true).map_err(text)?;
    result.map_err(|e| format!("The data could not be updated for this version of the app, and was left unchanged ({e})."))
}

fn apply(conn: &mut Connection, migrations: &[&str]) -> Result<()> {
    if version(conn)? == migrations.len() {
        return Ok(());
    }
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate).map_err(text)?;
    let from = version(&tx)?;
    for (i, sql) in migrations.iter().enumerate().skip(from) {
        tx.execute_batch(sql).map_err(|e| format!("update {}: {e}", i + 1))?;
    }
    if tx.prepare("PRAGMA foreign_key_check").and_then(|mut s| s.exists([])).map_err(text)? {
        return Err("a record points to one that does not exist".into());
    }
    tx.pragma_update(None, "application_id", APP_ID).map_err(text)?;
    tx.pragma_update(None, "user_version", migrations.len() as i64).map_err(text)?;
    tx.commit().map_err(text)
}
