export type PositionType =
  | 'advertised_position'
  | 'doctoral_program'
  | 'fellowship';

export type PositionStatus =
  | 'saved'
  | 'preparing'
  | 'submitted'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

export type Priority = 'high' | 'medium' | 'low';

export type ApplicationResult =
  | 'pending'
  | 'interview'
  | 'waitlist'
  | 'offer'
  | 'rejected';

export type CalendarEventType = 'interview' | 'follow_up' | 'other';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ChecklistItem {
  id: string;
  positionId: string;
  label: string;
  isDone: boolean;
  sortOrder: number;
}

export interface CalendarEvent {
  id: string;
  positionId: string;
  title: string;
  eventType: CalendarEventType;
  eventDate: string; // YYYY-MM-DD
  notes: string;
}

export interface Position {
  id: string;
  title: string;
  university: string;
  country: string;
  city: string;
  positionType: PositionType;
  status: PositionStatus;
  result: ApplicationResult;
  deadline: string | null; // YYYY-MM-DD
  isRollingDeadline: boolean;
  url: string;
  fitScore: number; // 1..5
  priority: Priority;
  pros: string;
  cons: string;
  alignmentNotes: string;
  tags: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  checklist: ChecklistItem[];
  events: CalendarEvent[];
}

export type PositionInput = Omit<
  Position,
  'id' | 'createdAt' | 'updatedAt' | 'checklist' | 'events' | 'result'
> & {
  result?: ApplicationResult;
  checklist?: Array<{ label: string; isDone?: boolean }>;
  events?: Array<Omit<CalendarEvent, 'id' | 'positionId'>>;
};

export interface AppSettings {
  theme: ThemePreference;
  notificationsEnabled: boolean;
  notifyThresholds: number[]; // days before deadline, e.g. [14, 7, 3, 1]
  lastNotifiedDate: string | null; // YYYY-MM-DD
  syncFilePath: string; // optional override for my-phd/positions.json in desktop app
}

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  positions: Position[];
  settings: AppSettings;
}

export const POSITION_TYPE_LABELS: Record<PositionType, string> = {
  advertised_position: 'Funded Position',
  doctoral_program: 'Doctoral Program',
  fellowship: 'Fellowship / Grant',
};

export const STATUS_LABELS: Record<PositionStatus, string> = {
  saved: 'Saved',
  preparing: 'Preparing',
  submitted: 'Submitted',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export const STATUS_ORDER: PositionStatus[] = [
  'saved',
  'preparing',
  'submitted',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
];

export const ACTIVE_STATUSES: ReadonlySet<PositionStatus> = new Set([
  'saved',
  'preparing',
]);

export const CLOSED_STATUSES: ReadonlySet<PositionStatus> = new Set([
  'submitted',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
]);

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const RESULT_LABELS: Record<ApplicationResult, string> = {
  pending: 'No result yet',
  interview: 'Interview',
  waitlist: 'Waitlisted',
  offer: 'Offer',
  rejected: 'Rejected',
};

export const RESULT_ORDER: ApplicationResult[] = [
  'pending',
  'interview',
  'waitlist',
  'offer',
  'rejected',
];

export const DEFAULT_CHECKLIST_SUGGESTIONS: string[] = [
  'Tailored CV',
  'Motivation Letter',
  'Research Proposal',
  'BSc / MSc Transcripts',
  'Reference Letters (2)',
  'English Certificate',
  'Writing Sample / Thesis',
];

export const EU_COUNTRIES: string[] = [
  'Austria',
  'Belgium',
  'Bulgaria',
  'Croatia',
  'Cyprus',
  'Czechia',
  'Denmark',
  'Estonia',
  'Finland',
  'France',
  'Germany',
  'Greece',
  'Hungary',
  'Iceland',
  'Ireland',
  'Italy',
  'Latvia',
  'Lithuania',
  'Luxembourg',
  'Malta',
  'Netherlands',
  'Norway',
  'Poland',
  'Portugal',
  'Romania',
  'Slovakia',
  'Slovenia',
  'Spain',
  'Sweden',
  'Switzerland',
  'United Kingdom',
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  notificationsEnabled: true,
  notifyThresholds: [14, 7, 3, 1],
  lastNotifiedDate: null,
  syncFilePath: '',
};
