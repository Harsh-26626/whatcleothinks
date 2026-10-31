import { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export type ChatType = 'romance' | 'friends' | 'group';

export interface Message {
  id: number;
  ts: Date;
  sender: string;
  text: string;
}

export interface ParticipantInfo {
  name: string;
  isMe: boolean;
}

export interface DateRange {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
}

export interface PersonReplyTime {
  medianSeconds: number;
  p75Seconds: number;
  slowReplies: number;
  restarts: number;
  turnChanges: number;
}

export interface SilenceGap {
  start: string;
  end: string;
  days: number;
  restartedBy: string;
}

export interface FactFirst {
  type: string;
  person: string;
  date: string;
}

export interface FactMessage {
  id: number;
  sender: string;
  text: string;
  ts: string;
}

export interface FactsObject {
  today: string;
  firstMessage: string;
  lastMessage: string;
  daysSinceLast: number;
  analysedRange: { start: string; end: string };
  recordDay: { date: string; count: number; needsContentCheck: boolean };
  initiation: { overall: Record<string, { pct: number; events: number }> };
  firsts: FactFirst[];
  lastMessages: FactMessage[];
}

export interface KeyMomentWindow {
  startIdx: number;
  endIdx: number;
  startDate: string;
  endDate: string;
  messages: Message[];
}

export interface ReportStats {
  totalMessages: number;
  bySender: Record<string, number>;
  shareOfVoice: Record<string, number>;
  initiationPct: Record<string, number>;
  replyMedianMinutes: Record<string, number>;
  recordDay: { date: string; count: number; needsContentCheck?: boolean };
  longestStreakDays: number;
  longestSilenceDays: number;
  hourly: number[]; // 24 integers
  lateNightPct: number;
  daily: Record<string, number>; // YYYY-MM-DD: count
  topWords: Record<string, string[]>;
  topEmojis: Record<string, string[]>;
  replyTime?: Record<string, PersonReplyTime>;
  silences?: SilenceGap[];
  facts?: FactsObject;
}

export interface MonthlyStats {
  month: string; // YYYY-MM
  messages: number;
  bySender: Record<string, number>;
  initiationPct: Record<string, number>;
  replyMedianMinutes: Record<string, number>;
  avgMessageLength: number;
  lateNightPct: number;
  closeness: number | null;
  mood: string;
}

export interface Quote {
  id: number;
  sender: string;
  text: string;
  ts: string;
}

export interface NarrativeSection {
  heading: string;
  paragraphs: string[];
  quotes: Quote[];
}

export interface TurningPoint {
  month: string;
  title: string;
  note: string;
  date?: string;
  label?: string;
}

export interface RawPattern {
  name: string;
  line: string;
  looksLike: string;
  protectsFrom: string;
  evidenceIds: number[];
}

export interface VerifiedPattern {
  id: string;
  name: string;
  line: string;
  looksLike: string;
  protectsFrom: string;
  evidenceIds: number[];
  evidence: Quote[];
}

export interface ExchangeRange {
  fromId: number;
  toId: number;
}

export interface ResolvedExchange {
  label: string;
  date: string;
  messages: Quote[];
}

export interface NarrativeOpening {
  patternId: string | null;
  patternLine?: string | null;
  proof: string[];
  turn: string;
  whyYoureHere: string;
}

export interface NarrativeChapter {
  title: string;
  kind?: string;
  paragraphs: string[];
  exchangeRanges?: ExchangeRange[];
  exchanges: ResolvedExchange[];
}

export interface Narrative {
  intro: string[];
  sections: NarrativeSection[];
  turningPoints: TurningPoint[];
  closing: string[];
  safetyNote: string | null;
  patterns?: VerifiedPattern[];
  // V2 fields
  thesis?: string;
  opening?: NarrativeOpening;
  chapters?: NarrativeChapter[];
}

export interface Period {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
  label: string; // e.g. "Jul-Aug 2023"
  months: number;
  messages: number;
  activityPerMonth: number;
  bySender: Record<string, number>;
  initiation: Record<string, { pct: number; events: number }>;
  replyMedianSeconds: Record<string, number>;
  avgMessageLength: number;
  lateNightPct: number;
  tone: number | null;
  toneReason: string | null;
  mood: string;
  keyEvents: string[];
  intense: boolean;
  silent: boolean;
}

export interface FullReport {
  id: string;
  title: string | null;
  chatType: ChatType;
  persona: string;
  status: 'queued' | 'processing' | 'done' | 'failed';
  stage: string;
  errorCode: string | null;
  createdAt: string;
  completedAt?: string | null;
  participants: ParticipantInfo[] | null;
  dateRange: DateRange | null;
  stats: ReportStats | null;
  monthly: MonthlyStats[] | null;
  periods?: Period[] | null;
  narrative: Narrative | null;
}

export interface Persona {
  id: string;
  name: string;
  tagline: string;
  systemPrompt: string;
  available: boolean;
}
