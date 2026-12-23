use premed_data::{claim, queries, records, second, Kind, Store, MIGRATIONS};
use rusqlite::{types::Value as Sql, Connection};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
};
use tempfile::TempDir;

const V1: &str = "CREATE TABLE note (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT, body TEXT, hours REAL) STRICT;";
const V2: &str = "ALTER TABLE note ADD COLUMN place TEXT NOT NULL DEFAULT 'unknown';";
const V3: &str = "CREATE TABLE tag (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT, note TEXT REFERENCES note (id)) STRICT;";
/// Changes data, then fails on its last line.
const BROKEN: &str = "UPDATE note SET body = 'lost'; CREATE TABLE extra (x); INSERT INTO missing VALUES (1);";
const BAD_LINK: &str = "CREATE TABLE child (note TEXT REFERENCES note (id)); INSERT INTO child VALUES ('nobody');";

struct Place(TempDir);
impl Place {
    fn new() -> Place {
        Place(TempDir::new().unwrap())
    }
    fn at(&self, name: &str) -> PathBuf {
        self.0.path().join(name)
    }
    fn file(&self) -> PathBuf {
        self.at("data").join("user.db")
    }
    fn open(&self, migrations: &'static [&'static str]) -> Store {
        Store::open(&self.at("data"), &self.at("backups"), migrations)
    }
}

fn kinds(s: &Store) -> Vec<Kind> {
    s.status().backups.iter().map(|b| b.kind).collect()
}
fn backup(s: &Store, kind: Kind) -> String {
    s.status().backups.into_iter().find(|b| b.kind == kind).unwrap().name
}
fn save(s: &Store, table: &str, fields: Value) -> Result<records::Record, String> {
    records::save(s.conn().unwrap(), table, fields.as_object().unwrap().clone())
}
fn add(s: &Store, fields: Value) -> records::Record {
    save(s, "note", fields).unwrap()
}
fn notes(s: &Store) -> Vec<records::Record> {
    records::list(s.conn().unwrap(), "note").unwrap()
}

/// Everything in the file: versions, table definitions, and every row with its hidden row number.
fn contents(conn: &Connection) -> Vec<Vec<Sql>> {
    let rows = |sql: &str| -> Vec<Vec<Sql>> {
        let mut s = conn.prepare(sql).unwrap();
        let n = s.column_count();
        let all = s.query_map([], |r| (0..n).map(|i| r.get(i)).collect()).unwrap().map(Result::unwrap).collect();
        all
    };
    let mut all = rows("PRAGMA user_version");
    all.extend(rows("PRAGMA application_id"));
    let schema = rows("SELECT type, name, sql FROM sqlite_master ORDER BY name");
    for item in &schema {
        if let (Sql::Text(kind), Sql::Text(name)) = (&item[0], &item[1]) {
            if kind == "table" {
                all.extend(rows(&format!("SELECT rowid, * FROM \"{name}\" ORDER BY rowid")));
            }
        }
    }
    all.extend(schema);
    all
}
fn contents_of(file: &Path) -> Vec<Vec<Sql>> {
    assert!(file.exists());
    contents(&Connection::open(file).unwrap())
}

/// Four notes, one of them deleted.
fn fill(s: &Store) {
    add(s, json!({ "body": "Zoë: 100% \"quoted\"\nline two 🧬", "hours": 0.1 }));
    add(s, json!({ "body": "", "hours": -3 }));
    add(s, json!({ "body": null, "hours": 1e300 }));
    let gone = add(s, json!({ "body": "deleted" }));
    records::remove(s.conn().unwrap(), "note", gone["id"].as_str().unwrap()).unwrap();
}

#[test]
fn new_database() {
    let p = Place::new();
    let s = p.open(MIGRATIONS);
    assert_eq!(s.status().problem, None);
    assert_eq!(kinds(&s), [Kind::Daily]);
    save(&s, "settings", json!({ "id": "style", "value": "\"dark\"" })).unwrap();
    drop(s);
    let s = p.open(MIGRATIONS);
    assert_eq!(records::list(s.conn().unwrap(), "settings").unwrap()[0]["value"], "\"dark\"");
    assert_eq!(kinds(&s), [Kind::Latest, Kind::Daily], "the setting was not in the first backup");
    drop(s);
    assert_eq!(kinds(&p.open(MIGRATIONS)), [Kind::Latest, Kind::Daily], "nothing changed, so nothing new");
}

