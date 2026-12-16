import Papa from 'papaparse';
import {
  ApplicationResult,
  Position,
  PositionInput,
  PositionStatus,
  PositionType,
  Priority,
} from '../types/phd';
import { toIsoDate } from './urgency';
import { inferLocation, inferPositionType, looksLikeUrl } from './euLocations';

export type MappableField =
  | 'title'
  | 'university'
  | 'country'
  | 'city'
  | 'positionType'
  | 'status'
  | 'result'
  | 'deadline'
  | 'url'
  | 'priority'
  | 'fitScore'
  | 'tags'
  | 'notes';

export const MAPPABLE_FIELDS: Array<{
  key: MappableField;
  label: string;
  required?: boolean;
}> = [
  { key: 'title', label: 'Position Title', required: true },
  { key: 'university', label: 'University / Institution', required: true },
  { key: 'country', label: 'Country' },
  { key: 'city', label: 'City' },
  { key: 'positionType', label: 'Application Type' },
  { key: 'status', label: 'Status / Applied (Y/N)' },
  { key: 'result', label: 'Result (Reject / Offer / Blank)' },
  { key: 'deadline', label: 'Deadline' },
  { key: 'url', label: 'Application URL' },
  { key: 'priority', label: 'Priority' },
  { key: 'fitScore', label: 'Fit Rating (1–5)' },
  { key: 'tags', label: 'Tags (comma-separated)' },
  { key: 'notes', label: 'Notes' },
];

export type ColumnMapping = Partial<Record<MappableField, string>>;

export interface ParsedCsv {
  rawRows: string[][];
  headerRowIndex: number;
  headers: string[];
  rows: Record<string, string>[];
}

const HEADER_HINTS: Record<MappableField, string[]> = {
  title: ['title', 'position', 'role', 'project', 'topic', 'program', 'phd', 'name'],
  university: ['university', 'uni', 'institution', 'institute', 'school', 'lab', 'organization', 'org'],
  country: ['country', 'nation', 'location'],
  city: ['city', 'town'],
  positionType: ['type', 'category', 'scheme', 'funding'],
  status: ['status', 'stage', 'state', 'progress', 'applied'],
  result: ['result', 'outcome', 'decision', 'response', 'reply'],
  deadline: ['deadline', 'due', 'closing', 'close date', 'date'],
  url: ['url', 'link', 'website', 'portal', 'posting', 'job ad', 'apply'],
  priority: ['priority', 'importance', 'rank'],
  fitScore: ['fit', 'rating', 'score', 'stars'],
  tags: ['tags', 'keywords', 'topics', 'labels', 'field'],
  notes: ['notes', 'comments', 'remarks', 'details', 'description', 'professor', 'supervisor', 'pi'],
};

const ALL_HINTS = Object.values(HEADER_HINTS).flat();

