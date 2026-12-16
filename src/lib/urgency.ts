import { ACTIVE_STATUSES, Position } from '../types/phd';

export type UrgencyLevel =
  | 'overdue' // passed deadline (rendered as strikethrough date)
  | 'due_now' // 0..1 days (deepest red)
  | 'critical' // 2..3 days (strong red)
  | 'soon' // 4..7 days (medium red)
  | 'upcoming' // 8..14 days (soft red)
  | 'approaching' // 15..30 days (faint rose-red)
  | 'normal' // > 30 days
  | 'rolling'
  | 'none'
  | 'closed';

export interface UrgencyInfo {
  level: UrgencyLevel;
  daysLeft: number | null;
  label: string;
}

/**
 * Parse a YYYY-MM-DD date string into a local midnight Date without timezone shift.
 */
export function parseLocalDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysFromToday(
  isoDate: string,
  today: Date = new Date()
): number | null {
  const target = parseLocalDate(isoDate);
  if (!target) return null;
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((target.getTime() - todayMidnight.getTime()) / msPerDay);
}

export function formatShortDate(isoDate: string): string {
  const d = parseLocalDate(isoDate);
  if (!d) return isoDate;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getPositionUrgency(
  position: Pick<Position, 'deadline' | 'isRollingDeadline' | 'status'>,
  today: Date = new Date()
): UrgencyInfo {
  if (!ACTIVE_STATUSES.has(position.status)) {
    const daysLeft = position.deadline
      ? diffDaysFromToday(position.deadline, today)
      : null;
    return {
      level: 'closed',
      daysLeft,
      label: position.isRollingDeadline
        ? 'Rolling'
        : position.deadline
          ? formatShortDate(position.deadline)
          : 'No date',
    };
  }

  if (position.isRollingDeadline) {
    return { level: 'rolling', daysLeft: null, label: 'Rolling' };
  }

  if (!position.deadline) {
    return { level: 'none', daysLeft: null, label: 'No deadline' };
  }

  const daysLeft = diffDaysFromToday(position.deadline, today);
  if (daysLeft === null) {
    return { level: 'none', daysLeft: null, label: 'Invalid date' };
  }

  if (daysLeft < 0) {
    return {
      level: 'overdue',
      daysLeft,
      label: formatShortDate(position.deadline),
    };
  }
  if (daysLeft === 0) {
    return { level: 'due_now', daysLeft: 0, label: 'Due today' };
  }
  if (daysLeft === 1) {
    return { level: 'due_now', daysLeft: 1, label: 'Due tomorrow' };
  }
  if (daysLeft <= 3) {
    return { level: 'critical', daysLeft, label: `Due in ${daysLeft}d` };
  }
  if (daysLeft <= 7) {
    return { level: 'soon', daysLeft, label: `Due in ${daysLeft}d` };
  }
  if (daysLeft <= 14) {
    return { level: 'upcoming', daysLeft, label: `Due in ${daysLeft}d` };
  }
  if (daysLeft <= 30) {
    return {
      level: 'approaching',
      daysLeft,
      label: formatShortDate(position.deadline),
    };
  }
  return {
    level: 'normal',
    daysLeft,
    label: formatShortDate(position.deadline),
  };
}

/**
 * Returns active positions whose deadline matches or falls within the configured reminder thresholds.
 */
export function getPositionsNeedingNotification(
  positions: Position[],
  thresholds: number[],
  today: Date = new Date()
): Array<{ position: Position; daysLeft: number }> {
  if (thresholds.length === 0) return [];
  const maxThreshold = Math.max(...thresholds);
  const results: Array<{ position: Position; daysLeft: number }> = [];

  for (const pos of positions) {
    if (!ACTIVE_STATUSES.has(pos.status)) continue;
    if (pos.isRollingDeadline || !pos.deadline) continue;
    const daysLeft = diffDaysFromToday(pos.deadline, today);
    if (daysLeft === null) continue;
    if (daysLeft >= 0 && daysLeft <= maxThreshold) {
      if (thresholds.includes(daysLeft) || daysLeft <= 1) {
        results.push({ position: pos, daysLeft });
      }
    }
  }

  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}