#[test]
fn todays_work_is_in_todays_latest_backup_and_the_second_folder() {
    let p = Place::new();
    let (backups, usb) = (p.at("backups"), p.at("usb"));
    let mut s = p.open(&[V1]);
    fs::create_dir(&usb).unwrap();
    second::choose(&p.at("data"), &backups, &usb).unwrap();
    let empty = contents(s.conn().unwrap());
    let daily = backup(&s, Kind::Daily);

    s.back_up();
    assert_eq!(kinds(&s), [Kind::Daily], "nothing changed");
    let mut earlier = String::new();
    for body in ["morning", "evening"] {
        add(&s, json!({ "body": body }));
        s.back_up();
        second::update(&backups);
        assert_eq!(kinds(&s), [Kind::Latest, Kind::Daily], "{body}: a day has one latest backup");
        let latest = backup(&s, Kind::Latest);
        assert_ne!(latest, earlier);
        for folder in [&backups, &usb] {
            assert_eq!(contents_of(&folder.join(&latest)), contents(s.conn().unwrap()), "{body}");
        }
        assert_eq!(names(&usb), [daily.clone(), latest.clone()], "{body}");
        s.back_up();
        assert_eq!(backup(&s, Kind::Latest), latest, "{body}: not made again without a change");
        earlier = latest;
    }
    assert_eq!(contents_of(&backups.join(&daily)), empty, "the first one of the day stays");
    assert_eq!(names(&backups).len(), 3, "no leftovers beside the choice of folder");

    // The computer was switched off before the app could make a backup: the next start does it.
    add(&s, json!({ "body": "last" }));
    drop(s);
    let s = p.open(&[V1]);
    assert_eq!(contents_of(&backups.join(backup(&s, Kind::Latest))), contents(s.conn().unwrap()));
}

#[test]
fn a_copy_that_was_cut_off_is_cleared_away() {
    let p = Place::new();
    let s = p.open(&[V1]);
    let usb = p.at("usb");
    fs::create_dir(&usb).unwrap();
    fs::write(usb.join("premed-2020-01-01T10-00-00-000Z-latest.db.part"), "half").unwrap();
    fs::write(usb.join("my own file.db.part"), "").unwrap();
    second::choose(&p.at("data"), &p.at("backups"), &usb).unwrap();
    assert_eq!(second::update(&p.at("backups")).problem, None);
    assert_eq!(names(&usb), ["my own file.db.part", &backup(&s, Kind::Daily)]);
}

#[test]
fn only_one_copy_of_the_app_gets_the_data() {
    let p = Place::new();
    let first = claim(&p.at("data"));
    assert!(first.is_some());
    assert!(claim(&p.at("data")).is_none());
    assert!(claim(&p.at("other data")).is_some());
    drop(first);
    assert!(claim(&p.at("data")).is_some(), "free again once it closes");
}

#[test]
fn several_records_are_saved_together_or_not_at_all() {
    let p = Place::new();
    let s = p.open(&[V1, V2, V3]);
    let conn = s.conn().unwrap();
    let change = |table: &str, fields: Value| -> records::Change { serde_json::from_value(json!({ "table": table, "fields": fields })).unwrap() };
    let id = records::new_id();
    let all = |bad: Value| vec![change("note", json!({ "id": id, "body": "one" })), change("tag", json!({ "note": id })), change("tag", bad)];

    for bad in [json!({ "note": "nobody" }), json!({ "nope": 1 })] {
        assert!(records::save_all(conn, all(bad)).is_err());
        assert_eq!((notes(&s).len(), records::list(conn, "tag").unwrap().len()), (0, 0));
    }
    let saved = records::save_all(conn, all(json!({ "note": id }))).unwrap();
    assert_eq!((&saved[0]["body"], &saved[2]["note"]), (&json!("one"), &json!(id)));
    assert_eq!((notes(&s).len(), records::list(conn, "tag").unwrap().len()), (1, 2));

    // Changes to records that exist are taken back too.
    let failing = vec![change("note", json!({ "id": id, "body": "two" })), change("tag", json!({ "note": "nobody" }))];
    assert!(records::save_all(conn, failing).is_err());
    assert_eq!(notes(&s)[0]["body"], "one");
}

