// Shared by the desktop binary and a later phone build.
use premed_data::{
    claim, queries,
    records::{self, Change, Record},
    second::{self, Second},
    Status, Store, MIGRATIONS,
};
use std::{
    path::PathBuf,
    sync::{mpsc, Mutex, MutexGuard, PoisonError},
    thread,
    time::{Duration, Instant},
};
use tauri::{window::Color, AppHandle, Manager, RunEvent, State, WebviewWindow, WebviewWindowBuilder, Window, WindowEvent};
use tauri_plugin_dialog::{DialogExt, FilePath, MessageDialogButtons};

type Result<T> = std::result::Result<T, String>;

/// How often changes are backed up while the app is open. Windows can shut down without letting it make a last one.
const BACK_UP_EVERY: Duration = Duration::from_secs(10 * 60);
/// How long closing may wait for the second folder. A missing network drive can take minutes to answer.
const SECOND_FOLDER_WAIT: Duration = Duration::from_secs(20);
/// How long a new start waits for one that is still closing.
const CLOSING_WAIT: Duration = Duration::from_secs(3);

struct Data(Mutex<Store>);
impl Data {
    fn lock(&self) -> MutexGuard<'_, Store> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// The data folder and the backup folder, for copying to the second folder. That can be slow, so it has its own lock
/// and never makes the data wait.
struct Folders(Mutex<(PathBuf, PathBuf)>);
impl Folders {
    fn lock(&self) -> MutexGuard<'_, (PathBuf, PathBuf)> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// The names of forms with entries that are not saved yet.
struct Unsaved(Mutex<Vec<String>>);
impl Unsaved {
    fn lock(&self) -> MutexGuard<'_, Vec<String>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// How file windows name the app's files.
fn file_kind(app: &AppHandle) -> String {
    format!("{} data", app.package_info().name)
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
    let dialog = app.dialog().file().add_filter(file_kind(&app), &["db"]).set_file_name(name);
    let Some(file) = dialog.blocking_save_file() else { return Ok(false) };
    data.lock().export(&path(file)?)?;
    Ok(true)
}

/// Asks where to save a text file made by the page. False when the user closes the dialog without choosing.
#[tauri::command(async)]
fn export_text(app: AppHandle, name: String, text: String) -> Result<bool> {
    let dialog = app.dialog().file().add_filter("JSON", &["json"]).set_file_name(name);
    let Some(file) = dialog.blocking_save_file() else { return Ok(false) };
    std::fs::write(path(file)?, text).map_err(|e| e.to_string())?;
    Ok(true)
}

/// Without a backup name, asks for a file. False when the user closes the dialog without choosing.
#[tauri::command(async)]
fn restore_data(app: AppHandle, data: State<Data>, backup: Option<String>) -> Result<bool> {
    if let Some(name) = backup {
        data.lock().restore_backup(&name)?;
        return Ok(true);
    }
    let dialog = app.dialog().file().add_filter(file_kind(&app), &["db"]);
    let Some(file) = dialog.blocking_pick_file() else { return Ok(false) };
    data.lock().restore(&path(file)?)?;
    Ok(true)
}

/// Copies any missing backups to the second folder first, so the answer is current. Slow when the folder is.
#[tauri::command(async)]
fn second_folder(folders: State<Folders>) -> Second {
    second::update(&folders.lock().1)
}

/// None when the user closes the dialog without choosing.
#[tauri::command(async)]
fn choose_second_folder(app: AppHandle, folders: State<Folders>) -> Result<Option<Second>> {
    let Some(folder) = app.dialog().file().blocking_pick_folder() else { return Ok(None) };
    let folders = folders.lock();
    second::choose(&folders.0, &folders.1, &path(folder)?)?;
    Ok(Some(second::update(&folders.1)))
}

#[tauri::command(async)]
fn stop_second_folder(folders: State<Folders>) -> Result<Second> {
    let folders = folders.lock();
    second::stop(&folders.1)?;
    Ok(second::update(&folders.1))
}

/// The window starts hidden, and the page calls this once it is drawn in the user's style.
#[tauri::command]
fn show_window(window: WebviewWindow, background: Color) -> Result<()> {
    window.set_background_color(Some(background)).and_then(|()| window.show()).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_unsaved(unsaved: State<Unsaved>, names: Vec<String>) {
    *unsaved.lock() = names;
}

#[tauri::command(async)]
fn list_records(data: State<Data>, table: String) -> Result<Vec<Record>> {
    records::list(data.lock().conn()?, &table)
}

/// Runs one of the queries in src-tauri/queries.
#[tauri::command(async)]
fn query_records(data: State<Data>, name: String, args: Record) -> Result<Vec<Record>> {
    queries::query(data.lock().conn()?, &name, args)
}

#[tauri::command(async)]
fn save_record(data: State<Data>, table: String, fields: Record) -> Result<Record> {
    records::save(data.lock().conn()?, &table, fields)
}

/// Saves all of them or none.
#[tauri::command(async)]
fn save_records(data: State<Data>, changes: Vec<Change>) -> Result<Vec<Record>> {
    records::save_all(data.lock().conn()?, changes)
}

#[tauri::command]
fn new_id() -> String {
    records::new_id()
}

#[tauri::command(async)]
fn remove_record(data: State<Data>, table: String, id: String) -> Result<()> {
    records::remove(data.lock().conn()?, &table, &id)
}

/// Backs up the changes and copies them to the second folder.
fn back_up(app: &AppHandle) {
    app.state::<Data>().lock().back_up();
    second::update(&app.state::<Folders>().lock().1);
}

/// The window is gone by now, so nobody waits for this.
fn back_up_at_exit(app: &AppHandle) {
    // A second copy that found the data in use never opened it.
    let Some(data) = app.try_state::<Data>() else { return };
    data.lock().back_up();
    let (done, wait) = mpsc::channel();
    let app = app.clone();
    thread::spawn(move || {
        second::update(&app.state::<Folders>().lock().1);
        let _ = done.send(());
    });
    let _ = wait.recv_timeout(SECOND_FOLDER_WAIT);
}

/// Asks here and not on the page, so a page that stopped working can still be closed.
fn ask_before_closing(window: &Window, unsaved: &[String]) {
    let app = window.app_handle();
    let text = format!("You typed something and did not save it: {}. Closing now loses it.", unsaved.join(", "));
    let closing = window.clone();
    app.dialog()
        .message(text)
        .title(&app.package_info().name)
        .buttons(MessageDialogButtons::OkCancelCustom("Close anyway".into(), "Go back".into()))
        .parent(window)
        .show(move |close| {
            if close {
                let _ = closing.destroy();
            }
        });
}

fn say_already_open(app: &AppHandle) {
    let name = &app.package_info().name;
    let closing = app.clone();
    app.dialog()
        .message(format!("{name} is already open. If you just closed it, it is still finishing a backup. Try again in a moment."))
        .title(name)
        .show(move |_| closing.exit(0));
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let (folder, backups) = folders(app.handle())?;
            let start = Instant::now();
            let claim = loop {
                match claim(&folder) {
                    Some(claim) => break claim,
                    None if start.elapsed() < CLOSING_WAIT => thread::sleep(Duration::from_millis(200)),
                    None => {
                        say_already_open(app.handle());
                        return Ok(());
                    }
                }
            };
            app.manage(claim);
            app.manage(Unsaved(Mutex::default()));
            app.manage(Data(Mutex::new(Store::open(&folder, &backups, MIGRATIONS))));
            app.manage(Folders(Mutex::new((folder, backups))));
            // Made here and not by Tauri, so the page never starts before the data is open.
            if let Some(config) = app.config().app.windows.first() {
                let window = WebviewWindowBuilder::from_config(app.handle(), config)?.title(&app.package_info().name).build()?;
                // If the page fails before it can ask, a broken window is better than none.
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(8));
                    if !window.is_visible().unwrap_or(false) {
                        let _ = window.show();
                    }
                });
            }
            // The app may stay open for days.
            let handle = app.handle().clone();
            thread::spawn(move || loop {
                thread::sleep(BACK_UP_EVERY);
                back_up(&handle);
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let unsaved = window.state::<Unsaved>().lock().clone();
                if !unsaved.is_empty() {
                    api.prevent_close();
                    ask_before_closing(window, &unsaved);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            data_status,
            export_data,
            export_text,
            restore_data,
            second_folder,
            choose_second_folder,
            stop_second_folder,
            show_window,
            list_records,
            query_records,
            save_record,
            save_records,
            new_id,
            set_unsaved,
            remove_record
        ])
        .build(tauri::generate_context!())
        .expect("could not start the app")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                back_up_at_exit(app);
            }
        });
}
