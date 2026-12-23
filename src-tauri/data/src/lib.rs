//! The user's data: one SQLite file, its backups, export and restore.
//! It uses SQLite's default journal, not WAL, so the data is always a single file.
mod backups;
mod migrations;
pub mod queries;
pub mod records;
pub mod second;

pub use backups::{BackupFile, Kind};
pub use migrations::MIGRATIONS;

use rusqlite::{
    backup::{Backup, StepResult},
    Connection,
};
use serde::Serialize;
use std::{
    fmt::Display,
    fs::{self, File, TryLockError},
    path::{Path, PathBuf},
};

/// Errors are text, because the user may read them.
pub type Result<T> = std::result::Result<T, String>;

pub(crate) fn text(e: impl Display) -> String {
    e.to_string()
}

const FILE: &str = "user.db";
/// A checked copy about to become the data file. If the app stops halfway, the next start finishes the job.
const INCOMING: &str = "incoming.db";

/// Holds the data folder for one running copy of the app. The system frees it when that copy ends, however it ends.
pub struct Claim(#[allow(dead_code)] Option<File>);

/// None when another copy of the app has this data open: two would overwrite each other's changes.
/// When the lock itself cannot be made, neither can the data be opened, and the store says why.
pub fn claim(folder: &Path) -> Option<Claim> {
    let _ = fs::create_dir_all(folder);
    let Ok(file) = File::options().create(true).truncate(false).write(true).open(folder.join("in-use.lock")) else {
        return Some(Claim(None));
    };
    match file.try_lock() {
        Err(TryLockError::WouldBlock) => None,
        _ => Some(Claim(Some(file))),
    }
}

pub struct Store {
    folder: PathBuf,
    backups: PathBuf,
    migrations: &'static [&'static str],
    conn: Result<Connection>,
    backup_problem: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    /// Why the data could not be opened.
    pub problem: Option<String>,
    pub backup_problem: Option<String>,
    pub backup_folder: PathBuf,
    pub backups: Vec<BackupFile>,
    /// The newest backup with entries in it, when the app has none. The data file may have been lost.
    pub offer: Option<BackupFile>,
}

impl Store {
    /// Always returns a store: when the data cannot be opened, it still lists and restores backups.
    pub fn open(folder: &Path, backups: &Path, migrations: &'static [&'static str]) -> Store {
        let conn = open_data(folder, backups, migrations);
        let mut store = Store { folder: folder.into(), backups: backups.into(), migrations, conn, backup_problem: None };
        store.back_up();
        store
    }

    pub fn conn(&self) -> Result<&Connection> {
        self.conn.as_ref().map_err(Clone::clone)
    }

    pub fn status(&self) -> Status {
        let (backups, unlisted) = match backups::list(&self.backups) {
            Ok(list) => (list, None),
            Err(e) => (Vec::new(), Some(e)),
        };
        let empty = self.conn.as_ref().is_ok_and(|c| matches!(backups::has_entries(c), Ok(false)));
        Status {
            offer: if empty { backups::newest_with_entries(&self.backups, &backups) } else { None },
            problem: self.conn.as_ref().err().cloned(),
            backup_problem: self.backup_problem.clone().or(unlisted),
            backup_folder: self.backups.clone(),
            backups,
        }
    }

    /// Backs up what changed. A failure is shown in the status and does not stop the app.
    pub fn back_up(&mut self) {
        if let Ok(conn) = &self.conn {
            self.backup_problem = backups::update(conn, &self.backups).err();
        }
    }

    pub fn export(&self, to: &Path) -> Result<()> {
        let parent = to.parent().and_then(|p| p.canonicalize().ok());
        if parent.is_some() && parent == self.folder.canonicalize().ok() {
            return Err("Choose another folder. This one holds the app's own data.".into());
        }
        copy(self.conn()?, to)
    }

    pub fn restore_backup(&mut self, name: &str) -> Result<()> {
        // Only names from the list, so a name can never point outside the folder.
        let found = backups::list(&self.backups)?.into_iter().find(|b| b.name == name);
        let file = found.ok_or("That backup was replaced by a newer one. Leave Settings and come back to see the current ones.")?;
        self.restore(&self.backups.join(file.name))
    }

    /// Replaces the data with a backup or an exported file. The file is checked and updated on a copy first,
    /// and the current data is backed up, so a failure at any point loses nothing.
    pub fn restore(&mut self, from: &Path) -> Result<()> {
        let part = self.folder.join("incoming.part");
        let result = self.restore_through(from, &part);
        let _ = fs::remove_file(&part);
        result
    }

    fn restore_through(&mut self, from: &Path, part: &Path) -> Result<()> {
        fs::create_dir_all(&self.folder).map_err(text)?;
        fs::copy(from, part).map_err(|e| format!("The file could not be read ({e})."))?;
        make_writable(part)?;
        let mut incoming = Connection::open(part).map_err(text)?;
        migrations::check(&incoming, self.migrations)?;
        migrations::migrate(&mut incoming, self.migrations)?;
        if let Ok(live) = &mut self.conn {
            backups::make(live, &self.backups, Kind::BeforeRestore)?;
            // SQLite does this in one transaction, so it happens fully or not at all.
            return copy_pages(&incoming, live);
        }
        drop(incoming);
        self.replace_unopened(part)
    }

    /// The current file cannot be opened, so it is moved beside the backups and never deleted.
    fn replace_unopened(&mut self, part: &Path) -> Result<()> {
        let data = self.folder.join(FILE);
        let incoming = self.folder.join(INCOMING);
        fs::create_dir_all(&self.backups).map_err(text)?;
        let aside = self.backups.join(format!("unopened-{}.db", backups::stamp()?));
        fs::rename(part, &incoming).map_err(text)?;
        // The journal goes first: left behind, SQLite would apply it to the restored file.
        for end in ["-journal", ""] {
            let old = with_end(&data, end);
            if !old.exists() {
                continue;
            }
            if let Err(e) = move_file(&old, &with_end(&aside, end)) {
                let _ = fs::remove_file(&incoming);
                return Err(e);
            }
        }
        self.conn = open_data(&self.folder, &self.backups, self.migrations);
        self.conn().map(|_| ())
    }
}

