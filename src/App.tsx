import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ApplicationResult,
  AppSettings,
  CalendarEvent,
  DEFAULT_SETTINGS,
  Position,
  PositionInput,
  PositionStatus,
} from './types/phd';
import {
  addCalendarEvent,
  addChecklistItem,
  createPosition,
  deleteCalendarEvent,
  deleteChecklistItem,
  deletePosition,
  getSettings,
  listPositions,
  pollExternalSync,
  saveSettings,
  toggleChecklistItem,
  updatePosition,
} from './lib/db';
import { getPositionUrgency } from './lib/urgency';
import { computePositionEnrichment } from './lib/euLocations';
import { checkAndNotifyDeadlines } from './lib/notifications';
import { getSamplePositions } from './lib/sampleData';
import { ActiveTab, Sidebar } from './components/Sidebar';
import { PositionsTable } from './components/PositionsTable';
import { PositionDrawer } from './components/PositionDrawer';
import { CalendarView } from './components/CalendarView';
import { CsvImportModal } from './components/CsvImportModal';
import { BackupModal } from './components/BackupModal';
import { SettingsModal } from './components/SettingsModal';

export default function App() {
  const [positions, setPositions] = useState<Position[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<ActiveTab>('positions');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [csvOpen, setCsvOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const refreshPositions = useCallback(async () => {
    const data = await listPositions();
    setPositions(data);
    return data;
  }, []);

  // Initial load & daily deadline notification check + live sync with my-phd/positions.json
  useEffect(() => {
    let active = true;
    (async () => {
      const [synced, loadedSettings] = await Promise.all([
        pollExternalSync(),
        getSettings(),
      ]);
      const loadedPositions = synced ?? (await listPositions());
      if (!active) return;
      setPositions(loadedPositions);
      setSettings(loadedSettings);
      await checkAndNotifyDeadlines(loadedPositions, loadedSettings);
    })();

    const interval = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const updated = await pollExternalSync();
      if (active && updated) {
        setPositions(updated);
      }
    }, 3000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  // Apply light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia(
      '(prefers-color-scheme: dark)'
    ).matches;
    const isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && prefersDark);
    root.classList.toggle('dark', isDark);
  }, [settings.theme]);

  const selectedPosition = useMemo(
    () => positions.find((p) => p.id === selectedId) ?? null,
    [positions, selectedId]
  );

  const urgentCount = useMemo(
    () =>
      positions.filter((p) => {
        const u = getPositionUrgency(p);
        return (
          u.level === 'due_now' || u.level === 'critical' || u.level === 'soon'
        );
      }).length,
    [positions]
  );

  const handleToggleTheme = async () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    const nextTheme = isDarkNow ? 'light' : 'dark';
    const next = await saveSettings({ theme: nextTheme });
    setSettings(next);
  };

  const handleSaveSettings = async (patch: Partial<AppSettings>) => {
    const next = await saveSettings(patch);
    setSettings(next);
    if (patch.syncFilePath !== undefined) {
      const synced = await pollExternalSync();
      if (synced) {
        setPositions(synced);
      }
    }
  };

  const handleOpenNew = () => {
    setSelectedId(null);
    setDrawerOpen(true);
  };

  const handleSelectPosition = (pos: Position) => {
    setSelectedId(pos.id);
    setDrawerOpen(true);
  };

  const handleCreatePosition = async (input: PositionInput) => {
    const created = await createPosition(input);
    await refreshPositions();
    setSelectedId(created.id);
  };

  const handleUpdatePosition = async (
    id: string,
    patch: Partial<
      Omit<Position, 'id' | 'createdAt' | 'updatedAt' | 'checklist' | 'events'>
    >
  ) => {
    // Optimistic update for snappy typing
    setPositions((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      )
    );
    await updatePosition(id, patch);
  };

  const handleQuickStatusChange = (id: string, status: PositionStatus) => {
    void handleUpdatePosition(id, { status });
  };

  const handleQuickResultChange = (id: string, result: ApplicationResult) => {
    void handleUpdatePosition(id, { result });
  };

  const handleDeletePosition = async (id: string) => {
    await deletePosition(id);
    setDrawerOpen(false);
    setSelectedId(null);
    await refreshPositions();
  };

  const handleAddChecklist = async (positionId: string, label: string) => {
    await addChecklistItem(positionId, label);
    await refreshPositions();
  };

  const handleToggleChecklist = async (
    positionId: string,
    itemId: string,
    isDone: boolean
  ) => {
    await toggleChecklistItem(positionId, itemId, isDone);
    await refreshPositions();
  };

  const handleDeleteChecklist = async (positionId: string, itemId: string) => {
    await deleteChecklistItem(positionId, itemId);
    await refreshPositions();
  };

  const handleAddEvent = async (
    positionId: string,
    event: Omit<CalendarEvent, 'id' | 'positionId'>
  ) => {
    await addCalendarEvent(positionId, event);
    await refreshPositions();
  };

  const handleDeleteEvent = async (positionId: string, eventId: string) => {
    await deleteCalendarEvent(positionId, eventId);
    await refreshPositions();
  };

  const handleImportCsvPositions = async (items: PositionInput[]) => {
    for (const item of items) {
      await createPosition(item);
    }
    await refreshPositions();
  };

  const handleLoadSampleData = async () => {
    for (const item of getSamplePositions()) {
      await createPosition(item);
    }
    await refreshPositions();
  };

  const handleAutoEnrich = async (): Promise<number> => {
    let updatedCount = 0;
    for (const pos of positions) {
      const patch = computePositionEnrichment(pos);
      if (patch) {
        await updatePosition(pos.id, patch);
        updatedCount += 1;
      }
    }
    if (updatedCount > 0) {
      await refreshPositions();
    }
    return updatedCount;
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        totalCount={positions.length}
        urgentCount={urgentCount}
        theme={
          document.documentElement.classList.contains('dark') ? 'dark' : 'light'
        }
        onToggleTheme={() => void handleToggleTheme()}
        onNewPosition={handleOpenNew}
        onOpenCsvImport={() => setCsvOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 overflow-hidden">
        {activeTab === 'positions' ? (
          <PositionsTable
            positions={positions}
            selectedId={selectedId}
            onSelect={handleSelectPosition}
            onQuickStatusChange={handleQuickStatusChange}
            onQuickResultChange={handleQuickResultChange}
            onNewPosition={handleOpenNew}
            onOpenCsvImport={() => setCsvOpen(true)}
            onLoadSampleData={() => void handleLoadSampleData()}
            onAutoEnrich={handleAutoEnrich}
          />
        ) : (
          <CalendarView
            positions={positions}
            onSelectPosition={handleSelectPosition}
          />
        )}
      </main>

      <PositionDrawer
        position={selectedPosition}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreate={handleCreatePosition}
        onUpdate={handleUpdatePosition}
        onDelete={handleDeletePosition}
        onAddChecklistItem={handleAddChecklist}
        onToggleChecklistItem={handleToggleChecklist}
        onDeleteChecklistItem={handleDeleteChecklist}
        onAddEvent={handleAddEvent}
        onDeleteEvent={handleDeleteEvent}
      />

      <CsvImportModal
        isOpen={csvOpen}
        onClose={() => setCsvOpen(false)}
        onImport={handleImportCsvPositions}
      />

      <BackupModal
        isOpen={backupOpen}
        positions={positions}
        onClose={() => setBackupOpen(false)}
        onRestored={async () => {
          await refreshPositions();
        }}
      />

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