#[test]
fn older_database_is_backed_up_then_updated() {
    let p = Place::new();
    let s = p.open(&[V1]);
    fill(&s);
    let before = contents(s.conn().unwrap());
    drop(s);
    let s = p.open(&[V1, V2, V3]);
    assert_eq!(notes(&s).len(), 3);
    assert!(notes(&s).iter().all(|n| n["place"] == "unknown"));
    assert_eq!(contents_of(&p.at("backups").join(backup(&s, Kind::BeforeUpdate))), before);
}

#[test]
fn failed_migration_changes_nothing() {
    let cases: [&'static [&'static str]; 2] = [&[V1, V2, BROKEN], &[V1, V2, BAD_LINK]];
    for bad in cases {
        let p = Place::new();
        let s = p.open(&[V1]);
        fill(&s);
        let before = contents(s.conn().unwrap());
        drop(s);
        let s = p.open(bad);
        assert!(s.status().problem.unwrap().contains("left unchanged"));
        assert!(s.conn().is_err());
        drop(s);
        assert_eq!(contents_of(&p.file()), before, "even the good migration before it is undone");
        assert_eq!(notes(&p.open(&[V1, V2])).len(), 3, "a fixed version opens it");
    }
}

#[test]
fn update_waits_when_the_backup_fails() {
    let p = Place::new();
    drop(p.open(&[V1]));
    let before = contents_of(&p.file());
    fs::remove_dir_all(p.at("backups")).unwrap();
    fs::write(p.at("backups"), "a file where the folder should be").unwrap();
    let s = p.open(&[V1, V2]);
    assert!(s.status().problem.unwrap().contains("could not be backed up"));
    drop(s);
    assert_eq!(contents_of(&p.file()), before);
    // With no update needed, the app still opens and reports the backup problem.
    let s = p.open(&[V1]);
    assert_eq!(s.status().problem, None);
    assert!(s.status().backup_problem.is_some());
}

#[test]
fn export_and_restore_are_identical() {
    let p = Place::new();
    let mut s = p.open(&[V1, V2]);
    fill(&s);
    let before = contents(s.conn().unwrap());
    let file = p.at("export.db");
    s.export(&file).unwrap();
    assert_eq!(contents_of(&file), before);

    add(&s, json!({ "body": "later" }));
    let later = contents(s.conn().unwrap());
    s.restore(&file).unwrap();
    assert_eq!(contents(s.conn().unwrap()), before);
    let undo = backup(&s, Kind::BeforeRestore);
    assert_eq!(contents_of(&p.at("backups").join(&undo)), later);
    drop(s);
    assert_eq!(contents_of(&p.file()), before, "it is on disk, not only in memory");

    // Another computer with nothing on it.
    let other = Place::new();
    let mut o = other.open(&[V1, V2]);
    o.restore(&file).unwrap();
    assert_eq!(contents(o.conn().unwrap()), before);

    // And the restore itself can be undone.
    let mut s = p.open(&[V1, V2]);
    s.restore_backup(&undo).unwrap();
    assert_eq!(contents(s.conn().unwrap()), later);
}

#[test]
fn restoring_an_older_read_only_file_updates_it() {
    let p = Place::new();
    let old = Place::new();
    let s = old.open(&[V1]);
    fill(&s);
    s.export(&p.at("old.db")).unwrap();
    let writable = fs::metadata(p.at("old.db")).unwrap().permissions();
    let mut read_only = writable.clone();
    read_only.set_readonly(true);
    fs::set_permissions(p.at("old.db"), read_only).unwrap();

    let mut s = p.open(&[V1, V2]);
    s.restore(&p.at("old.db")).unwrap();
    assert_eq!(notes(&s)[0]["place"], "unknown");
    // Lets the temporary folder be deleted.
    fs::set_permissions(p.at("old.db"), writable).unwrap();
}