fn with_end(path: &Path, end: &str) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(end);
    name.into()
}

/// A copy of a read-only file is read-only too.
#[allow(clippy::permissions_set_readonly_false)]
fn make_writable(file: &Path) -> Result<()> {
    let mut rights = fs::metadata(file).map_err(text)?.permissions();
    if rights.readonly() {
        rights.set_readonly(false);
        fs::set_permissions(file, rights).map_err(text)?;
    }
    Ok(())
}

/// The two folders may be on different drives, where a plain rename fails.
fn move_file(from: &Path, to: &Path) -> Result<()> {
    if fs::rename(from, to).is_ok() {
        return Ok(());
    }
    fs::copy(from, to).map_err(text)?;
    fs::remove_file(from).map_err(text)
}

fn open_data(folder: &Path, backups: &Path, migrations: &[&str]) -> Result<Connection> {
    fs::create_dir_all(folder).map_err(|e| format!("The data folder could not be made ({e})."))?;
    let data = folder.join(FILE);
    let incoming = folder.join(INCOMING);
    if incoming.exists() {
        if data.exists() {
            fs::remove_file(&incoming).map_err(text)?;
        } else {
            fs::rename(&incoming, &data).map_err(text)?;
        }
    }
    let mut conn = Connection::open(&data).map_err(|e| format!("The data file could not be opened ({e})."))?;
    // An unreadable file counts as not empty, and then fails the check.
    if !migrations::is_empty(&conn).unwrap_or(false) {
        migrations::check(&conn, migrations)?;
        if migrations::version(&conn)? < migrations.len() {
            backups::make(&conn, backups, Kind::BeforeUpdate)
                .map_err(|e| format!("The data needs an update, but could not be backed up first ({e})."))?;
        }
    }
    migrations::migrate(&mut conn, migrations)?;
    Ok(conn)
}

fn copy_pages(from: &Connection, to: &mut Connection) -> Result<()> {
    let step = Backup::new(from, to).and_then(|b| b.step(-1)).map_err(text)?;
    if matches!(step, StepResult::Done) {
        Ok(())
    } else {
        Err("The data is in use. Try again.".into())
    }
}

/// Writes a complete, checked copy. `to` only appears, or is only replaced, once the copy is good.
pub(crate) fn copy(from: &Connection, to: &Path) -> Result<()> {
    let part = with_end(to, ".part");
    let _ = fs::remove_file(&part);
    let result = copy_through(from, to, &part);
    let _ = fs::remove_file(&part);
    result
}

fn copy_through(from: &Connection, to: &Path, part: &Path) -> Result<()> {
    let mut out = Connection::open(part).map_err(text)?;
    copy_pages(from, &mut out)?;
    let result: String = out.query_row("PRAGMA integrity_check(1)", [], |r| r.get(0)).map_err(text)?;
    if result != "ok" {
        return Err(format!("The copy is damaged ({result})."));
    }
    out.close().map_err(|(_, e)| text(e))?;
    fs::rename(part, to).map_err(text)
}
