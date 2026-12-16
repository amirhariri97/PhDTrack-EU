import {
  Bell,
  Calendar,
  Download,
  GraduationCap,
  Moon,
  Plus,
  Sun,
  Table2,
  Upload,
} from 'lucide-react';
import { ThemePreference } from '../types/phd';

export type ActiveTab = 'positions' | 'calendar';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  totalCount: number;
  urgentCount: number;
  theme: ThemePreference;
  onToggleTheme: () => void;
  onNewPosition: () => void;
  onOpenCsvImport: () => void;
  onOpenBackup: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  totalCount,
  urgentCount,
  theme,
  onToggleTheme,
  onNewPosition,
  onOpenCsvImport,
  onOpenBackup,
  onOpenSettings,
}: SidebarProps) {
  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900/60">
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
          <GraduationCap size={18} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            PhDTrack EU
          </h1>
          <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            Local PhD Tracker
          </p>
        </div>
      </div>

      {/* Primary Action */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={onNewPosition}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99]"
        >
          <Plus size={15} />
          New Position
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-2.5">
        <button
          type="button"
          onClick={() => onSelectTab('positions')}
          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition ${
            activeTab === 'positions'
              ? 'bg-zinc-200/80 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:bg-zinc-200/40 dark:text-zinc-400 dark:hover:bg-zinc-800/50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Table2 size={16} />
            Positions
          </span>
          <span className="rounded-md bg-zinc-200/80 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">
            {totalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('calendar')}
          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition ${
            activeTab === 'calendar'
              ? 'bg-zinc-200/80 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:bg-zinc-200/40 dark:text-zinc-400 dark:hover:bg-zinc-800/50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Calendar size={16} />
            Deadlines
          </span>
          {urgentCount > 0 && (
            <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              {urgentCount} due
            </span>
          )}
        </button>
      </nav>

      {/* Utilities */}
      <div className="space-y-1 border-t border-zinc-200 p-2.5 dark:border-zinc-800">
        <button
          type="button"
          onClick={onOpenCsvImport}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
        >
          <Upload size={14} />
          Import Google Sheet CSV
        </button>

        <button
          type="button"
          onClick={onOpenBackup}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
        >
          <Download size={14} />
          Backup & Export
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
        >
          <Bell size={14} />
          Reminder Settings
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        </button>
      </div>
    </aside>
  );
}