#[test]
fn bad_files_are_refused_and_change_nothing() {
    let p = Place::new();
    let mut s = p.open(&[V1]);
    fill(&s);
    let before = contents(s.conn().unwrap());

    fs::write(p.at("text.db"), "not a database at all, only some text").unwrap();
    fs::write(p.at("empty.db"), "").unwrap();
    Connection::open(p.at("other.db")).unwrap().execute_batch("CREATE TABLE a (b)").unwrap();
    Place::new().open(&[V1, V2]).export(&p.at("newer.db")).unwrap();
    s.export(&p.at("cut.db")).unwrap();
    let whole = fs::read(p.at("cut.db")).unwrap();
    fs::write(p.at("cut.db"), &whole[..whole.len() / 2]).unwrap();

    for name in ["text.db", "empty.db", "other.db", "newer.db", "cut.db", "missing.db"] {
        assert!(s.restore(&p.at(name)).is_err(), "{name}");
        assert_eq!(contents(s.conn().unwrap()), before, "{name}");
    }
    assert!(s.restore_backup("../data/user.db").is_err());
    assert!(s.export(&p.file()).is_err());
    assert_eq!(fs::read_dir(p.at("data")).unwrap().count(), 1, "no leftovers");
}

#[test]
fn damaged_data_is_kept_and_a_backup_restores() {
    let p = Place::new();
    let s = p.open(&[V1]);
    fill(&s);
    s.export(&p.at("export.db")).unwrap();
    let before = contents(s.conn().unwrap());
    drop(s);
    let garbage = b"damaged".repeat(2000);
    fs::write(p.file(), &garbage).unwrap();
    fs::write(p.at("data").join("user.db-journal"), "stale").unwrap();

    let mut s = p.open(&[V1]);
    assert!(s.status().problem.is_some());
    assert_eq!(fs::read(p.file()).unwrap(), garbage, "opening never overwrites it");
    s.restore(&p.at("export.db")).unwrap();
    assert_eq!(s.status().problem, None);
    assert_eq!(contents(s.conn().unwrap()), before);
    let files = fs::read_dir(p.at("backups")).unwrap().map(|e| e.unwrap().path());
    let aside = files.into_iter().find(|f| {
        let name = f.file_name().unwrap().to_str().unwrap();
        name.starts_with("unopened-") && name.ends_with(".db")
    });
    assert_eq!(fs::read(aside.unwrap()).unwrap(), garbage);
}

#[test]
fn an_interrupted_restore_finishes_at_the_next_start() {
    let p = Place::new();
    let s = p.open(&[V1]);
    fill(&s);
    let before = contents(s.conn().unwrap());
    drop(s);
    fs::rename(p.file(), p.at("data").join("incoming.db")).unwrap();
    assert_eq!(contents(p.open(&[V1]).conn().unwrap()), before);
}

#[test]
fn old_backups_are_thinned_to_one_a_month() {
    let p = Place::new();
    fs::create_dir_all(p.at("backups")).unwrap();
    for month in 1..=4 {
        for day in 1..=28 {
            let name = format!("premed-2020-{month:02}-{day:02}T10-00-00-000Z-daily.db");
            fs::write(p.at("backups").join(name), "").unwrap();
        }
    }
    fs::write(p.at("backups").join("my own file.db"), "").unwrap();
    let kept = p.open(&[V1]).status().backups;
    // The 60 newest are today, April, March, and three of February. January 28 stays as the last of its month.
    assert_eq!(kept.len(), 61);
    assert_eq!(kept[60].made_at, "2020-01-28T10:00:00.000Z");
    assert!(p.at("backups").join("my own file.db").exists());
}

