//! Backup files, named premed-<UTC time>-<kind>.db. Each is a complete copy of the data.
use crate::{copy, records::NOW, text, Result};
use rusqlite::{Connection, OpenFlags};
use serde::Serialize;
use std::{collections::HashSet, fs, path::Path};

/// The newest files kept. The last one of every month is also kept, for good.
const KEEP: usize = 30;
const TIME: usize = "2026-12-21T10-15-30-123Z".len();

#[derive(Clone, Copy, PartialEq, Debug, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Kind {
    Daily,
    BeforeUpdate,
    BeforeRestore,
}

const KINDS: [(Kind, &str); 3] =
    [(Kind::Daily, "daily"), (Kind::BeforeUpdate, "before-update"), (Kind::BeforeRestore, "before-restore")];

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupFile {
    pub name: String,
    pub made_at: String,
    pub kind: Kind,
}

/// The current UTC time in a form file names allow.
pub(crate) fn stamp() -> Result<String> {
    let now: String = Connection::open_in_memory()
        .and_then(|c| c.query_row(&format!("SELECT {NOW}"), [], |r| r.get(0)))
        .map_err(text)?;
    Ok(now.replace([':', '.'], "-"))
}

fn parse(name: &str) -> Option<BackupFile> {
    let rest = name.strip_prefix("premed-")?.strip_suffix(".db")?;
    let (time, end) = (rest.get(..TIME)?, rest.get(TIME..)?.strip_prefix('-')?);
    let kind = KINDS.iter().find(|(_, n)| *n == end)?.0;
    let (day, clock) = time.split_once('T')?;
    let clock: Vec<&str> = clock.split('-').collect();
    let [h, m, s, ms] = clock[..] else { return None };
    (day.len() == 10).then(|| BackupFile { name: name.into(), made_at: format!("{day}T{h}:{m}:{s}.{ms}"), kind })
}

/// Newest first.
pub(crate) fn list(folder: &Path) -> Result<Vec<BackupFile>> {
    if !folder.exists() {
        return Ok(Vec::new());
    }
    let mut found = Vec::new();
    for entry in fs::read_dir(folder).map_err(text)? {
        found.extend(entry.map_err(text)?.file_name().to_str().and_then(parse));
    }
    found.sort_by(|a, b| b.name.cmp(&a.name));
    Ok(found)
}

pub(crate) fn make(conn: &Connection, folder: &Path, kind: Kind) -> Result<()> {
    fs::create_dir_all(folder).map_err(text)?;
    let end = KINDS.iter().find(|(k, _)| *k == kind).map_or("", |(_, n)| n);
    copy(conn, &folder.join(format!("premed-{}-{end}.db", stamp()?)))
}

/// The backups that can go: all but the newest ones and the last of every month. Give it the newest first.
pub(crate) fn extra(list: &[BackupFile]) -> Vec<&BackupFile> {
    let mut months = HashSet::new();
    let mut extra = Vec::new();
    for (i, b) in list.iter().enumerate() {
        let last_of_month = months.insert(b.made_at.get(..7));
        if i >= KEEP && !last_of_month {
            extra.push(b);
        }
    }
    extra
}

/// Whether the user has entered anything. Settings do not count, and deleted records do.
pub(crate) fn has_entries(conn: &Connection) -> rusqlite::Result<bool> {
    let mut s = conn.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name <> 'settings' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'",
    )?;
    let tables: Vec<String> = s.query_map([], |r| r.get(0))?.collect::<rusqlite::Result<_>>()?;
    for table in tables {
        if conn.prepare(&format!("SELECT 1 FROM \"{table}\""))?.exists([])? {
            return Ok(true);
        }
    }
    Ok(false)
}

/// The newest backup with entries in it. An app that lost its data soon has empty backups too, so those are passed over.
pub(crate) fn newest_with_entries(folder: &Path, list: &[BackupFile]) -> Option<BackupFile> {
    let filled = |b: &&BackupFile| {
        Connection::open_with_flags(folder.join(&b.name), OpenFlags::SQLITE_OPEN_READ_ONLY)
            .and_then(|c| has_entries(&c))
            .unwrap_or(false)
    };
    list.iter().find(filled).cloned()
}

/// Makes today's backup if there is none, then clears out old ones.
pub(crate) fn daily(conn: &Connection, folder: &Path) -> Result<()> {
    let now = stamp()?;
    if list(folder)?.iter().any(|b| b.kind == Kind::Daily && b.made_at.get(..10) == now.get(..10)) {
        return Ok(());
    }
    make(conn, folder, Kind::Daily)?;
    for b in extra(&list(folder)?) {
        fs::remove_file(folder.join(&b.name)).map_err(text)?;
    }
    Ok(())
}
