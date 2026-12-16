import { useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Upload, X } from 'lucide-react';
import { ExportBundle, Position } from '../types/phd';
import { exportJsonBundle, importJsonBundle, isTauriRuntime } from '../lib/db';
import { exportPositionsToCsv } from '../lib/csv';
import { toIsoDate } from '../lib/urgency';

interface BackupModalProps {
  isOpen: boolean;
  positions: Position[];
  onClose: () => void;
  onRestored: () => Promise<void>;
}

async function saveTextFile(
  defaultName: string,
  content: string,
  mime: string,
  filterExt: string
) {
  if (isTauriRuntime()) {
    const [{ save }, { writeTextFile }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
    ]);
    const path = await save({
      defaultPath: defaultName,
      filters: [{ name: filterExt.toUpperCase(), extensions: [filterExt] }],
    });
    if (path) {
      await writeTextFile(path, content);
      return true;
    }
    return false;
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultName;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

export function BackupModal({
  isOpen,
  positions,
  onClose,
  onRestored,
}: BackupModalProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const dateTag = toIsoDate(new Date());

  const handleExportJson = async () => {
    setError(null);
    try {
      const bundle = await exportJsonBundle();
      const saved = await saveTextFile(
        `phd-track-backup-${dateTag}.json`,
        JSON.stringify(bundle, null, 2),
        'application/json',
        'json'
      );
      if (saved) setMessage('JSON backup exported.');
    } catch {
      setError('Failed to export JSON backup.');
    }
  };

  const handleExportCsv = async () => {
    setError(null);
    try {
      const csv = exportPositionsToCsv(positions);
      const saved = await saveTextFile(
        `phd-track-positions-${dateTag}.csv`,
        csv,
        'text/csv',
        'csv'
      );
      if (saved) setMessage('CSV exported.');
    } catch {
      setError('Failed to export CSV.');
    }
  };

  const handleRestoreJson = async (file: File) => {
    setError(null);
    setMessage(null);
    try {
      const raw = await file.text();
      const bundle = JSON.parse(raw) as ExportBundle;
      const count = await importJsonBundle(bundle, 'merge');
      await onRestored();
      setMessage(`Restored ${count} positions from backup.`);
    } catch {
      setError('Invalid backup JSON file.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Download size={16} className="text-indigo-500" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Backup & Export
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Your data is stored locally on your device. Export a full JSON
            backup anytime or export a flat CSV for spreadsheets.
          </p>

          {message && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3.5 py-2.5 text-left transition hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
          >
            <div className="flex items-center gap-2.5">
              <FileJson size={17} className="text-indigo-500" />
              <div>
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Export Full JSON Backup
                </div>
                <div className="text-[11px] text-zinc-400">
                  Includes checklists, calendar events, notes & settings
                </div>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3.5 py-2.5 text-left transition hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
          >
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet size={17} className="text-emerald-500" />
              <div>
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Export Positions to CSV
                </div>
                <div className="text-[11px] text-zinc-400">
                  Compatible with Google Sheets & Excel ({positions.length} rows)
                </div>
              </div>
            </div>
          </button>

          <label className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-dashed border-zinc-300 px-3.5 py-2.5 text-left transition hover:border-indigo-400 hover:bg-indigo-50/20 dark:border-zinc-700 dark:hover:bg-indigo-950/20">
            <div className="flex items-center gap-2.5">
              <Upload size={17} className="text-zinc-500" />
              <div>
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Restore from JSON Backup
                </div>
                <div className="text-[11px] text-zinc-400">
                  Merges positions from a previous backup file
                </div>
              </div>
            </div>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleRestoreJson(file);
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}
