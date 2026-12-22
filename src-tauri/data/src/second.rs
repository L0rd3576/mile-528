//! An optional second folder that gets a copy of every backup, for another drive or a synced folder.
//! It may be slow or missing, so nothing here holds the data, and a failure is only reported.
use crate::{
    backups::{extra, list, parse},
    text, with_end, Result,
};
use serde::Serialize;
use std::{
    fs,
    io::ErrorKind,
    path::{Path, PathBuf},
};

/// Holds the folder's path. It is beside the backups and not in the data: it belongs to this computer,
/// and restoring an older backup must not change it.
const CHOICE: &str = "second-folder.txt";

#[derive(Serialize)]
pub struct Second {
    pub folder: Option<PathBuf>,
    pub problem: Option<String>,
}

fn chosen(backups: &Path) -> Result<Option<PathBuf>> {
    match fs::read_to_string(backups.join(CHOICE)) {
        Ok(path) => Ok(Some(path.into())),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("The choice of folder could not be read ({e}).")),
    }
}

/// Copies already made in an earlier folder stay there.
pub fn choose(data: &Path, backups: &Path, folder: &Path) -> Result<()> {
    let real = |p: &Path| p.canonicalize().map_err(|e| format!("The folder could not be opened ({e})."));
    fs::create_dir_all(backups).map_err(text)?;
    let picked = real(folder)?;
    if picked.starts_with(real(backups)?) || picked.starts_with(real(data)?) {
        return Err("Choose another folder. The app already uses this one.".into());
    }
    let path = folder.to_str().ok_or("The folder's name has characters the app cannot save.")?;
    fs::write(backups.join(CHOICE), path).map_err(text)
}

pub fn stop(backups: &Path) -> Result<()> {
    match fs::remove_file(backups.join(CHOICE)) {
        Err(e) if e.kind() != ErrorKind::NotFound => Err(text(e)),
        _ => Ok(()),
    }
}

/// Copies whatever is missing and reports how it went.
pub fn update(backups: &Path) -> Second {
    match chosen(backups) {
        Ok(None) => Second { folder: None, problem: None },
        Ok(Some(folder)) => Second { problem: copy_missing(backups, &folder).err(), folder: Some(folder) },
        Err(e) => Second { folder: None, problem: Some(e) },
    }
}

fn copy_missing(backups: &Path, folder: &Path) -> Result<()> {
    // Never made here: a new folder would hide that the drive is gone.
    if !folder.is_dir() {
        return Err(format!("{} cannot be found.", folder.display()));
    }
    clear_parts(folder)?;
    let there = list(folder)?;
    let mut all = list(backups)?;
    all.extend(there.iter().cloned());
    all.sort_by(|a, b| b.name.cmp(&a.name));
    all.dedup_by(|a, b| a.name == b.name);
    // One rule for both folders together, so copies outlive the originals if those are lost.
    let extra: Vec<&str> = extra(&all).iter().map(|b| b.name.as_str()).collect();
    for b in &all {
        let to = folder.join(&b.name);
        let copied = there.iter().any(|t| t.name == b.name);
        let result = match (copied, extra.contains(&b.name.as_str())) {
            (false, false) => copy_file(&backups.join(&b.name), &to),
            (true, true) => fs::remove_file(&to),
            _ => Ok(()),
        };
        result.map_err(|e| format!("Copying to {} failed ({e}).", folder.display()))?;
    }
    Ok(())
}

/// Removes copies that were cut off, such as when the computer was switched off. One that is still in use stays.
fn clear_parts(folder: &Path) -> Result<()> {
    for entry in fs::read_dir(folder).map_err(text)? {
        let entry = entry.map_err(text)?;
        if entry.file_name().to_str().and_then(|n| n.strip_suffix(".part")).and_then(parse).is_some() {
            let _ = fs::remove_file(entry.path());
        }
    }
    Ok(())
}

/// The copy only gets its real name once it is complete.
fn copy_file(from: &Path, to: &Path) -> std::io::Result<()> {
    let part = with_end(to, ".part");
    let result = fs::copy(from, &part).and_then(|_| fs::rename(&part, to));
    if result.is_err() {
        let _ = fs::remove_file(&part);
    }
    result
}