function colIndexToLetter(index: number): string {
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

/**
 * Detect which row in the first 10 rows is the real header row (skipping Google Sheets
 * title banners like "Apply TRACKER,,,,,,,," that only fill 1-2 cells).
 */
export function detectHeaderRowIndex(rawRows: string[][]): number {
  const limit = Math.min(rawRows.length, 10);
  if (limit === 0) return 0;

  let bestIndex = 0;
  let bestScore = -1;

  for (let i = 0; i < limit; i++) {
    const cells = rawRows[i].map((c) => c.trim());
    const nonEmpty = cells.filter((c) => c.length > 0);
    if (nonEmpty.length === 0) continue;

    // Count how many cells look like known column header words
    let hintMatches = 0;
    for (const cell of nonEmpty) {
      const lower = cell.toLowerCase();
      if (ALL_HINTS.some((hint) => lower === hint || lower.includes(hint))) {
        hintMatches += 1;
      }
    }

    // Score favors rows with multiple non-empty cells and header-like words,
    // and slightly prefers earlier rows on ties.
    const score = nonEmpty.length * 2 + hintMatches * 5 - i * 0.25;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return bestIndex;
}

export function buildParsedCsv(
  rawRows: string[][],
  headerRowIndex: number
): ParsedCsv {
  const safeIdx = Math.max(0, Math.min(headerRowIndex, Math.max(0, rawRows.length - 1)));
  const headerCells = rawRows[safeIdx] ?? [];
  const maxCols = rawRows.reduce((m, r) => Math.max(m, r.length), headerCells.length);

  const seen = new Map<string, number>();
  const headers: string[] = [];

  for (let c = 0; c < maxCols; c++) {
    const rawName = (headerCells[c] ?? '').trim();
    const baseName = rawName || `Column ${colIndexToLetter(c)}`;
    const count = seen.get(baseName) ?? 0;
    seen.set(baseName, count + 1);
    headers.push(count === 0 ? baseName : `${baseName} (${count + 1})`);
  }

  const rows: Record<string, string>[] = [];
  for (let r = safeIdx + 1; r < rawRows.length; r++) {
    const cells = rawRows[r];
    const hasAnyValue = cells.some((cell) => cell.trim().length > 0);
    if (!hasAnyValue) continue;

    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      record[headers[c]] = (cells[c] ?? '').trim();
    }
    rows.push(record);
  }

  return {
    rawRows,
    headerRowIndex: safeIdx,
    headers,
    rows,
  };
}

export function parseCsvText(csvText: string): ParsedCsv {
  const result = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: false,
  });

  const rawRows = (result.data ?? [])
    .map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : []))
    .filter((row) => row.some((cell) => cell.trim().length > 0));

  const headerRowIndex = detectHeaderRowIndex(rawRows);
  return buildParsedCsv(rawRows, headerRowIndex);
}

export function autoMapColumns(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const used = new Set<string>();

  for (const field of MAPPABLE_FIELDS) {
    const hints = HEADER_HINTS[field.key];
    // Exact match first
    let match = headers.find(
      (h) => !used.has(h) && hints.includes(h.toLowerCase().trim())
    );
    // Partial substring match fallback
    if (!match) {
      match = headers.find((h) => {
        if (used.has(h)) return false;
        const lower = h.toLowerCase();
        return hints.some((hint) => lower.includes(hint));
      });
    }
    if (match) {
      mapping[field.key] = match;
      used.add(match);
    }
  }

  return mapping;
}

