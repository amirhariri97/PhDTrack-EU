import { beforeEach, describe, expect, it } from 'vitest';
import {
  addChecklistItem,
  createPosition,
  deletePosition,
  exportJsonBundle,
  importJsonBundle,
  listPositions,
  toggleChecklistItem,
  updatePosition,
} from '../db';

// Provide a simple in-memory localStorage mock for Node test environment
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  },
  configurable: true,
});

describe('local repository CRUD and backup round-trip', () => {
  beforeEach(() => {
    store.clear();
  });

  it('creates, updates, toggles checklist items, and deletes a position', async () => {
    const created = await createPosition({
      title: 'PhD in Vision',
      university: 'EPFL',
      country: 'Switzerland',
      city: 'Lausanne',
      positionType: 'doctoral_program',
      status: 'saved',
      deadline: '2027-03-01',
      isRollingDeadline: false,
      url: 'https://epfl.ch',
      fitScore: 5,
      priority: 'high',
      pros: 'Strong lab',
      cons: '',
      alignmentNotes: '',
      tags: ['CV'],
      notes: '',
    });

    await updatePosition(created.id, { status: 'preparing' });
    const item = await addChecklistItem(created.id, 'Tailored CV');
    await toggleChecklistItem(created.id, item.id, true);

    const list = await listPositions();
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('preparing');
    expect(list[0].checklist).toHaveLength(1);
    expect(list[0].checklist[0].isDone).toBe(true);

    const bundle = await exportJsonBundle();
    await deletePosition(created.id);
    expect(await listPositions()).toHaveLength(0);

    const restored = await importJsonBundle(bundle, 'replace');
    expect(restored).toBe(1);
    const afterRestore = await listPositions();
    expect(afterRestore[0].title).toBe('PhD in Vision');
    expect(afterRestore[0].checklist[0].isDone).toBe(true);
  });
});
