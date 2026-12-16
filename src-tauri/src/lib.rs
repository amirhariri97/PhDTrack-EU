use tauri_plugin_sql::{Migration, MigrationKind};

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
        .run(tauri::generate_context!())
        .expect("error while running PhDTrack EU");
}
