import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { ACTIVE_STATUSES, Position } from '../types/phd';
import {
  diffDaysFromToday,
  formatShortDate,
  getPositionUrgency,
  toIsoDate,
} from '../lib/urgency';
import { StatusBadge, UrgencyPill } from './Badges';

interface CalendarViewProps {
  positions: Position[];
  onSelectPosition: (position: Position) => void;
}

interface CalendarItem {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  sublabel: string;
  kind: 'deadline' | 'interview' | 'follow_up' | 'other';
  position: Position;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const KIND_PILL: Record<CalendarItem['kind'], string> = {
  deadline:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  interview:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  follow_up:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  other:
    'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
};

export function CalendarView({
  positions,
  onSelectPosition,
}: CalendarViewProps) {
  const today = new Date();
  const todayIso = toIsoDate(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    const push = (item: CalendarItem) => {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    };

    for (const pos of positions) {
      if (pos.deadline && !pos.isRollingDeadline) {
        push({
          id: `dl-${pos.id}`,
          date: pos.deadline,
          label: pos.university,
          sublabel: pos.title,
          kind: 'deadline',
          position: pos,
        });
      }
      for (const ev of pos.events) {
        push({
          id: `ev-${ev.id}`,
          date: ev.eventDate,
          label: `${ev.title} (${pos.university})`,
          sublabel: pos.title,
          kind: ev.eventType,
          position: pos,
        });
      }
    }
    return map;
  }, [positions]);

  // Build Monday-first calendar grid (6 weeks = 42 cells)
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const jsDay = firstOfMonth.getDay(); // 0=Sun..6=Sat
    const mondayOffset = (jsDay + 6) % 7;
    const startDate = new Date(viewYear, viewMonth, 1 - mondayOffset);

    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate() + idx
      );
      return {
        iso: toIsoDate(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === viewMonth,
        isToday: toIsoDate(d) === todayIso,
      };
    });
  }, [viewYear, viewMonth, todayIso]);

  // Timeline groups for active deadlines
  const timelineGroups = useMemo(() => {
    const overdue: Position[] = [];
    const next7: Position[] = [];
    const next30: Position[] = [];
    const later: Position[] = [];
    const rolling: Position[] = [];

    const active = positions.filter((p) => ACTIVE_STATUSES.has(p.status));

    for (const pos of active) {
      if (pos.isRollingDeadline) {
        rolling.push(pos);
        continue;
      }
      if (!pos.deadline) continue;
      const days = diffDaysFromToday(pos.deadline);
      if (days === null) continue;
      if (days < 0) overdue.push(pos);
      else if (days <= 7) next7.push(pos);
      else if (days <= 30) next30.push(pos);
      else later.push(pos);
    }

    const byDeadline = (a: Position, b: Position) =>
      (a.deadline ?? '').localeCompare(b.deadline ?? '');

    return [
      { key: 'overdue', title: 'Overdue', items: overdue.sort(byDeadline), accent: 'text-rose-600 dark:text-rose-400' },
      { key: 'next7', title: 'Due in Next 7 Days', items: next7.sort(byDeadline), accent: 'text-amber-600 dark:text-amber-400' },
      { key: 'next30', title: 'Next 30 Days', items: next30.sort(byDeadline), accent: 'text-sky-600 dark:text-sky-400' },
      { key: 'later', title: 'Later', items: later.sort(byDeadline), accent: 'text-zinc-600 dark:text-zinc-400' },
      { key: 'rolling', title: 'Rolling Deadlines', items: rolling, accent: 'text-zinc-500 dark:text-zinc-400' },
    ];
  }, [positions]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'en-GB',
    { month: 'long', year: 'numeric' }
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  return (
    <div className="flex h-full flex-col lg:flex-row">
      {/* Left: Monthly Calendar Grid */}
      <div className="flex flex-1 flex-col overflow-hidden border-r border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevMonth}
                className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="rounded-md border border-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="hidden items-center gap-3 text-[11px] text-zinc-500 sm:flex">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> Deadline
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Interview
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-500" /> Follow-up
            </span>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900/60">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2.5 py-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
            >
              {day}
            </div>
          ))}
        </div>

        {/* 6x7 day cells */}
        <div className="grid flex-1 grid-cols-7 grid-rows-6 overflow-y-auto">
          {calendarDays.map((cell) => {
            const dayItems = itemsByDate.get(cell.iso) ?? [];
            return (
              <div
                key={cell.iso}
                className={`min-h-[88px] border-r border-b border-zinc-100 p-1.5 dark:border-zinc-800/70 ${
                  cell.inMonth
                    ? 'bg-white dark:bg-zinc-950'
                    : 'bg-zinc-50/50 text-zinc-400 dark:bg-zinc-900/30 dark:text-zinc-600'
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium ${
                      cell.isToday
                        ? 'bg-indigo-600 text-white'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                </div>
                <div className="space-y-1">
                  {dayItems.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectPosition(item.position)}
                      title={`${item.label} — ${item.sublabel}`}
                      className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] font-medium transition hover:opacity-85 ${KIND_PILL[item.kind]}`}
                    >
                      {item.label}
                    </button>
                  ))}
                  {dayItems.length > 3 && (
                    <div className="px-1 text-[10px] text-zinc-400">
                      +{dayItems.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Upcoming Timeline */}
      <div className="w-full shrink-0 overflow-y-auto bg-zinc-50/40 p-5 lg:w-84 dark:bg-zinc-900/20">
        <div className="mb-4 flex items-center gap-2">
          <Clock size={15} className="text-indigo-500" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Active Deadlines Timeline
          </h3>
        </div>

        <div className="space-y-5">
          {timelineGroups.every((g) => g.items.length === 0) ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              No active application deadlines scheduled yet.
            </p>
          ) : (
            timelineGroups.map((group) =>
              group.items.length === 0 ? null : (
                <div key={group.key} className="space-y-2">
                  <h4
                    className={`text-[11px] font-semibold tracking-wider uppercase ${group.accent}`}
                  >
                    {group.title} ({group.items.length})
                  </h4>
                  <div className="space-y-2">
                    {group.items.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => onSelectPosition(pos)}
                        className="w-full rounded-lg border border-zinc-200 bg-white p-3 text-left shadow-2xs transition hover:border-indigo-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-indigo-600"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {pos.university}
                          </span>
                          <UrgencyPill urgency={getPositionUrgency(pos)} />
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {pos.title}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
                          <span>
                            {pos.country}
                            {pos.deadline ? ` · ${formatShortDate(pos.deadline)}` : ''}
                          </span>
                          <StatusBadge status={pos.status} />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )
            )
          )}
        </div>
      </div>
    </div>
  );
}
