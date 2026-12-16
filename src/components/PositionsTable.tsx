import { useMemo, useState } from 'react';
import {
  ColumnDef,
  SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  ArrowUpDown,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  ApplicationResult,
  POSITION_TYPE_LABELS,
  Position,
  PositionStatus,
  PositionType,
  Priority,
  PRIORITY_LABELS,
  RESULT_LABELS,
  RESULT_ORDER,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../types/phd';
import { getPositionUrgency } from '../lib/urgency';
import { openExternalUrl } from '../lib/notifications';
import {
  PriorityBadge,
  StarRating,
  StatusBadge,
  TypeBadge,
  UrgencyPill,
} from './Badges';

interface PositionsTableProps {
  positions: Position[];
  selectedId: string | null;
  onSelect: (position: Position) => void;
  onQuickStatusChange: (id: string, status: PositionStatus) => void;
  onQuickResultChange: (id: string, result: ApplicationResult) => void;
  onNewPosition: () => void;
  onOpenCsvImport: () => void;
  onLoadSampleData: () => void;
  onAutoEnrich: () => Promise<number>;
}

export function PositionsTable({
  positions,
  selectedId,
  onSelect,
  onQuickStatusChange,
  onQuickResultChange,
  onNewPosition,
  onOpenCsvImport,
  onLoadSampleData,
  onAutoEnrich,
}: PositionsTableProps) {
  const [enrichNotice, setEnrichNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PositionStatus | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<PositionType | 'all'>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'deadline', desc: false },
  ]);

  const countries = useMemo(() => {
    const set = new Set(positions.map((p) => p.country).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [positions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return positions.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (typeFilter !== 'all' && p.positionType !== typeFilter) return false;
      if (countryFilter !== 'all' && p.country !== countryFilter) return false;
      if (priorityFilter !== 'all' && p.priority !== priorityFilter) return false;
      if (q) {
        const haystack = [
          p.title,
          p.university,
          p.country,
          p.city,
          p.notes,
          ...p.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [positions, search, statusFilter, typeFilter, countryFilter, priorityFilter]);

  const hasFilters =
    search !== '' ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    countryFilter !== 'all' ||
    priorityFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setTypeFilter('all');
    setCountryFilter('all');
    setPriorityFilter('all');
  };

  const columns = useMemo<ColumnDef<Position>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Position & Institution',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="min-w-[220px] max-w-[340px]">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                  {p.title}
                </span>
                {p.url && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void openExternalUrl(p.url);
                    }}
                    className="shrink-0 text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                    title="Open application link"
                  >
                    <ExternalLink size={12} />
                  </button>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="truncate">{p.university}</span>
                {p.tags.length > 0 && (
                  <span className="truncate text-[11px] text-indigo-600/80 dark:text-indigo-400/80">
                    · {p.tags.slice(0, 2).join(', ')}
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'country',
        header: 'Location',
        cell: ({ row }) => (
          <div className="whitespace-nowrap text-xs">
            <div className="font-medium text-zinc-800 dark:text-zinc-200">
              {row.original.country}
            </div>
            {row.original.city && (
              <div className="text-zinc-500 dark:text-zinc-400">
                {row.original.city}
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'positionType',
        header: 'Type',
        cell: ({ row }) => <TypeBadge type={row.original.positionType} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div onClick={(e) => e.stopPropagation()}>
              <select
                value={p.status}
                onChange={(e) =>
                  onQuickStatusChange(p.id, e.target.value as PositionStatus)
                }
                aria-label={`Status for ${p.title}`}
                className="cursor-pointer rounded-full border border-transparent bg-transparent py-0.5 text-xs font-medium focus:border-indigo-500 focus:outline-none"
              >
                {STATUS_ORDER.map((s) => (
                  <option
                    key={s}
                    value={s}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none hidden">
                <StatusBadge status={p.status} />
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'result',
        header: 'Result',
        cell: ({ row }) => {
          const p = row.original;
          const res = p.result ?? 'pending';
          const colorCls =
            res === 'rejected'
              ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800'
              : res === 'offer'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                : res === 'interview'
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                  : res === 'waitlist'
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
                    : 'bg-transparent text-zinc-400 border-transparent dark:text-zinc-500';
          return (
            <div onClick={(e) => e.stopPropagation()}>
              <select
                value={res}
                onChange={(e) =>
                  onQuickResultChange(
                    p.id,
                    e.target.value as ApplicationResult
                  )
                }
                aria-label={`Result for ${p.title}`}
                className={`cursor-pointer rounded-full border px-2 py-0.5 text-xs font-medium focus:border-indigo-500 focus:outline-none ${colorCls}`}
              >
                {RESULT_ORDER.map((r) => (
                  <option
                    key={r}
                    value={r}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {r === 'pending' ? '—' : RESULT_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          );
        },
      },
      {
        id: 'deadline',
        header: 'Deadline',
        accessorFn: (row) => {
          if (row.isRollingDeadline) return '9999-12-30';
          return row.deadline ?? '9999-12-31';
        },
        cell: ({ row }) => {
          const urgency = getPositionUrgency(row.original);
          return <UrgencyPill urgency={urgency} />;
        },
      },
      {
        id: 'checklist',
        header: 'Checklist',
        accessorFn: (row) => {
          if (row.checklist.length === 0) return -1;
          return (
            row.checklist.filter((c) => c.isDone).length / row.checklist.length
          );
        },
        cell: ({ row }) => {
          const items = row.original.checklist;
          if (items.length === 0) {
            return (
              <span className="text-xs text-zinc-400 dark:text-zinc-500">—</span>
            );
          }
          const done = items.filter((c) => c.isDone).length;
          const pct = Math.round((done / items.length) * 100);
          return (
            <div className="flex w-20 items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    pct === 100 ? 'bg-emerald-500' : 'bg-indigo-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {done}/{items.length}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'fitScore',
        header: 'Fit & Priority',
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <StarRating value={row.original.fitScore} size={12} />
            <PriorityBadge priority={row.original.priority} />
          </div>
        ),
      },
    ],
    [onQuickStatusChange, onQuickResultChange]
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  // Empty state when user has zero positions
  if (positions.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Sparkles size={24} />
          </div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Track your EU PhD applications in one place
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Keep deadlines, document checklists, fit ratings, and notes organized
            locally — no messy spreadsheets.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onNewPosition}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus size={16} />
              Add First Position
            </button>
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Upload size={15} />
              Import Google Sheet CSV
            </button>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onLoadSampleData}
              className="text-xs font-medium text-indigo-600 underline-offset-4 hover:underline dark:text-indigo-400"
            >
              Or load 5 sample EU PhD positions to explore
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-zinc-200 px-6 py-3.5 dark:border-zinc-800">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, university, country, tags..."
            className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pr-3 pl-8 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as PositionStatus | 'all')
          }
          className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <option value="all">All Statuses</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) =>
            setTypeFilter(e.target.value as PositionType | 'all')
          }
          className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <option value="all">All Types</option>
          {(Object.keys(POSITION_TYPE_LABELS) as PositionType[]).map((t) => (
            <option key={t} value={t}>
              {POSITION_TYPE_LABELS[t]}
            </option>
          ))}
        </select>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <option value="all">All Countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as Priority | 'all')
          }
          className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <option value="all">All Priorities</option>
          {(['high', 'medium', 'low'] as Priority[]).map((pr) => (
            <option key={pr} value={pr}>
              {PRIORITY_LABELS[pr]} Priority
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X size={13} />
            Clear
          </button>
        )}

        <button
          type="button"
          onClick={async () => {
            const count = await onAutoEnrich();
            setEnrichNotice(
              count > 0
                ? `Auto-filled locations & details for ${count} position${count === 1 ? '' : 's'}.`
                : 'All positions already have locations and details filled.'
            );
            setTimeout(() => setEnrichNotice(null), 5000);
          }}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          title="Infer missing Country/City from university names, clean URLs, and prioritize upcoming deadlines"
        >
          <Sparkles size={13} />
          Auto-fill Details
        </button>
      </div>

      {enrichNotice && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-6 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          {enrichNotice}
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className="cursor-pointer select-none px-4 py-2.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  >
                    <div className="inline-flex items-center gap-1">
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                      <ArrowUpDown size={11} className="opacity-50" />
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-6 py-12 text-center text-sm text-zinc-500 dark:text-zinc-400"
                >
                  No positions match your current filters.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const isSelected = row.original.id === selectedId;
                return (
                  <tr
                    key={row.id}
                    onClick={() => onSelect(row.original)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 align-middle">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
