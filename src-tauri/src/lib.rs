use std::fs;
use std::path::PathBuf;
use std::time::UNIX_EPOCH;
use serde::Serialize;
use serde_json::Value;
use tauri_plugin_sql::{Migration, MigrationKind};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SyncReadResult {
    exists: bool,
    mtime_ms: u64,
    path: String,
    positions: Value,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SyncWriteResult {
    ok: bool,
    mtime_ms: u64,
    path: String,
}

fn resolve_sync_path(custom_path: Option<String>) -> Option<PathBuf> {
    if let Some(p) = custom_path {
        let trimmed = p.trim();
        if !trimmed.is_empty() {
            return Some(PathBuf::from(trimmed));
        }
    }
    let home = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE"))?;
    Some(
        PathBuf::from(home)
            .join("Documents")
            .join("PhDTrack-EU")
            .join("my-phd")
            .join("positions.json"),
    )
}

fn file_mtime_ms(path: &PathBuf) -> u64 {
    fs::metadata(path)
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[tauri::command]
fn read_sync_positions(custom_path: Option<String>) -> Result<SyncReadResult, String> {
    let path = resolve_sync_path(custom_path)
        .ok_or_else(|| "Could not determine default sync file path".to_string())?;
    let path_str = path.to_string_lossy().to_string();

    if !path.exists() {
        return Ok(SyncReadResult {
            exists: false,
            mtime_ms: 0,
            path: path_str,
            positions: Value::Array(vec![]),
        });
    }

    let mtime_ms = file_mtime_ms(&path);
    let raw = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let parsed: Value = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    let positions = if parsed.is_array() {
        parsed
    } else if let Some(arr) = parsed.get("positions").filter(|v| v.is_array()) {
        arr.clone()
    } else {
        Value::Array(vec![])
    };

    Ok(SyncReadResult {
        exists: true,
        mtime_ms,
        path: path_str,
        positions,
    })
}

#[tauri::command]
fn write_sync_positions(
    positions: Value,
    custom_path: Option<String>,
) -> Result<SyncWriteResult, String> {
    let path = resolve_sync_path(custom_path)
        .ok_or_else(|| "Could not determine default sync file path".to_string())?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let serialized = serde_json::to_string_pretty(&positions).map_err(|e| e.to_string())?;
    fs::write(&path, serialized).map_err(|e| e.to_string())?;
    let mtime_ms = file_mtime_ms(&path);

    Ok(SyncWriteResult {
        ok: true,
        mtime_ms,
        path: path.to_string_lossy().to_string(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_initial_tables",
        sql: r#"
            CREATE TABLE IF NOT EXISTS positions (
                id TEXT PRIMARY KEY NOT NULL,
                title TEXT NOT NULL,
                university TEXT NOT NULL,
                country TEXT NOT NULL,
                city TEXT NOT NULL DEFAULT '',
                position_type TEXT NOT NULL DEFAULT 'advertised_position',
                status TEXT NOT NULL DEFAULT 'saved',
                result TEXT NOT NULL DEFAULT 'pending',
                deadline TEXT,
                is_rolling_deadline INTEGER NOT NULL DEFAULT 0,
                url TEXT NOT NULL DEFAULT '',
                fit_score INTEGER NOT NULL DEFAULT 3,
                priority TEXT NOT NULL DEFAULT 'medium',
                pros TEXT NOT NULL DEFAULT '',
                cons TEXT NOT NULL DEFAULT '',
                alignment_notes TEXT NOT NULL DEFAULT '',
                tags TEXT NOT NULL DEFAULT '[]',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS checklist_items (
                id TEXT PRIMARY KEY NOT NULL,
                position_id TEXT NOT NULL,
                label TEXT NOT NULL,
                is_done INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (position_id) REFERENCES positions(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_checklist_position ON checklist_items(position_id);

            CREATE TABLE IF NOT EXISTS calendar_events (
                id TEXT PRIMARY KEY NOT NULL,
                position_id TEXT NOT NULL,
                title TEXT NOT NULL,
                event_type TEXT NOT NULL DEFAULT 'interview',
                event_date TEXT NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (position_id) REFERENCES positions(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_events_position ON calendar_events(position_id);

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY NOT NULL,
                value TEXT NOT NULL
            );
        "#,
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:phd-track.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            read_sync_positions,
            write_sync_positions
        ])
        .run(tauri::generate_context!())
        .expect("error while running PhDTrack EU");
}
