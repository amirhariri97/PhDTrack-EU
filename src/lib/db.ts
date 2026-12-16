import {
  AppSettings,
  CalendarEvent,
  ChecklistItem,
  DEFAULT_SETTINGS,
  ExportBundle,
  Position,
  PositionInput,
} from '../types/phd';

const LS_POSITIONS_KEY = 'phdtrack_positions_v1';
const LS_SETTINGS_KEY = 'phdtrack_settings_v1';

interface SqlPositionRow {
  id: string;
  title: string;
  university: string;
  country: string;
  city: string;
  position_type: Position['positionType'];
  status: Position['status'];
  result?: Position['result'];
  deadline: string | null;
  is_rolling_deadline: number;
  url: string;
  fit_score: number;
  priority: Position['priority'];
  pros: string;
  cons: string;
  alignment_notes: string;
  tags: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface SqlChecklistRow {
  id: string;
  position_id: string;
  label: string;
  is_done: number;
  sort_order: number;
}

interface SqlEventRow {
  id: string;
  position_id: string;
  title: string;
  event_type: CalendarEvent['eventType'];
  event_date: string;
  notes: string;
}

interface SqlSettingRow {
  key: string;
  value: string;
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__)
  );
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// Lazy singleton for Tauri SQLite connection
let sqlDbPromise: Promise<import('@tauri-apps/plugin-sql').default> | null =
  null;

