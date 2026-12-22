//! Backup files, named premed-<UTC time>-<kind>.db. Each is a complete copy of the data.
use crate::{copy, records::NOW, text, Result};
use rusqlite::Connection;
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

/// Makes today's backup if there is none, then clears out old ones.
pub(crate) fn daily(conn: &Connection, folder: &Path) -> Result<()> {
    let now = stamp()?;
    if list(folder)?.iter().any(|b| b.kind == Kind::Daily && b.made_at.get(..10) == now.get(..10)) {
        return Ok(());
    }
    make(conn, folder, Kind::Daily)?;
    let mut months = HashSet::new();
    for (i, b) in list(folder)?.iter().enumerate() {
        let last_of_month = months.insert(b.made_at.get(..7).map(String::from));
        if i >= KEEP && !last_of_month {
            fs::remove_file(folder.join(&b.name)).map_err(text)?;
        }
    }
    Ok(())
}
