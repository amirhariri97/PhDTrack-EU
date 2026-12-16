import { describe, expect, it } from 'vitest';
import {
  diffDaysFromToday,
  getPositionUrgency,
  getPositionsNeedingNotification,
} from '../urgency';
import { Position } from '../../types/phd';

const TODAY = new Date(2026, 11, 16); // 2026-12-16

describe('urgency calculations', () => {
  it('computes exact day differences without timezone drift', () => {
    expect(diffDaysFromToday('2026-12-16', TODAY)).toBe(0);
    expect(diffDaysFromToday('2026-12-19', TODAY)).toBe(3);
    expect(diffDaysFromToday('2026-12-14', TODAY)).toBe(-2);
  });

  it('classifies active position urgencies accurately', () => {
    const overdue = getPositionUrgency(
      { deadline: '2026-12-14', isRollingDeadline: false, status: 'preparing' },
      TODAY
    );
    expect(overdue.level).toBe('overdue');
    expect(overdue.label).toBe('14 Dec 2026');

    expect(
      getPositionUrgency(
        { deadline: '2026-12-17', isRollingDeadline: false, status: 'preparing' },
        TODAY
      ).level
    ).toBe('due_now');

    expect(
      getPositionUrgency(
        { deadline: '2026-12-18', isRollingDeadline: false, status: 'preparing' },
        TODAY
      ).level
    ).toBe('critical');

    expect(
      getPositionUrgency(
        { deadline: '2026-12-22', isRollingDeadline: false, status: 'saved' },
        TODAY
      ).level
    ).toBe('soon');

    expect(
      getPositionUrgency(
        { deadline: '2026-12-28', isRollingDeadline: false, status: 'saved' },
        TODAY
      ).level
    ).toBe('upcoming');

    expect(
      getPositionUrgency(
        { deadline: null, isRollingDeadline: true, status: 'saved' },
        TODAY
      ).level
    ).toBe('rolling');
  });

  it('marks submitted/closed applications as closed regardless of deadline', () => {
    expect(
      getPositionUrgency(
        { deadline: '2026-12-14', isRollingDeadline: false, status: 'submitted' },
        TODAY
      ).level
    ).toBe('closed');
  });

  it('selects only active positions hitting notification thresholds', () => {
    const base: Position = {
      id: '1',
      title: 'PhD',
      university: 'ETH',
      country: 'Switzerland',
      city: 'Zurich',
      positionType: 'advertised_position',
      status: 'preparing',
      result: 'pending',
      deadline: '2026-12-19', // 3 days left
      isRollingDeadline: false,
      url: '',
      fitScore: 5,
      priority: 'high',
      pros: '',
      cons: '',
      alignmentNotes: '',
      tags: [],
      notes: '',
      createdAt: '',
      updatedAt: '',
      checklist: [],
      events: [],
    };

    const positions: Position[] = [
      base,
      { ...base, id: '2', deadline: '2026-12-23' }, // 7 days left
      { ...base, id: '3', deadline: '2026-12-21' }, // 5 days left (not in [14,7,3,1])
      { ...base, id: '4', deadline: '2026-12-19', status: 'submitted' }, // closed
    ];

    const due = getPositionsNeedingNotification(positions, [14, 7, 3, 1], TODAY);
    expect(due.map((d) => d.position.id)).toEqual(['1', '2']);
  });
});