#[test]
fn an_empty_app_offers_the_newest_backup_with_entries() {
    let p = Place::new();
    let old = |day: u32| p.at("backups").join(format!("premed-2020-01-{day:02}T10-00-00-000Z-daily.db"));
    let s = p.open(&[V1]);
    assert!(s.status().offer.is_none(), "a new user has only an empty backup");
    s.export(&old(3)).unwrap();
    fill(&s);
    assert!(s.status().offer.is_none());
    s.export(&old(1)).unwrap();
    s.export(&old(2)).unwrap();
    fs::write(old(4), "damaged").unwrap();
    let before = contents(s.conn().unwrap());
    drop(s);

    fs::remove_file(p.file()).unwrap();
    let mut s = p.open(&[V1]);
    let offer = s.status().offer.unwrap();
    assert_eq!(offer.made_at, "2020-01-02T10:00:00.000Z", "damaged and empty ones are passed over");
    s.restore_backup(&offer.name).unwrap();
    assert_eq!(contents(s.conn().unwrap()), before);
    assert!(s.status().offer.is_none());
}

#[test]
fn settings_alone_do_not_count_as_entries() {
    let p = Place::new();
    let s = p.open(&MIGRATIONS[..1]);
    save(&s, "settings", json!({ "id": "style", "value": "\"dark\"" })).unwrap();
    s.export(&p.at("backups").join("premed-2020-01-01T10-00-00-000Z-daily.db")).unwrap();
    assert!(s.status().offer.is_none());
}

#[test]
fn experiences_survive_restart_export_and_restore() {
    let p = Place::new();
    let s = p.open(MIGRATIONS);
    let id = |r: records::Record| r["id"].as_str().unwrap().to_owned();
    let lab = id(save(&s, "experiences", json!({ "type": "clinical-work", "title": "Hospital lab", "status": "finished" })).unwrap());
    save(&s, "experience_periods", json!({ "experience_id": lab, "start_on": "2024", "end_on": "2025-06-14" })).unwrap();
    save(&s, "experience_periods", json!({ "experience_id": lab, "start_on": "2026-01" })).unwrap();
    save(&s, "experience_hours", json!({ "experience_id": lab, "kind": "done", "hours": 40, "estimated": 1 })).unwrap();
    save(&s, "experience_hours", json!({ "experience_id": lab, "kind": "planned", "hours": 12.5, "end_on": "2027" })).unwrap();
    let session = id(save(&s, "experience_sessions", json!({ "experience_id": lab, "depth": "quick", "question_id": "memory" })).unwrap());
    let answer = |more: &str, topic: &str| json!({ "id": format!("{session}.{more}"), "experience_id": lab, "session_id": session, "question_id": more, "question": "What?", "topic": topic, "answer": "The freezer broke." });
    save(&s, "experience_answers", answer("memory", "moment")).unwrap();
    assert!(save(&s, "experience_answers", answer("person", "essay")).is_err());
    let award = id(save(&s, "experiences", json!({ "type": "award", "title": "Award", "status": "finished", "received_on": "2026" })).unwrap());
    records::remove(s.conn().unwrap(), "experiences", &award).unwrap();

    for (table, bad) in [
        ("experiences", json!({ "type": "work", "title": " ", "status": "current" })),
        ("experiences", json!({ "type": "work", "title": "x", "status": "gone" })),
        ("experience_periods", json!({ "experience_id": lab, "start_on": "last year" })),
        ("experience_periods", json!({ "experience_id": "nobody", "start_on": "2025" })),
        ("experience_hours", json!({ "experience_id": lab, "kind": "done", "hours": 0 })),
        ("experience_sessions", json!({ "experience_id": lab, "depth": "endless", "question_id": "memory" })),
    ] {
        assert!(save(&s, table, bad.clone()).is_err(), "{bad}");
    }

    let before = contents(s.conn().unwrap());
    let copy = p.at("copy.db");
    s.export(&copy).unwrap();
    assert_eq!(contents_of(&copy), before);
    drop(s);
    let mut s = p.open(MIGRATIONS);
    assert_eq!(contents(s.conn().unwrap()), before, "restart");
    records::remove(s.conn().unwrap(), "experiences", &lab).unwrap();
    s.restore(&copy).unwrap();
    assert_eq!(contents(s.conn().unwrap()), before, "restore");
    save(&s, "experiences", json!({ "id": award })).unwrap();
    assert_eq!(records::list(s.conn().unwrap(), "experiences").unwrap().len(), 2, "a delete can still be undone");
}

