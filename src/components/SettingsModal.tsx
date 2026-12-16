import { useEffect, useState } from 'react';
import { Bell, FolderSync, X } from 'lucide-react';
import { AppSettings } from '../types/phd';
import { sendTestNotification } from '../lib/notifications';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
}

const THRESHOLD_OPTIONS = [30, 14, 7, 3, 1];

export function SettingsModal({
  isOpen,
  settings,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [syncPathDraft, setSyncPathDraft] = useState(settings.syncFilePath);
  const [syncSaved, setSyncSaved] = useState(false);

  useEffect(() => {
    setSyncPathDraft(settings.syncFilePath);
  }, [settings.syncFilePath, isOpen]);

  if (!isOpen) return null;

  const handleSaveSyncPath = async () => {
    await onSave({ syncFilePath: syncPathDraft.trim() });
    setSyncSaved(true);
    window.setTimeout(() => setSyncSaved(false), 2000);
  };

  const toggleThreshold = (day: number) => {
    const exists = settings.notifyThresholds.includes(day);
    const next = exists
      ? settings.notifyThresholds.filter((d) => d !== day)
      : [...settings.notifyThresholds, day].sort((a, b) => b - a);
    void onSave({ notifyThresholds: next });
  };

  const handleTest = async () => {
    const ok = await sendTestNotification();
    setTestStatus(
      ok
        ? 'Test notification sent!'
        : 'Notifications are blocked by OS/browser permissions.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-indigo-500" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Deadline Reminder Settings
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

        <div className="space-y-4 p-5">
          <label className="flex cursor-pointer items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Desktop Deadline Notifications
              </div>
              <div className="text-[11px] text-zinc-400">
                Notify once per day for active applications approaching deadline
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={(e) =>
                void onSave({ notificationsEnabled: e.target.checked })
              }
              className="h-4 w-4 rounded border-zinc-300 text-indigo-600"
            />
          </label>

          <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Remind me when deadline is within:
            </div>
            <div className="flex flex-wrap gap-2">
              {THRESHOLD_OPTIONS.map((day) => {
                const active = settings.notifyThresholds.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleThreshold(day)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-zinc-200 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400'
                    }`}
                  >
                    {day === 1 ? '1 day' : `${day} days`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <FolderSync size={14} className="text-indigo-500" />
              <span>Antigravity Live Sync File</span>
            </div>
            <div className="text-[11px] text-zinc-400">
              Leave blank to auto-sync with{' '}
              <code>~/Documents/PhDTrack-EU/my-phd/positions.json</code>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={syncPathDraft}
                onChange={(e) => setSyncPathDraft(e.target.value)}
                placeholder="~/Documents/PhDTrack-EU/my-phd/positions.json"
                className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={() => void handleSaveSyncPath()}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                {syncSaved ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => void handleTest()}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Send Test Notification
            </button>
            {testStatus && (
              <span className="text-[11px] text-zinc-500">{testStatus}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