async function getSqlDb() {
  if (!sqlDbPromise) {
    sqlDbPromise = import('@tauri-apps/plugin-sql').then(({ default: Database }) =>
      Database.load('sqlite:phd-track.db')
    );
  }
  return sqlDbPromise;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ---------- LocalStorage fallback helpers (for browser dev & tests) ----------

let lastSyncedMtimeMs = 0;
let cachedSyncFilePath: string | null = null;

export function resetSyncTracking(): void {
  lastSyncedMtimeMs = 0;
}

function normalizePosition(raw: Partial<Position>): Position {
  const now = new Date().toISOString();
  const id = raw.id && typeof raw.id === 'string' ? raw.id : generateId();
  return {
    id,
    title: raw.title ?? 'Untitled Position',
    university: raw.university ?? '',
    country: raw.country ?? '',
    city: raw.city ?? '',
    positionType: raw.positionType ?? 'advertised_position',
    status: raw.status ?? 'saved',
    result: raw.result ?? 'pending',
    deadline: raw.deadline ?? null,
    isRollingDeadline: Boolean(raw.isRollingDeadline),
    url: raw.url ?? '',
    fitScore: typeof raw.fitScore === 'number' ? raw.fitScore : 3,
    priority: raw.priority ?? 'medium',
    pros: raw.pros ?? '',
    cons: raw.cons ?? '',
    alignmentNotes: raw.alignmentNotes ?? '',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    notes: raw.notes ?? '',
    createdAt: raw.createdAt ?? now,
    updatedAt: raw.updatedAt ?? now,
    checklist: Array.isArray(raw.checklist)
      ? raw.checklist.map((item, idx) => ({
          id: item.id || generateId(),
          positionId: id,
          label: item.label ?? '',
          isDone: Boolean(item.isDone),
          sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : idx,
        }))
      : [],
    events: Array.isArray(raw.events)
      ? raw.events.map((ev) => ({
          id: ev.id || generateId(),
          positionId: id,
          title: ev.title ?? '',
          eventType: ev.eventType ?? 'other',
          eventDate: ev.eventDate ?? '',
          notes: ev.notes ?? '',
        }))
      : [],
  };
}

async function getConfiguredSyncFilePath(): Promise<string> {
  if (cachedSyncFilePath !== null) return cachedSyncFilePath;
  const settings = await getSettings();
  cachedSyncFilePath = settings.syncFilePath ?? '';
  return cachedSyncFilePath;
}

async function replaceSqlitePositions(positions: Position[]): Promise<void> {
  const db = await getSqlDb();
  await db.execute('DELETE FROM calendar_events');
  await db.execute('DELETE FROM checklist_items');
  await db.execute('DELETE FROM positions');

  for (const position of positions) {
    await db.execute(
      `INSERT INTO positions (
        id, title, university, country, city, position_type, status, result,
        deadline, is_rolling_deadline, url, fit_score, priority,
        pros, cons, alignment_notes, tags, notes, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
      [
        position.id,
        position.title,
        position.university,
        position.country,
        position.city,
        position.positionType,
        position.status,
        position.result,
        position.deadline,
        position.isRollingDeadline ? 1 : 0,
        position.url,
        position.fitScore,
        position.priority,
        position.pros,
        position.cons,
        position.alignmentNotes,
        JSON.stringify(position.tags),
        position.notes,
        position.createdAt,
        position.updatedAt,
      ]
    );

    for (const item of position.checklist) {
      await db.execute(
        `INSERT INTO checklist_items (id, position_id, label, is_done, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          item.id,
          position.id,
          item.label,
          item.isDone ? 1 : 0,
          item.sortOrder,
        ]
      );
    }

    for (const ev of position.events) {
      await db.execute(
        `INSERT INTO calendar_events (id, position_id, title, event_type, event_date, notes)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          ev.id,
          position.id,
          ev.title,
          ev.eventType,
          ev.eventDate,
          ev.notes,
        ]
      );
    }
  }
}

async function pushPositionsToTauriSyncFile(
  positions?: Position[]
): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const [{ invoke }, syncPath, list] = await Promise.all([
      import('@tauri-apps/api/core'),
      getConfiguredSyncFilePath(),
      positions ? Promise.resolve(positions) : listPositions(),
    ]);
    const res = await invoke<{ ok: boolean; mtimeMs: number; path: string }>(
      'write_sync_positions',
      {
        positions: list,
        customPath: syncPath || null,
      }
    );
    if (res && typeof res.mtimeMs === 'number') {
      lastSyncedMtimeMs = res.mtimeMs;
    }
  } catch {
    // Ignore sync write errors so local SQLite operations never fail
  }
}

function canUseDevSync(): boolean {
  return (
    !isTauriRuntime() &&
    typeof window !== 'undefined' &&
    typeof fetch !== 'undefined' &&
    window.location.protocol.startsWith('http')
  );
}

async function pushPositionsToSyncFile(positions: Position[]): Promise<void> {
  if (!canUseDevSync()) return;
  try {
    const res = await fetch('/api/sync/positions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(positions),
    });
    if (res.ok) {
      const data = (await res.json()) as { mtimeMs?: number };
      if (typeof data.mtimeMs === 'number') {
        lastSyncedMtimeMs = data.mtimeMs;
      }
    }
  } catch {
    // Offline / static preview — localStorage remains the source of truth
  }
}

/**
 * Checks `my-phd/positions.json` for external updates (e.g., written by Antigravity).
 * Works in both the installed Tauri desktop app and browser dev mode.
 * Returns the updated Position[] if the file changed, or null if unchanged.
 */
export async function pollExternalSync(): Promise<Position[] | null> {
  if (isTauriRuntime()) {
    try {
      const [{ invoke }, syncPath] = await Promise.all([
        import('@tauri-apps/api/core'),
        getConfiguredSyncFilePath(),
      ]);
      const data = await invoke<{
        exists: boolean;
        mtimeMs: number;
        path: string;
        positions: Partial<Position>[];
      }>('read_sync_positions', {
        customPath: syncPath || null,
      });

      if (!data.exists) {
        const local = await listPositions();
        if (local.length > 0) {
          await pushPositionsToTauriSyncFile(local);
        }
        return null;
      }

      if (data.mtimeMs > lastSyncedMtimeMs) {
        lastSyncedMtimeMs = data.mtimeMs;
        const normalized = Array.isArray(data.positions)
          ? data.positions.map(normalizePosition)
          : [];
        await replaceSqlitePositions(normalized);
        return normalized;
      }
      return null;
    } catch {
      return null;
    }
  }

  if (!canUseDevSync()) return null;
  try {
    const res = await fetch('/api/sync/positions');
    if (!res.ok) return null;
    const data = (await res.json()) as {
      exists: boolean;
      mtimeMs: number;
      positions: Position[];
    };

    if (!data.exists) {
      // Seed my-phd/positions.json from browser localStorage on first run
      const local = readLsPositions();
      if (local.length > 0) {
        await pushPositionsToSyncFile(local);
      }
      return null;
    }

    if (data.mtimeMs > lastSyncedMtimeMs) {
      lastSyncedMtimeMs = data.mtimeMs;
      const normalized = data.positions.map(normalizePosition);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LS_POSITIONS_KEY, JSON.stringify(normalized));
      }
      return normalized;
    }
    return null;
  } catch {
    return null;
  }
}

function readLsPositions(): Position[] {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(LS_POSITIONS_KEY);
  const parsed = raw ? safeParseJson<Position[]>(raw, []) : [];
  return parsed.map((p) => ({ ...p, result: p.result ?? 'pending' }));
}

function writeLsPositions(positions: Position[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(LS_POSITIONS_KEY, JSON.stringify(positions));
  void pushPositionsToSyncFile(positions);
}

function readLsSettings(): AppSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
  const raw = localStorage.getItem(LS_SETTINGS_KEY);
  return raw
    ? { ...DEFAULT_SETTINGS, ...safeParseJson<Partial<AppSettings>>(raw, {}) }
    : { ...DEFAULT_SETTINGS };
}

function writeLsSettings(settings: AppSettings): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
}

// ---------- Public Repository API ----------

export async function listPositions(): Promise<Position[]> {
  if (!isTauriRuntime()) {
    return readLsPositions();
  }

  const db = await getSqlDb();
  const [posRows, checkRows, eventRows] = await Promise.all([
    db.select<SqlPositionRow[]>(
      'SELECT * FROM positions ORDER BY updated_at DESC'
    ),
    db.select<SqlChecklistRow[]>(
      'SELECT * FROM checklist_items ORDER BY sort_order ASC'
    ),
    db.select<SqlEventRow[]>(
      'SELECT * FROM calendar_events ORDER BY event_date ASC'
    ),
  ]);

  const checklistByPos = new Map<string, ChecklistItem[]>();
  for (const row of checkRows) {
    const list = checklistByPos.get(row.position_id) ?? [];
    list.push({
      id: row.id,
      positionId: row.position_id,
      label: row.label,
      isDone: Boolean(row.is_done),
      sortOrder: row.sort_order,
    });
    checklistByPos.set(row.position_id, list);
  }

  const eventsByPos = new Map<string, CalendarEvent[]>();
  for (const row of eventRows) {
    const list = eventsByPos.get(row.position_id) ?? [];
    list.push({
      id: row.id,
      positionId: row.position_id,
      title: row.title,
      eventType: row.event_type,
      eventDate: row.event_date,
      notes: row.notes,
    });
    eventsByPos.set(row.position_id, list);
  }

  return posRows.map((row) => ({
    id: row.id,
    title: row.title,
    university: row.university,
    country: row.country,
    city: row.city,
    positionType: row.position_type,
    status: row.status,
    result: row.result ?? 'pending',
    deadline: row.deadline,
    isRollingDeadline: Boolean(row.is_rolling_deadline),
    url: row.url,
    fitScore: row.fit_score,
    priority: row.priority,
    pros: row.pros,
    cons: row.cons,
    alignmentNotes: row.alignment_notes,
    tags: safeParseJson<string[]>(row.tags, []),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    checklist: checklistByPos.get(row.id) ?? [],
    events: eventsByPos.get(row.id) ?? [],
  }));
}

export async function createPosition(input: PositionInput): Promise<Position> {
  const now = new Date().toISOString();
  const id = generateId();

  const checklist: ChecklistItem[] = (input.checklist ?? []).map((item, idx) => ({
    id: generateId(),
    positionId: id,
    label: item.label,
    isDone: Boolean(item.isDone),
    sortOrder: idx,
  }));

  const events: CalendarEvent[] = (input.events ?? []).map((ev) => ({
    id: generateId(),
    positionId: id,
    title: ev.title,
    eventType: ev.eventType,
    eventDate: ev.eventDate,
    notes: ev.notes,
  }));

  const position: Position = {
    id,
    title: input.title,
    university: input.university,
    country: input.country,
    city: input.city,
    positionType: input.positionType,
    status: input.status,
    result: input.result ?? 'pending',
    deadline: input.deadline,
    isRollingDeadline: input.isRollingDeadline,
    url: input.url,
    fitScore: input.fitScore,
    priority: input.priority,
    pros: input.pros,
    cons: input.cons,
    alignmentNotes: input.alignmentNotes,
    tags: input.tags,
    notes: input.notes,
    createdAt: now,
    updatedAt: now,
    checklist,
    events,
  };

  if (!isTauriRuntime()) {
    const existing = readLsPositions();
    writeLsPositions([position, ...existing]);
    return position;
  }

  const db = await getSqlDb();
  await db.execute(
    `INSERT INTO positions (
      id, title, university, country, city, position_type, status, result,
      deadline, is_rolling_deadline, url, fit_score, priority,
      pros, cons, alignment_notes, tags, notes, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
    [
      position.id,
      position.title,
      position.university,
      position.country,
      position.city,
      position.positionType,
      position.status,
      position.result,
      position.deadline,
      position.isRollingDeadline ? 1 : 0,
      position.url,
      position.fitScore,
      position.priority,
      position.pros,
      position.cons,
      position.alignmentNotes,
      JSON.stringify(position.tags),
      position.notes,
      position.createdAt,
      position.updatedAt,
    ]
  );

  for (const item of checklist) {
    await db.execute(
      `INSERT INTO checklist_items (id, position_id, label, is_done, sort_order)
       VALUES ($1, $2, $3, $4, $5)`,
      [item.id, item.positionId, item.label, item.isDone ? 1 : 0, item.sortOrder]
    );
  }

  for (const ev of events) {
    await db.execute(
      `INSERT INTO calendar_events (id, position_id, title, event_type, event_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ev.id, ev.positionId, ev.title, ev.eventType, ev.eventDate, ev.notes]
    );
  }

  void pushPositionsToTauriSyncFile();
  return position;
}

export async function updatePosition(
  id: string,
  patch: Partial<
    Omit<Position, 'id' | 'createdAt' | 'updatedAt' | 'checklist' | 'events'>
  >
): Promise<void> {
  const now = new Date().toISOString();

  if (!isTauriRuntime()) {
    const positions = readLsPositions().map((p) =>
      p.id === id ? { ...p, ...patch, updatedAt: now } : p
    );
    writeLsPositions(positions);
    return;
  }

  const db = await getSqlDb();
  const existing = (
    await db.select<SqlPositionRow[]>('SELECT * FROM positions WHERE id = $1', [
      id,
    ])
  )[0];
  if (!existing) return;

  const merged = {
    title: patch.title ?? existing.title,
    university: patch.university ?? existing.university,
    country: patch.country ?? existing.country,
    city: patch.city ?? existing.city,
    positionType: patch.positionType ?? existing.position_type,
    status: patch.status ?? existing.status,
    result: patch.result ?? existing.result ?? 'pending',
    deadline:
      patch.deadline !== undefined ? patch.deadline : existing.deadline,
    isRollingDeadline:
      patch.isRollingDeadline !== undefined
        ? patch.isRollingDeadline
        : Boolean(existing.is_rolling_deadline),
    url: patch.url ?? existing.url,
    fitScore: patch.fitScore ?? existing.fit_score,
    priority: patch.priority ?? existing.priority,
    pros: patch.pros ?? existing.pros,
    cons: patch.cons ?? existing.cons,
    alignmentNotes: patch.alignmentNotes ?? existing.alignment_notes,
    tags:
      patch.tags !== undefined
        ? JSON.stringify(patch.tags)
        : existing.tags,
    notes: patch.notes ?? existing.notes,
  };

  await db.execute(
    `UPDATE positions SET
      title=$1, university=$2, country=$3, city=$4, position_type=$5, status=$6,
      result=$7, deadline=$8, is_rolling_deadline=$9, url=$10, fit_score=$11, priority=$12,
      pros=$13, cons=$14, alignment_notes=$15, tags=$16, notes=$17, updated_at=$18
     WHERE id=$19`,
    [
      merged.title,
      merged.university,
      merged.country,
      merged.city,
      merged.positionType,
      merged.status,
      merged.result,
      merged.deadline,
      merged.isRollingDeadline ? 1 : 0,
      merged.url,
      merged.fitScore,
      merged.priority,
      merged.pros,
      merged.cons,
      merged.alignmentNotes,
      merged.tags,
      merged.notes,
      now,
      id,
    ]
  );
  void pushPositionsToTauriSyncFile();
}

export async function deletePosition(id: string): Promise<void> {
  if (!isTauriRuntime()) {
    writeLsPositions(readLsPositions().filter((p) => p.id !== id));
    return;
  }

  const db = await getSqlDb();
  await db.execute('DELETE FROM checklist_items WHERE position_id = $1', [id]);
  await db.execute('DELETE FROM calendar_events WHERE position_id = $1', [id]);
  await db.execute('DELETE FROM positions WHERE id = $1', [id]);
  void pushPositionsToTauriSyncFile();
}

// ---------- Checklist ----------

export async function addChecklistItem(
  positionId: string,
  label: string
): Promise<ChecklistItem> {
  const id = generateId();

  if (!isTauriRuntime()) {
    const positions = readLsPositions();
    let created: ChecklistItem = {
      id,
      positionId,
      label,
      isDone: false,
      sortOrder: 0,
    };
    const updated = positions.map((p) => {
      if (p.id !== positionId) return p;
      created = {
        id,
        positionId,
        label,
        isDone: false,
        sortOrder: p.checklist.length,
      };
      return {
        ...p,
        updatedAt: new Date().toISOString(),
        checklist: [...p.checklist, created],
      };
    });
    writeLsPositions(updated);
    return created;
  }

  const db = await getSqlDb();
  const countRow = await db.select<Array<{ cnt: number }>>(
    'SELECT COUNT(*) as cnt FROM checklist_items WHERE position_id = $1',
    [positionId]
  );
  const sortOrder = countRow[0]?.cnt ?? 0;
  await db.execute(
    `INSERT INTO checklist_items (id, position_id, label, is_done, sort_order)
     VALUES ($1, $2, $3, 0, $4)`,
    [id, positionId, label, sortOrder]
  );
  await db.execute('UPDATE positions SET updated_at = $1 WHERE id = $2', [
    new Date().toISOString(),
    positionId,
  ]);
  void pushPositionsToTauriSyncFile();
  return { id, positionId, label, isDone: false, sortOrder };
}

export async function toggleChecklistItem(
  positionId: string,
  itemId: string,
  isDone: boolean
): Promise<void> {
  if (!isTauriRuntime()) {
    const updated = readLsPositions().map((p) =>
      p.id === positionId
        ? {
            ...p,
            updatedAt: new Date().toISOString(),
            checklist: p.checklist.map((c) =>
              c.id === itemId ? { ...c, isDone } : c
            ),
          }
        : p
    );
    writeLsPositions(updated);
    return;
  }

  const db = await getSqlDb();
  await db.execute('UPDATE checklist_items SET is_done = $1 WHERE id = $2', [
    isDone ? 1 : 0,
    itemId,
  ]);
  await db.execute('UPDATE positions SET updated_at = $1 WHERE id = $2', [
    new Date().toISOString(),
    positionId,
  ]);
  void pushPositionsToTauriSyncFile();
}

export async function deleteChecklistItem(
  positionId: string,
  itemId: string
): Promise<void> {
  if (!isTauriRuntime()) {
    const updated = readLsPositions().map((p) =>
      p.id === positionId
        ? {
            ...p,
            updatedAt: new Date().toISOString(),
            checklist: p.checklist.filter((c) => c.id !== itemId),
          }
        : p
    );
    writeLsPositions(updated);
    return;
  }

  const db = await getSqlDb();
  await db.execute('DELETE FROM checklist_items WHERE id = $1', [itemId]);
  void pushPositionsToTauriSyncFile();
}

// ---------- Calendar Events ----------

export async function addCalendarEvent(
  positionId: string,
  event: Omit<CalendarEvent, 'id' | 'positionId'>
): Promise<CalendarEvent> {
  const created: CalendarEvent = {
    id: generateId(),
    positionId,
    ...event,
  };

  if (!isTauriRuntime()) {
    const updated = readLsPositions().map((p) =>
      p.id === positionId
        ? {
            ...p,
            updatedAt: new Date().toISOString(),
            events: [...p.events, created].sort((a, b) =>
              a.eventDate.localeCompare(b.eventDate)
            ),
          }
        : p
    );
    writeLsPositions(updated);
    return created;
  }

  const db = await getSqlDb();
  await db.execute(
    `INSERT INTO calendar_events (id, position_id, title, event_type, event_date, notes)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      created.id,
      created.positionId,
      created.title,
      created.eventType,
      created.eventDate,
      created.notes,
    ]
  );
  void pushPositionsToTauriSyncFile();
  return created;
}

export async function deleteCalendarEvent(
  positionId: string,
  eventId: string
): Promise<void> {
  if (!isTauriRuntime()) {
    const updated = readLsPositions().map((p) =>
      p.id === positionId
        ? { ...p, events: p.events.filter((e) => e.id !== eventId) }
        : p
    );
    writeLsPositions(updated);
    return;
  }

  const db = await getSqlDb();
  await db.execute('DELETE FROM calendar_events WHERE id = $1', [eventId]);
  void pushPositionsToTauriSyncFile();
}

// ---------- Settings ----------

export async function getSettings(): Promise<AppSettings> {
  if (!isTauriRuntime()) {
    return readLsSettings();
  }

  const db = await getSqlDb();
  const rows = await db.select<SqlSettingRow[]>('SELECT * FROM app_settings');
  const map = new Map(rows.map((r) => [r.key, r.value]));

  return {
    theme: (map.get('theme') as AppSettings['theme']) ?? DEFAULT_SETTINGS.theme,
    notificationsEnabled: map.has('notificationsEnabled')
      ? map.get('notificationsEnabled') === 'true'
      : DEFAULT_SETTINGS.notificationsEnabled,
    notifyThresholds: map.has('notifyThresholds')
      ? safeParseJson<number[]>(
          map.get('notifyThresholds')!,
          DEFAULT_SETTINGS.notifyThresholds
        )
      : DEFAULT_SETTINGS.notifyThresholds,
    lastNotifiedDate: map.get('lastNotifiedDate') || null,
    syncFilePath: map.get('syncFilePath') ?? DEFAULT_SETTINGS.syncFilePath,
  };
}

export async function saveSettings(
  patch: Partial<AppSettings>
): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = { ...current, ...patch };
  if (patch.syncFilePath !== undefined) {
    cachedSyncFilePath = next.syncFilePath;
    resetSyncTracking();
  }

  if (!isTauriRuntime()) {
    writeLsSettings(next);
    return next;
  }

  const db = await getSqlDb();
  const entries: Array<[string, string]> = [
    ['theme', next.theme],
    ['notificationsEnabled', String(next.notificationsEnabled)],
    ['notifyThresholds', JSON.stringify(next.notifyThresholds)],
    ['lastNotifiedDate', next.lastNotifiedDate ?? ''],
    ['syncFilePath', next.syncFilePath ?? ''],
  ];

  for (const [key, value] of entries) {
    await db.execute(
      `INSERT INTO app_settings (key, value) VALUES ($1, $2)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value]
    );
  }

  return next;
}

// ---------- Backup & Restore ----------

export async function exportJsonBundle(): Promise<ExportBundle> {
  const [positions, settings] = await Promise.all([
    listPositions(),
    getSettings(),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    positions,
    settings,
  };
}

export async function importJsonBundle(
  bundle: ExportBundle,
  mode: 'replace' | 'merge' = 'merge'
): Promise<number> {
  if (!bundle || !Array.isArray(bundle.positions)) {
    throw new Error('Invalid backup file format.');
  }

  if (mode === 'replace') {
    const existing = await listPositions();
    for (const pos of existing) {
      await deletePosition(pos.id);
    }
  }

  let count = 0;
  for (const pos of bundle.positions) {
    await createPosition({
      title: pos.title,
      university: pos.university,
      country: pos.country,
      city: pos.city ?? '',
      positionType: pos.positionType ?? 'advertised_position',
      status: pos.status ?? 'saved',
      result: pos.result ?? 'pending',
      deadline: pos.deadline ?? null,
      isRollingDeadline: Boolean(pos.isRollingDeadline),
      url: pos.url ?? '',
      fitScore: pos.fitScore ?? 3,
      priority: pos.priority ?? 'medium',
      pros: pos.pros ?? '',
      cons: pos.cons ?? '',
      alignmentNotes: pos.alignmentNotes ?? '',
      tags: Array.isArray(pos.tags) ? pos.tags : [],
      notes: pos.notes ?? '',
      checklist: (pos.checklist ?? []).map((c) => ({
        label: c.label,
        isDone: Boolean(c.isDone),
      })),
      events: (pos.events ?? []).map((e) => ({
        title: e.title,
        eventType: e.eventType,
        eventDate: e.eventDate,
        notes: e.notes ?? '',
      })),
    });
    count += 1;
  }

  if (bundle.settings) {
    await saveSettings(bundle.settings);
  }

  return count;
}
