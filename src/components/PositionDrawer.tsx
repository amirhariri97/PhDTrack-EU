import { useEffect, useState } from 'react';
import {
  CalendarPlus,
  CheckSquare,
  ExternalLink,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  ApplicationResult,
  CalendarEvent,
  CalendarEventType,
  DEFAULT_CHECKLIST_SUGGESTIONS,
  EU_COUNTRIES,
  POSITION_TYPE_LABELS,
  Position,
  PositionInput,
  PositionStatus,
  PositionType,
  Priority,
  PRIORITY_LABELS,
  RESULT_LABELS,
  RESULT_ORDER,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../types/phd';
import { formatShortDate, getPositionUrgency } from '../lib/urgency';
import { inferLocation } from '../lib/euLocations';
import { openExternalUrl } from '../lib/notifications';
import { StarRating, UrgencyPill } from './Badges';

interface PositionDrawerProps {
  position: Position | null; // null when creating a new position
  isOpen: boolean;
  onClose: () => void;
  onCreate: (input: PositionInput) => Promise<void>;
  onUpdate: (
    id: string,
    patch: Partial<
      Omit<Position, 'id' | 'createdAt' | 'updatedAt' | 'checklist' | 'events'>
    >
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddChecklistItem: (positionId: string, label: string) => Promise<void>;
  onToggleChecklistItem: (
    positionId: string,
    itemId: string,
    isDone: boolean
  ) => Promise<void>;
  onDeleteChecklistItem: (positionId: string, itemId: string) => Promise<void>;
  onAddEvent: (
    positionId: string,
    event: Omit<CalendarEvent, 'id' | 'positionId'>
  ) => Promise<void>;
  onDeleteEvent: (positionId: string, eventId: string) => Promise<void>;
}

const EMPTY_FORM: PositionInput = {
  title: '',
  university: '',
  country: 'Germany',
  city: '',
  positionType: 'advertised_position',
  status: 'saved',
  result: 'pending',
  deadline: null,
  isRollingDeadline: false,
  url: '',
  fitScore: 3,
  priority: 'medium',
  pros: '',
  cons: '',
  alignmentNotes: '',
  tags: [],
  notes: '',
};

export function PositionDrawer({
  position,
  isOpen,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onAddEvent,
  onDeleteEvent,
}: PositionDrawerProps) {
  const isNew = position === null;

  const [form, setForm] = useState<PositionInput>(EMPTY_FORM);
  const [tagInput, setTagInput] = useState('');
  const [newCheckItem, setNewCheckItem] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventType, setNewEventType] =
    useState<CalendarEventType>('interview');
  const [newEventDate, setNewEventDate] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDelete(false);
    setTagInput('');
    setNewCheckItem('');
    setNewEventTitle('');
    setNewEventDate('');

    if (position) {
      setForm({
        title: position.title,
        university: position.university,
        country: position.country,
        city: position.city,
        positionType: position.positionType,
        status: position.status,
        result: position.result ?? 'pending',
        deadline: position.deadline,
        isRollingDeadline: position.isRollingDeadline,
        url: position.url,
        fitScore: position.fitScore,
        priority: position.priority,
        pros: position.pros,
        cons: position.cons,
        alignmentNotes: position.alignmentNotes,
        tags: position.tags,
        notes: position.notes,
      });
    } else {
      setForm({ ...EMPTY_FORM });
    }
  }, [position, isOpen]);

  if (!isOpen) return null;

  const patchField = <K extends keyof PositionInput>(
    key: K,
    value: PositionInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (position) {
      void onUpdate(position.id, { [key]: value });
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.university.trim()) return;
    await onCreate({
      ...form,
      title: form.title.trim(),
      university: form.university.trim(),
      checklist: [
        { label: 'Tailored CV', isDone: false },
        { label: 'Motivation Letter', isDone: false },
        { label: 'Transcripts', isDone: false },
      ],
    });
  };

  const handleAddTag = () => {
    const clean = tagInput.trim();
    if (!clean || form.tags.includes(clean)) return;
    const next = [...form.tags, clean];
    patchField('tags', next);
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    patchField(
      'tags',
      form.tags.filter((t) => t !== tag)
    );
  };

  const handleAddChecklist = async (label: string) => {
    if (!position || !label.trim()) return;
    await onAddChecklistItem(position.id, label.trim());
    setNewCheckItem('');
  };

  const handleAddEventSubmit = async () => {
    if (!position || !newEventTitle.trim() || !newEventDate) return;
    await onAddEvent(position.id, {
      title: newEventTitle.trim(),
      eventType: newEventType,
      eventDate: newEventDate,
      notes: '',
    });
    setNewEventTitle('');
    setNewEventDate('');
  };

  const urgency = getPositionUrgency({
    deadline: form.deadline,
    isRollingDeadline: form.isRollingDeadline,
    status: form.status,
  });

  const existingChecklistLabels = new Set(
    (position?.checklist ?? []).map((c) => c.label.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/25 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isNew ? 'New EU PhD Position' : 'Position Details'}
            </h2>
            {!isNew && <UrgencyPill urgency={urgency} />}
          </div>
          <div className="flex items-center gap-1">
            {!isNew && form.url && (
              <button
                type="button"
                onClick={() => void openExternalUrl(form.url)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-indigo-600 dark:hover:bg-zinc-800 dark:hover:text-indigo-400"
                title="Open application URL"
              >
                <ExternalLink size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              aria-label="Close drawer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <form
          onSubmit={handleCreateSubmit}
          className="flex-1 space-y-6 overflow-y-auto px-5 py-5"
        >
          {/* Section 1: Core Info */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Core Information
            </h3>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Position / Program Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => patchField('title', e.target.value)}
                placeholder="e.g., PhD in Machine Learning (MSCA DN)"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  University / Institution *
                </label>
                <input
                  type="text"
                  required
                  value={form.university}
                  onChange={(e) => patchField('university', e.target.value)}
                  onBlur={() => {
                    const needsLoc =
                      !form.country ||
                      form.country.toLowerCase() === 'unknown' ||
                      !form.city;
                    if (!needsLoc) return;
                    const loc = inferLocation(form.university, form.url, form.title);
                    if (!loc) return;
                    if (
                      (!form.country || form.country.toLowerCase() === 'unknown') &&
                      loc.country
                    ) {
                      patchField('country', loc.country);
                    }
                    if (!form.city && loc.city) {
                      patchField('city', loc.city);
                    }
                  }}
                  placeholder="e.g., ETH Zurich"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Application Type
                </label>
                <select
                  value={form.positionType}
                  onChange={(e) =>
                    patchField('positionType', e.target.value as PositionType)
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {(Object.keys(POSITION_TYPE_LABELS) as PositionType[]).map(
                    (t) => (
                      <option key={t} value={t}>
                        {POSITION_TYPE_LABELS[t]}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Country
                </label>
                <input
                  list="eu-countries-list"
                  value={form.country}
                  onChange={(e) => patchField('country', e.target.value)}
                  placeholder="Germany"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <datalist id="eu-countries-list">
                  {EU_COUNTRIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  City
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => patchField('city', e.target.value)}
                  placeholder="e.g., Munich"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    patchField('status', e.target.value as PositionStatus)
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Result
                </label>
                <select
                  value={form.result ?? 'pending'}
                  onChange={(e) =>
                    patchField('result', e.target.value as ApplicationResult)
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {RESULT_ORDER.map((r) => (
                    <option key={r} value={r}>
                      {RESULT_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Deadline
                  </label>
                  <label className="flex cursor-pointer items-center gap-1 text-[11px] text-zinc-500">
                    <input
                      type="checkbox"
                      checked={form.isRollingDeadline}
                      onChange={(e) => {
                        patchField('isRollingDeadline', e.target.checked);
                        if (e.target.checked) patchField('deadline', null);
                      }}
                      className="rounded border-zinc-300 text-indigo-600"
                    />
                    Rolling
                  </label>
                </div>
                <input
                  type="date"
                  disabled={form.isRollingDeadline}
                  value={form.deadline ?? ''}
                  onChange={(e) =>
                    patchField('deadline', e.target.value || null)
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-900 disabled:opacity-50 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Application / Posting URL
              </label>
              <input
                type="url"
                value={form.url}
                onChange={(e) => patchField('url', e.target.value)}
                placeholder="https://euraxess.ec.europa.eu/..."
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>
          </section>

          {/* Section 2: Document Checklist (only when editing existing position) */}
          {!isNew && position && (
            <section className="space-y-3 border-t border-zinc-100 pt-5 dark:border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                  Document Checklist
                </h3>
                <span className="text-xs text-zinc-500">
                  {position.checklist.filter((c) => c.isDone).length}/
                  {position.checklist.length} done
                </span>
              </div>

              <div className="space-y-1.5">
                {position.checklist.map((item) => (
                  <div
                    key={item.id}
                    className="group flex items-center justify-between rounded-lg border border-zinc-100 px-2.5 py-1.5 hover:bg-zinc-50 dark:border-zinc-800/70 dark:hover:bg-zinc-900/60"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void onToggleChecklistItem(
                          position.id,
                          item.id,
                          !item.isDone
                        )
                      }
                      className="flex flex-1 items-center gap-2 text-left text-sm"
                    >
                      {item.isDone ? (
                        <CheckSquare
                          size={16}
                          className="shrink-0 text-emerald-500"
                        />
                      ) : (
                        <Square
                          size={16}
                          className="shrink-0 text-zinc-400"
                        />
                      )}
                      <span
                        className={
                          item.isDone
                            ? 'text-zinc-400 line-through dark:text-zinc-500'
                            : 'text-zinc-800 dark:text-zinc-200'
                        }
                      >
                        {item.label}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onDeleteChecklistItem(position.id, item.id)
                      }
                      className="opacity-0 text-zinc-400 hover:text-rose-500 group-hover:opacity-100"
                      aria-label={`Remove ${item.label}`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCheckItem}
                  onChange={(e) => setNewCheckItem(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddChecklist(newCheckItem);
                    }
                  }}
                  placeholder="Add document (e.g., Research Statement)..."
                  className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => void handleAddChecklist(newCheckItem)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Plus size={13} />
                  Add
                </button>
              </div>

              {/* Quick-add suggestion chips */}
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_CHECKLIST_SUGGESTIONS.filter(
                  (s) => !existingChecklistLabels.has(s.toLowerCase())
                ).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void handleAddChecklist(suggestion)}
                    className="rounded-full border border-dashed border-zinc-300 px-2 py-0.5 text-[11px] text-zinc-500 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:text-indigo-400"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Section 3: Fit & Priority */}
          <section className="space-y-3 border-t border-zinc-100 pt-5 dark:border-zinc-800/80">
            <h3 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Fit & Priority
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Fit Rating (1–5)
                </label>
                <StarRating
                  value={form.fitScore}
                  onChange={(val) => patchField('fitScore', val)}
                  size={18}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Priority
                </label>
                <div className="flex gap-1.5">
                  {(['high', 'medium', 'low'] as Priority[]).map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => patchField('priority', pr)}
                      className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                        form.priority === pr
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-900'
                      }`}
                    >
                      {PRIORITY_LABELS[pr]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Pros
                </label>
                <textarea
                  rows={2}
                  value={form.pros}
                  onChange={(e) => patchField('pros', e.target.value)}
                  placeholder="Funding, lab reputation, location..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-rose-700 dark:text-rose-400">
                  Cons
                </label>
                <textarea
                  rows={2}
                  value={form.cons}
                  onChange={(e) => patchField('cons', e.target.value)}
                  placeholder="Visa hurdles, teaching load, cost..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Research Alignment Notes
              </label>
              <textarea
                rows={2}
                value={form.alignmentNotes}
                onChange={(e) => patchField('alignmentNotes', e.target.value)}
                placeholder="How does your background match this group's papers or project?"
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {/* Tags */}
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Tags
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {form.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-rose-500"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Add tag (e.g., MSCA, TV-L E13, Robotics)..."
                  className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Add
                </button>
              </div>
            </div>
          </section>

          {/* Section 4: Notes & Key Dates */}
          <section className="space-y-3 border-t border-zinc-100 pt-5 dark:border-zinc-800/80">
            <h3 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Notes & Key Dates
            </h3>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Freeform Notes
              </label>
              <textarea
                rows={4}
                value={form.notes}
                onChange={(e) => patchField('notes', e.target.value)}
                placeholder="Supervisor contact, salary/funding notes, interview prep, portal credentials hint..."
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs leading-relaxed text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {!isNew && position && (
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  <CalendarPlus size={13} />
                  Interviews & Follow-ups (shown on Calendar)
                </label>

                {position.events.length > 0 && (
                  <div className="space-y-1.5">
                    {position.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs dark:border-zinc-800"
                      >
                        <div>
                          <span className="font-medium text-zinc-800 dark:text-zinc-200">
                            {ev.title}
                          </span>
                          <span className="ml-2 text-zinc-500">
                            {formatShortDate(ev.eventDate)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteEvent(position.id, ev.id)}
                          className="text-zinc-400 hover:text-rose-500"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    placeholder="e.g., Panel Interview"
                    className="min-w-[140px] flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  <select
                    value={newEventType}
                    onChange={(e) =>
                      setNewEventType(e.target.value as CalendarEventType)
                    }
                    className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <option value="interview">Interview</option>
                    <option value="follow_up">Follow-up</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    type="date"
                    value={newEventDate}
                    onChange={(e) => setNewEventDate(e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddEventSubmit()}
                    className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Footer actions */}
          {isNew ? (
            <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-indigo-700"
              >
                Save Position
              </button>
            </div>
          ) : (
            position && (
              <div className="flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-400">
                  Changes are saved automatically
                </span>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg px-2.5 py-1 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(position.id)}
                      className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-medium text-white hover:bg-rose-700"
                    >
                      Confirm Delete
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                )}
              </div>
            )
          )}
        </form>
      </div>
    </div>
  );
}