export function normalizeDateString(raw: string): {
  deadline: string | null;
  isRolling: boolean;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { deadline: null, isRolling: false };
  if (/rolling|open|continuous|ongoing|tbd/i.test(trimmed)) {
    return { deadline: null, isRolling: true };
  }

  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { deadline: trimmed, isRolling: false };
  }

  // European DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY
  const euMatch = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(trimmed);
  if (euMatch) {
    const a = Number(euMatch[1]);
    const b = Number(euMatch[2]);
    const y = Number(euMatch[3]);
    const day = b > 12 ? b : a;
    const month = b > 12 ? a : b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        deadline: `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        isRolling: false,
      };
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return { deadline: toIsoDate(parsed), isRolling: false };
  }

  return { deadline: null, isRolling: false };
}

function normalizeStatus(raw: string): PositionStatus {
  const lower = raw.trim().toLowerCase();
  if (!lower) return 'saved';
  if (lower === 'y' || lower === 'yes') return 'submitted';
  if (lower === 'n' || lower === 'no') return 'withdrawn';
  if (lower.includes('offer') || lower.includes('accept')) return 'offer';
  if (lower.includes('reject') || lower.includes('declin')) return 'rejected';
  if (lower.includes('withdraw')) return 'withdrawn';
  if (lower.includes('interview') || lower.includes('shortlist')) return 'interview';
  if (lower.includes('submit') || lower.includes('applied') || lower.includes('sent'))
    return 'submitted';
  if (lower.includes('prep') || lower.includes('draft') || lower.includes('progress'))
    return 'preparing';
  return 'saved';
}

function normalizeResult(raw: string): ApplicationResult {
  const lower = raw.trim().toLowerCase();
  if (!lower) return 'pending';
  if (lower.includes('reject') || lower.includes('declin') || lower.includes('denied') || lower.includes('no offer')) {
    return 'rejected';
  }
  if (lower.includes('offer') || lower.includes('accept') || lower.includes('admit')) {
    return 'offer';
  }
  if (lower.includes('waitlist') || lower.includes('reserve')) {
    return 'waitlist';
  }
  if (lower.includes('interview') || lower.includes('shortlist')) {
    return 'interview';
  }
  return 'pending';
}

function normalizeType(raw: string): PositionType {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('fellow') || lower.includes('grant') || lower.includes('daad') || lower.includes('scholar')) {
    return 'fellowship';
  }
  if (lower.includes('program') || lower.includes('school') || lower.includes('imprs') || lower.includes('cohort')) {
    return 'doctoral_program';
  }
  return 'advertised_position';
}

function normalizePriority(raw: string): Priority {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('high') || lower === '1' || lower === 'a' || lower.includes('top')) {
    return 'high';
  }
  if (lower.includes('low') || lower === '3' || lower === 'c') {
    return 'low';
  }
  return 'medium';
}

function normalizeFitScore(raw: string): number {
  const num = Number.parseInt(raw.trim(), 10);
  if (Number.isNaN(num)) return 3;
  return Math.max(1, Math.min(5, num));
}

export function mapRowsToPositions(
  rows: Record<string, string>[],
  mapping: ColumnMapping
): { valid: PositionInput[]; skipped: number } {
  const valid: PositionInput[] = [];
  let skipped = 0;

  for (const row of rows) {
    const get = (field: MappableField): string => {
      const col = mapping[field];
      return col ? (row[col] ?? '').trim() : '';
    };

    const title = get('title');
    const university = get('university');

    if (!title && !university) {
      skipped += 1;
      continue;
    }

    const { deadline, isRolling } = normalizeDateString(get('deadline'));
    const tagsRaw = get('tags');
    const tags = tagsRaw
      ? tagsRaw
          .split(/[,;|]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const cleanUni = (university || 'Unknown Institution')
      .replace(/\s+/g, ' ')
      .replace(/\.$/, '')
      .trim();
    const rawUrl = get('url');
    let finalUrl = rawUrl;
    let finalNotes = get('notes');
    let finalTitle = title || `PhD Position at ${cleanUni}`;

    if (rawUrl && !looksLikeUrl(rawUrl)) {
      finalNotes = finalNotes ? `${finalNotes}\n${rawUrl}` : rawUrl;
      finalUrl = '';
    } else if (!rawUrl && /^https?:\/\//i.test(finalTitle)) {
      finalUrl = finalTitle;
      finalTitle = `PhD Position at ${cleanUni}`;
    }

    const mappedCountry = get('country');
    const mappedCity = get('city');
    const inferredLoc =
      !mappedCountry || !mappedCity
        ? inferLocation(cleanUni, finalUrl, finalTitle)
        : null;

    const mappedTypeRaw = get('positionType');
    const resolvedType = mappedTypeRaw
      ? normalizeType(mappedTypeRaw)
      : inferPositionType(finalTitle, cleanUni, finalUrl);

    valid.push({
      title: finalTitle,
      university: cleanUni,
      country: mappedCountry || inferredLoc?.country || 'Unknown',
      city: mappedCity || inferredLoc?.city || '',
      positionType: resolvedType,
      status: normalizeStatus(get('status')),
      result: normalizeResult(get('result')),
      deadline,
      isRollingDeadline: isRolling,
      url: finalUrl,
      fitScore: normalizeFitScore(get('fitScore')),
      priority: normalizePriority(get('priority')),
      pros: '',
      cons: '',
      alignmentNotes: '',
      tags,
      notes: finalNotes,
    });
  }

  return { valid, skipped };
}

export function exportPositionsToCsv(positions: Position[]): string {
  const flat = positions.map((p) => ({
    Title: p.title,
    University: p.university,
    Country: p.country,
    City: p.city,
    Type: p.positionType,
    Status: p.status,
    Result: p.result === 'pending' ? '' : p.result,
    Deadline: p.isRollingDeadline ? 'Rolling' : (p.deadline ?? ''),
    URL: p.url,
    Priority: p.priority,
    FitScore: p.fitScore,
    ChecklistDone: `${p.checklist.filter((c) => c.isDone).length}/${p.checklist.length}`,
    Tags: p.tags.join(', '),
    Pros: p.pros,
    Cons: p.cons,
    AlignmentNotes: p.alignmentNotes,
    Notes: p.notes,
  }));
  return Papa.unparse(flat);
}