#[test]
fn a_timeline_survives_restart_and_refuses_half_a_plan() {
    let p = Place::new();
    let s = p.open(MIGRATIONS);
    let student = json!({ "id": "plan", "graduated": 0, "calendar": "quarter", "current_term": "2026-fall", "graduation_term": "2028-spring", "gap_years": 1 });
    save(&s, "timeline_plans", student).unwrap();
    // Changing the answers replaces them, and never adds a second plan.
    let graduate = json!({ "id": "plan", "graduated": 1, "calendar": null, "current_term": null, "graduation_term": null, "gap_years": null, "graduated_on": "2024", "entry_year": 2028 });
    save(&s, "timeline_plans", graduate).unwrap();
    save(&s, "timeline_events", json!({ "id": "mcat-late", "kind": "mcat", "title": "MCAT", "start_on": "2027-03-13", "hidden": 0 })).unwrap();
    save(&s, "timeline_events", json!({ "id": "letters", "kind": "application", "title": "Letters", "hidden": 1 })).unwrap();
    for (table, bad) in [
        ("timeline_plans", json!({ "graduated": 0, "calendar": "quarter" })),
        ("timeline_plans", json!({ "graduated": 1 })),
        ("timeline_events", json!({ "kind": "mcat", "title": "x" })),
        ("timeline_events", json!({ "kind": "mcat", "title": "x", "start_on": "spring" })),
        ("timeline_events", json!({ "kind": "party", "title": "x", "start_on": "2027" })),
    ] {
        assert!(save(&s, table, bad.clone()).is_err(), "{bad}");
    }
    let before = contents(s.conn().unwrap());
    drop(s);
    let s = p.open(MIGRATIONS);
    assert_eq!(contents(s.conn().unwrap()), before);
    assert_eq!(records::list(s.conn().unwrap(), "timeline_plans").unwrap().len(), 1);
}

#[test]
fn study_answers_survive_restart_and_are_read_in_pages() {
    let p = Place::new();
    let s = p.open(MIGRATIONS);
    save(&s, "mcat_shown", json!({ "id": "card", "body": "{\"title\":\"Km\"}" })).unwrap();
    let answer = |item: &str, run: &str, no: u32, more: Value| {
        let mut all = json!({
            "topic": "t", "activity": "a", "item": item, "run": run, "stage": no.to_string(), "stage_no": no, "stages": 2, "shown_id": "card",
            "answer": "x", "correct": 1, "self_rated": 0, "confidence": "unsure", "thinking": "recall", "concepts": "[\"c-km\"]"
        });
        all.as_object_mut().unwrap().extend(more.as_object().unwrap().clone());
        save(&s, "mcat_attempts", all)
    };
    for (item, run, no) in [("a/1", "r1", 1), ("a/1", "r1", 2), ("a/2", "r2", 1), ("a/1", "r3", 1)] {
        answer(item, run, no, json!({})).unwrap();
    }
    answer("b/1", "r4", 1, json!({ "topic": "other" })).unwrap();
    for bad in [
        json!({ "confidence": "sure" }),
        json!({ "shown_id": "nothing" }),
        json!({ "concepts": "c-km" }),
        json!({ "stage_no": 3 }),
        json!({ "run": "r1" }),
    ] {
        assert!(answer("a/9", "r9", 1, bad.clone()).is_err(), "{bad}");
    }
    let review = json!({ "id": "c-km", "topic": "t", "due_at": "2026-12-26T06:00:00.000Z", "outcome": "known", "days": 4, "days_before": 0, "run": "r1", "activity": "a" });
    save(&s, "mcat_reviews", review).unwrap();
    save(&s, "mcat_recipes", json!({ "name": "Mornings", "recipe": "{\"styles\":{}}" })).unwrap();
    let report = |shown: &str, kind: &str| json!({ "kind": kind, "topic": "t", "target": "a/1/2", "shown_id": shown, "reason": "wrong", "note": "" });
    save(&s, "mcat_reports", report("card", "item")).unwrap();
    for (table, bad) in [
        ("mcat_recipes", json!({ "name": " ", "recipe": "{}" })),
        ("mcat_recipes", json!({ "name": "x", "recipe": "half" })),
        ("mcat_reports", report("nothing", "item")),
        ("mcat_reports", report("card", "feeling")),
    ] {
        assert!(save(&s, table, bad.clone()).is_err(), "{bad}");
    }
    let before = contents(s.conn().unwrap());
    drop(s);
    let s = p.open(MIGRATIONS);
    assert_eq!(contents(s.conn().unwrap()), before);

    let ask = |name: &str, args: Value| queries::query(s.conn().unwrap(), name, args.as_object().unwrap().clone());
    let items = ask("mcat_items", json!({ "topic": "t" })).unwrap();
    let mut last: Vec<_> = items.iter().map(|r| (r["item"].as_str().unwrap(), r["run"].as_str().unwrap(), r["stage_no"].as_i64().unwrap())).collect();
    last.sort();
    assert_eq!(last, [("a/1", "r3", 1), ("a/2", "r2", 1)]);
    let first = ask("mcat_history", json!({ "before": "~", "size": 3 })).unwrap();
    let rest = ask("mcat_history", json!({ "before": first[2]["id"], "size": 3 })).unwrap();
    assert_eq!((first.len(), rest.len()), (3, 2));
    assert_eq!(first[0]["shown"], "{\"title\":\"Km\"}");
    assert_eq!(ask("mcat_reports", json!({})).unwrap()[0]["shown"], "{\"title\":\"Km\"}");
    let last = ask("mcat_last", json!({})).unwrap();
    assert_eq!((last.len(), &last[0]["item"]), (1, &json!("b/1")));
    for (name, args) in [("mcat_items", json!({})), ("mcat_items", json!({ "nope": 1 })), ("settings", json!({}))] {
        assert!(ask(name, args).is_err(), "{name}");
    }
}

