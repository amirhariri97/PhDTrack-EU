import { Star } from 'lucide-react';
import {
  POSITION_TYPE_LABELS,
  PositionStatus,
  PositionType,
  Priority,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../types/phd';
import { UrgencyInfo } from '../lib/urgency';

const STATUS_STYLES: Record<PositionStatus, string> = {
  saved:
    'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700',
  preparing:
    'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  submitted:
    'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  interview:
    'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  offer:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  rejected:
    'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  withdrawn:
    'bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 line-through',
};

const TYPE_STYLES: Record<PositionType, string> = {
  advertised_position:
    'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300',
  doctoral_program:
    'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
  fellowship:
    'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
};

const URGENCY_STYLES: Record<UrgencyInfo['level'], string> = {
  overdue:
    'bg-transparent text-zinc-400 dark:text-zinc-500 border-transparent line-through decoration-zinc-400 dark:decoration-zinc-500',
  due_now:
    'bg-red-600 text-white border-red-700 dark:bg-red-600 dark:text-white dark:border-red-500 font-semibold shadow-2xs',
  critical:
    'bg-red-500/20 text-red-700 border-red-400 dark:bg-red-900/75 dark:text-red-200 dark:border-red-700 font-semibold',
  soon:
    'bg-red-500/12 text-red-600 border-red-300 dark:bg-red-950/75 dark:text-red-300 dark:border-red-800 font-medium',
  upcoming:
    'bg-red-50 text-red-600/90 border-red-200 dark:bg-red-950/45 dark:text-red-300/85 dark:border-red-900/80',
  approaching:
    'bg-red-50/50 text-red-500/80 border-red-100 dark:bg-red-950/20 dark:text-red-400/75 dark:border-red-950',
  normal:
    'bg-transparent text-zinc-600 dark:text-zinc-400 border-transparent',
  rolling:
    'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700',
  none: 'bg-transparent text-zinc-400 dark:text-zinc-500 border-transparent',
  closed:
    'bg-transparent text-zinc-400 dark:text-zinc-500 border-transparent',
};

const PRIORITY_DOT: Record<Priority, string> = {
  high: 'bg-rose-500',
  medium: 'bg-amber-500',
  low: 'bg-zinc-400',
};

export function StatusBadge({ status }: { status: PositionStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function TypeBadge({ type }: { type: PositionType }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${TYPE_STYLES[type]}`}
    >
      {POSITION_TYPE_LABELS[type]}
    </span>
  );
}

export function UrgencyPill({ urgency }: { urgency: UrgencyInfo }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs whitespace-nowrap ${URGENCY_STYLES[urgency.level]}`}
    >
      {urgency.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
      <span className={`h-2 w-2 rounded-full ${PRIORITY_DOT[priority]}`} />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function StarRating({
  value,
  onChange,
  size = 14,
}: {
  value: number;
  onChange?: (val: number) => void;
  size?: number;
}) {
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= value;
        if (onChange) {
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className="rounded p-0.5 transition hover:scale-110 focus:outline-none"
              aria-label={`Set fit rating to ${n}`}
            >
              <Star
                size={size}
                className={
                  active
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-zinc-300 dark:text-zinc-600'
                }
              />
            </button>
          );
        }
        return (
          <Star
            key={n}
            size={size}
            className={
              active
                ? 'fill-amber-400 text-amber-400'
                : 'text-zinc-300 dark:text-zinc-700'
            }
          />
        );
      })}
    </div>
  );
}
