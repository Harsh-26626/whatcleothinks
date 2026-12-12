import type { Report, Period } from '../types';
import { formatDateRange } from '../utils/formatters';
import { toWrappedDomain, type WrappedDomain } from './wrappedCopy';

export type DisplayNameMode = 'report' | 'first' | 'initials' | 'generic';

export interface WrappedDisplayOptions {
  nameMode: DisplayNameMode;
  includeNamesInPreview?: boolean;
}

export interface WrappedParticipantSnapshot {
  displayName: string;
  isMe: boolean;
  sharePct: number;
  initiationPct?: number;
}

export interface WrappedSnapshot {
  id: string;
  domain: WrappedDomain;
  title: string;
  dateRangeLabel: string;
  participants: WrappedParticipantSnapshot[];
  totalMessages: number;
  hourly?: number[];
  lateNightPct?: number;
  recordDay?: {
    date: string;
    count: number;
  };
  longestStreakDays?: number;
  peakMonth?: {
    label: string;
    tone: number | null;
    messages: number;
  };
  bestMoment?: {
    title: string;
    label: string;
    note: string;
    tone: number | null;
  };
  displayOptions: WrappedDisplayOptions;
}

export function formatParticipantName(
  rawName: string,
  index: number,
  mode: DisplayNameMode,
  domain: WrappedDomain
): string {
  const clean = (rawName || '').trim();
  if (mode === 'report') return clean || `Person ${index + 1}`;
  if (mode === 'first') {
    return clean.split(/\s+/)[0] || `Person ${index + 1}`;
  }
  if (mode === 'initials') {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return (clean.slice(0, 2) || `P${index + 1}`).toUpperCase();
  }
  // generic
  if (domain === 'group') return `Member ${index + 1}`;
  return index === 0 ? 'Person A' : 'Person B';
}

export function formatParticipantsLine(
  participants: WrappedParticipantSnapshot[],
  mode: DisplayNameMode,
  domain: WrappedDomain
): string {
  if (mode === 'generic') {
    if (domain === 'group') return 'A student group';
    return 'Two friends';
  }
  return participants.map((p) => p.displayName).join(' & ');
}

function findPeakMonth(report: Report): WrappedSnapshot['peakMonth'] | undefined {
  if (report.periods && report.periods.length > 0) {
    const scored = report.periods.filter((p) => !p.silent && typeof p.tone === 'number');
    if (scored.length > 0) {
      const best = scored.reduce((a, b) => {
        if ((b.tone ?? 0) !== (a.tone ?? 0)) {
          return (b.tone ?? 0) > (a.tone ?? 0) ? b : a;
        }
        return b.activityPerMonth > a.activityPerMonth ? b : a;
      });
      return {
        label: best.label,
        tone: best.tone,
        messages: best.messages,
      };
    }
    const active = report.periods.filter((p) => !p.silent && p.messages > 0);
    if (active.length > 0) {
      const busiest = active.reduce((a, b) => (b.activityPerMonth > a.activityPerMonth ? b : a));
      return { label: busiest.label, tone: busiest.tone, messages: busiest.messages };
    }
  }

  if (report.monthly && report.monthly.length > 0) {
    const scored = report.monthly.filter((m) => typeof m.closeness === 'number' && m.messages > 0);
    if (scored.length > 0) {
      const best = scored.reduce((a, b) =>
        (b.closeness ?? 0) >= (a.closeness ?? 0) ? b : a
      );
      return { label: best.month, tone: best.closeness, messages: best.messages };
    }
  }
  return undefined;
}

function findBestWarmMoment(report: Report): WrappedSnapshot['bestMoment'] | undefined {
  const tps = report.narrative?.turningPoints;
  const periods = report.periods;
  if (!tps || tps.length === 0 || !periods || periods.length === 0) {
    return undefined;
  }

  const scoredPeriods = periods
    .map((p, idx) => ({ p, idx }))
    .filter((item) => !item.p.silent && typeof item.p.tone === 'number');

  for (const tp of tps) {
    const ym = (tp.date || tp.month || '').slice(0, 7);
    if (!ym) continue;
    const matchIdx = periods.findIndex((p: Period) => p.start.slice(0, 7) === ym);
    if (matchIdx === -1) continue;
    const matched = periods[matchIdx];
    if (matched.silent || matched.intense || typeof matched.tone !== 'number') continue;
    if (matched.tone < 60) continue;

    // Check toneDelta against previous scored period if available
    const prevScored = [...scoredPeriods].reverse().find((s) => s.idx < matchIdx);
    const delta = prevScored ? matched.tone - (prevScored.p.tone ?? 0) : 0;
    if (delta >= 0) {
      return {
        title: tp.title,
        label: tp.label || matched.label,
        note: tp.note,
        tone: matched.tone,
      };
    }
  }

  return undefined;
}

/**
 * Strictly whitelisted Wrapped snapshot builder.
 * Never copies raw messages, quotes, thesis, silences, negative turning points, or account info.
 */
export function buildWrappedSnapshot(
  report: Report,
  options: WrappedDisplayOptions = { nameMode: 'report', includeNamesInPreview: false }
): WrappedSnapshot {
  const domain = toWrappedDomain(report.chatType);
  const stats = report.stats;
  const rawParticipants = report.participants || [];

  const mappedParticipants: WrappedParticipantSnapshot[] = rawParticipants.map((p, idx) => ({
    displayName: formatParticipantName(p.name, idx, options.nameMode, domain),
    isMe: Boolean(p.isMe),
    sharePct: stats?.shareOfVoice?.[p.name] ?? Math.round(100 / Math.max(1, rawParticipants.length)),
    initiationPct: stats?.initiationPct?.[p.name],
  }));

  const dateRangeLabel = report.dateRange
    ? formatDateRange(report.dateRange.start, report.dateRange.end)
    : '';

  return {
    id: report.id,
    domain,
    title:
      options.nameMode === 'generic'
        ? `${domain === 'romance' ? 'Romance' : domain === 'group' ? 'Group' : 'Friendship'} Wrapped`
        : report.title || formatParticipantsLine(mappedParticipants, options.nameMode, domain),
    dateRangeLabel,
    participants: mappedParticipants,
    totalMessages: stats?.totalMessages ?? 0,
    hourly: stats?.hourly,
    lateNightPct: stats?.lateNightPct,
    recordDay: stats?.recordDay?.date
      ? { date: stats.recordDay.date, count: stats.recordDay.count }
      : undefined,
    longestStreakDays: stats?.longestStreakDays,
    peakMonth: findPeakMonth(report),
    bestMoment: findBestWarmMoment(report),
    displayOptions: options,
  };
}