fn names(folder: &Path) -> Vec<String> {
    let mut all: Vec<String> = fs::read_dir(folder).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
    all.sort();
    all
}

#[test]
fn a_second_folder_gets_every_backup() {
    let p = Place::new();
    let (data, backups, usb) = (p.at("data"), p.at("backups"), p.at("usb"));
    let mut s = p.open(&[V1]);
    assert!(second::update(&backups).folder.is_none());
    fs::create_dir(&usb).unwrap();
    fs::write(usb.join("my own file.db"), "").unwrap();
    second::choose(&data, &backups, &usb).unwrap();
    assert_eq!(second::update(&backups).problem, None);
    let daily = backup(&s, Kind::Daily);
    assert_eq!(names(&usb), ["my own file.db", &daily]);
    assert_eq!(fs::read(usb.join(&daily)).unwrap(), fs::read(backups.join(&daily)).unwrap());

    // The drive is gone: a warning, and everything else still works.
    fs::rename(&usb, p.at("unplugged")).unwrap();
    let status = second::update(&backups);
    assert_eq!(status.folder.as_ref(), Some(&usb));
    assert!(status.problem.unwrap().contains("cannot be found"));
    assert!(!usb.exists(), "it is not made again");
    add(&s, json!({ "body": "still works" }));
    s.restore_backup(&daily).unwrap();
    drop(s);
    let s = p.open(&[V1]);
    assert_eq!((s.status().problem, s.status().backup_problem), (None, None));

    // Back again: it catches up.
    fs::rename(p.at("unplugged"), &usb).unwrap();
    assert_eq!(second::update(&backups).problem, None);
    assert!(usb.join(backup(&s, Kind::BeforeRestore)).exists());

    for own in [&data, &backups] {
        assert!(second::choose(&data, &backups, own).is_err());
    }
    assert_eq!(second::update(&backups).folder.as_ref(), Some(&usb), "a refused folder changes nothing");
    second::stop(&backups).unwrap();
    second::stop(&backups).unwrap();
    assert!(second::update(&backups).folder.is_none());
    assert_eq!(names(&usb).len(), 4, "stopping deletes nothing");
}

