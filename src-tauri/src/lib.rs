// Shared by the desktop binary and a later phone build.
use premed_data::{
    records::{self, Record},
    Status, Store, MIGRATIONS,
};
use std::{
    path::PathBuf,
    sync::{Mutex, MutexGuard, PoisonError},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::{DialogExt, FilePath};

type Result<T> = std::result::Result<T, String>;

struct Data(Mutex<Store>);
impl Data {
    fn lock(&self) -> MutexGuard<'_, Store> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// The data folder and the backup folder.
fn folders(app: &AppHandle) -> tauri::Result<(PathBuf, PathBuf)> {
    // Lets tools/try-installer.mjs run the real app without touching real data.
    if let Some(dir) = std::env::var_os("PREMED_DATA_DIR") {
        let dir = PathBuf::from(dir);
        return Ok((dir.join("data"), dir.join("backups")));
    }
    // Backups sit beside the app's folder, not in it, because the uninstaller can delete that one.
    // Development builds have their own folders, so unfinished code never opens real data.
    let end = if cfg!(debug_assertions) { "-dev" } else { "" };
    let base = app.path().data_dir()?;
    Ok((base.join(format!("{}{end}", app.config().identifier)), base.join(format!("app.premed.backups{end}"))))
}

fn path(file: FilePath) -> Result<PathBuf> {
    file.into_path().map_err(|e| e.to_string())
}

// Commands run off the main thread, so file dialogs and disk work never freeze the window.

#[tauri::command(async)]
fn data_status(data: State<Data>) -> Status {
    data.lock().status()
}

/// False when the user closes the dialog without choosing.
#[tauri::command(async)]
fn export_data(app: AppHandle, data: State<Data>, name: String) -> Result<bool> {
    let dialog = app.dialog().file().add_filter("Premed App data", &["db"]).set_file_name(name);
    let Some(file) = dialog.blocking_save_file() else { return Ok(false) };
    data.lock().export(&path(file)?)?;
    Ok(true)
}

/// Without a backup name, asks for a file. False when the user closes the dialog without choosing.
#[tauri::command(async)]
fn restore_data(app: AppHandle, data: State<Data>, backup: Option<String>) -> Result<bool> {
    if let Some(name) = backup {
        data.lock().restore_backup(&name)?;
        return Ok(true);
    }
    let dialog = app.dialog().file().add_filter("Premed App data", &["db"]);
    let Some(file) = dialog.blocking_pick_file() else { return Ok(false) };
    data.lock().restore(&path(file)?)?;
    Ok(true)
}

#[tauri::command(async)]
fn list_records(data: State<Data>, table: String) -> Result<Vec<Record>> {
    records::list(data.lock().conn()?, &table)
}

#[tauri::command(async)]
fn save_record(data: State<Data>, table: String, fields: Record) -> Result<Record> {
    records::save(data.lock().conn()?, &table, fields)
}

#[tauri::command(async)]
fn remove_record(data: State<Data>, table: String, id: String) -> Result<()> {
    records::remove(data.lock().conn()?, &table, &id)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let (folder, backups) = folders(app.handle())?;
            app.manage(Data(Mutex::new(Store::open(&folder, &backups, MIGRATIONS))));
            // The app may stay open for days.
            let handle = app.handle().clone();
            thread::spawn(move || loop {
                thread::sleep(Duration::from_secs(60 * 60));
                handle.state::<Data>().lock().daily_backup();
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            data_status,
            export_data,
            restore_data,
            list_records,
            save_record,
            remove_record
        ])
        .run(tauri::generate_context!())
        .expect("could not start the app");
}
