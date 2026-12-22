//! Backup files, named premed-<UTC time>-<kind>.db. Each is a complete copy of the data.
use crate::{copy, records::NOW, text, Result};
use rusqlite::{Connection, OpenFlags};
use serde::Serialize;
use std::{collections::HashSet, fs, path::Path};

/// The newest files kept, about a month of use with two a day. The last one of every month is also kept, for good.
const KEEP: usize = 60;
const TIME: usize = "2026-12-21T10-15-30-123Z".len();

#[derive(Clone, Copy, PartialEq, Debug, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Kind {
    /// The first of a day, from before that day's work.
    Daily,
    /// The newest of a day. The next one replaces it.
    Latest,
    BeforeUpdate,
    BeforeRestore,
}

const KINDS: [(Kind, &str); 4] = [
    (Kind::Daily, "daily"),
    (Kind::Latest, "latest"),
    (Kind::BeforeUpdate, "before-update"),
    (Kind::BeforeRestore, "before-restore"),
];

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

pub(crate) fn parse(name: &str) -> Option<BackupFile> {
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

fn new_name(kind: Kind) -> Result<String> {
    let end = KINDS.iter().find(|(k, _)| *k == kind).map_or("", |(_, n)| n);
    Ok(format!("premed-{}-{end}.db", stamp()?))
}

pub(crate) fn make(conn: &Connection, folder: &Path, kind: Kind) -> Result<()> {
    fs::create_dir_all(folder).map_err(text)?;
    copy(conn, &folder.join(new_name(kind)?))
}

/// The backups that can go: a day's latest ones that were replaced, and of the rest all but the newest and the last of
/// every month. Give it the newest first.
pub(crate) fn extra(list: &[BackupFile]) -> Vec<&BackupFile> {
    let (mut days, mut months) = (HashSet::new(), HashSet::new());
    let mut extra = Vec::new();
    let mut kept = 0;
    for b in list {
        let replaced = b.kind == Kind::Latest && !days.insert(b.made_at.get(..10));
        let last_of_month = months.insert(b.made_at.get(..7));
        if replaced || (kept >= KEEP && !last_of_month) {
            extra.push(b);
        } else {
            kept += 1;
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

/// Backs up the data: the first time each day, and after that whenever it differs from the newest backup.
/// Then clears out old ones.
pub(crate) fn update(conn: &Connection, folder: &Path) -> Result<()> {
    let now = stamp()?;
    let all = list(folder)?;
    if all.iter().any(|b| b.kind == Kind::Daily && b.made_at.get(..10) == now.get(..10)) {
        make_latest(conn, folder, all.first())?;
    } else {
        make(conn, folder, Kind::Daily)?;
    }
    for b in extra(&list(folder)?) {
        fs::remove_file(folder.join(&b.name)).map_err(text)?;
    }
    Ok(())
}

/// Copies of the same data are the same byte for byte, so comparing files also notices changes from before a restart.
fn make_latest(conn: &Connection, folder: &Path, newest: Option<&BackupFile>) -> Result<()> {
    let new = folder.join("new.db");
    copy(conn, &new)?;
    let old = newest.and_then(|b| fs::read(folder.join(&b.name)).ok());
    if old.is_some() && old == fs::read(&new).ok() {
        return fs::remove_file(&new).map_err(text);
    }
    fs::rename(&new, folder.join(new_name(Kind::Latest)?)).map_err(text)
}