#[test]
fn the_second_folder_is_thinned_too_and_outlives_the_first() {
    let p = Place::new();
    let (backups, usb) = (p.at("backups"), p.at("usb"));
    for folder in [&p.at("data"), &backups, &usb] {
        fs::create_dir_all(folder).unwrap();
    }
    second::choose(&p.at("data"), &backups, &usb).unwrap();
    let make = |month: u32| {
        for day in 1..=28 {
            fs::write(backups.join(format!("premed-2020-{month:02}-{day:02}T10-00-00-000Z-daily.db")), "x").unwrap();
        }
    };
    make(1);
    second::update(&backups);
    assert_eq!(names(&usb).len(), 28);
    make(2);
    make(3);
    second::update(&backups);
    let kept = names(&usb);
    assert_eq!(kept.len(), 60, "March, February and the last four of January");

    // Losing the first folder's backups never empties the second.
    for name in names(&backups).iter().filter(|n| n.ends_with(".db")) {
        fs::remove_file(backups.join(name)).unwrap();
    }
    assert_eq!(second::update(&backups).problem, None);
    assert_eq!(names(&usb), kept);
}

#[test]
fn records_get_ids_dates_and_soft_deletes() {
    let p = Place::new();
    let s = p.open(&[V1]);
    let conn = s.conn().unwrap();
    let a = add(&s, json!({ "body": "a", "hours": 2 }));
    let b = add(&s, json!({ "body": "b" }));
    let id = a["id"].as_str().unwrap();
    assert_eq!(id.len(), 36);
    assert_ne!(a["id"], b["id"]);
    assert_eq!(a["created_at"], a["updated_at"]);

    std::thread::sleep(std::time::Duration::from_millis(50));
    let edited = add(&s, json!({ "id": id, "hours": 3.5 }));
    assert_eq!((&edited["body"], &edited["hours"]), (&json!("a"), &json!(3.5)));
    assert_eq!(edited["created_at"], a["created_at"]);
    assert!(edited["updated_at"].as_str() > a["updated_at"].as_str());

    records::remove(conn, "note", id).unwrap();
    assert_eq!(notes(&s).len(), 1);
    assert!(records::remove(conn, "note", id).is_err());
    assert_eq!(conn.query_row("SELECT count(*) FROM note", [], |r| r.get::<_, i64>(0)).unwrap(), 2);
    assert_eq!(add(&s, json!({ "id": id }))["body"], "a", "saving brings it back");
    assert_eq!(notes(&s).len(), 2);

    for bad in [json!({ "nope": 1 }), json!({ "updated_at": "2000" }), json!({ "body": [1] }), json!({ "id": 5 })] {
        assert!(save(&s, "note", bad.clone()).is_err(), "{bad}");
    }
    assert!(save(&s, "sqlite_master", json!({})).is_err());
    assert!(save(&s, "note\" --", json!({})).is_err());
}

#[test]
fn shipped_migrations_follow_the_rules() {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("../migrations");
    let files = fs::read_dir(&folder).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap());
    let mut names: Vec<String> = files.collect();
    names.sort();
    assert_eq!(names.len(), MIGRATIONS.len(), "every file must be listed in MIGRATIONS");
    for (i, name) in names.iter().enumerate() {
        assert!(name.starts_with(&format!("{:04}_", i + 1)), "{name}");
        let sql = fs::read_to_string(folder.join(name)).unwrap();
        assert_eq!(sql, MIGRATIONS[i], "{name} is out of order");
        let upper = sql.to_uppercase();
        assert!(!upper.contains("COMMIT") && !upper.contains("ROLLBACK"), "{name} must not end the transaction");
    }
    let p = Place::new();
    let s = p.open(MIGRATIONS);
    let conn = s.conn().unwrap();
    let mut q = conn.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").unwrap();
    for table in q.query_map([], |r| r.get::<_, String>(0)).unwrap().map(Result::unwrap) {
        records::list(conn, &table).unwrap_or_else(|e| panic!("{e}: add id, created_at, updated_at and deleted_at"));
    }
}
