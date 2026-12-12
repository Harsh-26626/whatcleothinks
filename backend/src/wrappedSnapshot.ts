import crypto from 'crypto';

export type WrappedDomain = 'romance' | 'friendship' | 'group';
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

export function toWrappedDomain(chatType?: string | null): WrappedDomain {
  if (chatType === 'romance') return 'romance';
  if (chatType === 'group') return 'group';
  return 'friendship';
}

export function generateWrappedToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashWrappedToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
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

function formatShortDateLabel(isoDate?: string | null): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return String(isoDate);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateRangeLabel(start?: string | null, end?: string | null): string {
  if (!start || !end) return '';
  return `${formatShortDateLabel(start)} to ${formatShortDateLabel(end)}`;
}

function findPeakMonth(report: any): WrappedSnapshot['peakMonth'] | undefined {
  const periods = Array.isArray(report?.periods) ? report.periods : [];
  if (periods.length > 0) {
    const scored = periods.filter((p: any) => !p?.silent && typeof p?.tone === 'number');
    if (scored.length > 0) {
      const best = scored.reduce((a: any, b: any) => {
        if ((b.tone ?? 0) !== (a.tone ?? 0)) {
          return (b.tone ?? 0) > (a.tone ?? 0) ? b : a;
        }
        return (b.activityPerMonth ?? 0) > (a.activityPerMonth ?? 0) ? b : a;
      });
      return {
        label: String(best.label || ''),
        tone: typeof best.tone === 'number' ? best.tone : null,
        messages: Number(best.messages || 0),
      };
    }
    const active = periods.filter((p: any) => !p?.silent && Number(p?.messages || 0) > 0);
    if (active.length > 0) {
      const busiest = active.reduce((a: any, b: any) =>
        (b.activityPerMonth ?? 0) > (a.activityPerMonth ?? 0) ? b : a
      );
      return {
        label: String(busiest.label || ''),
        tone: typeof busiest.tone === 'number' ? busiest.tone : null,
        messages: Number(busiest.messages || 0),
      };
    }
  }

  const monthly = Array.isArray(report?.monthly) ? report.monthly : [];
  if (monthly.length > 0) {
    const scored = monthly.filter((m: any) => typeof m?.closeness === 'number' && Number(m?.messages || 0) > 0);
    if (scored.length > 0) {
      const best = scored.reduce((a: any, b: any) =>
        (b.closeness ?? 0) >= (a.closeness ?? 0) ? b : a
      );
      return {
        label: String(best.month || ''),
        tone: typeof best.closeness === 'number' ? best.closeness : null,
        messages: Number(best.messages || 0),
      };
    }
  }
  return undefined;
}

function findBestWarmMoment(report: any): WrappedSnapshot['bestMoment'] | undefined {
  const tps = Array.isArray(report?.narrative?.turningPoints) ? report.narrative.turningPoints : [];
  const periods = Array.isArray(report?.periods) ? report.periods : [];
  if (tps.length === 0 || periods.length === 0) return undefined;

  const scoredPeriods = periods
    .map((p: any, idx: number) => ({ p, idx }))
    .filter((item: { p: any }) => !item.p?.silent && typeof item.p?.tone === 'number');

  for (const tp of tps) {
    const ym = String(tp?.date || tp?.month || '').slice(0, 7);
    if (!ym) continue;
    const matchIdx = periods.findIndex((p: any) => String(p?.start || '').slice(0, 7) === ym);
    if (matchIdx === -1) continue;
    const matched = periods[matchIdx];
    if (matched?.silent || matched?.intense || typeof matched?.tone !== 'number') continue;
    if (matched.tone < 60) continue;

    const prevScored = [...scoredPeriods].reverse().find((s) => s.idx < matchIdx);
    const delta = prevScored ? matched.tone - (prevScored.p.tone ?? 0) : 0;
    if (delta >= 0) {
      return {
        title: String(tp.title || ''),
        label: String(tp.label || matched.label || ''),
        note: String(tp.note || ''),
        tone: matched.tone,
      };
    }
  }

  return undefined;
}

/**
 * Strictly whitelisted server-side Wrapped snapshot builder.
 * Never copies raw messages, quotes, central thesis, silences, negative turning points, emails, or account info.
 */
export function buildWrappedSnapshot(
  report: any,
  options: WrappedDisplayOptions = { nameMode: 'report', includeNamesInPreview: false }
): WrappedSnapshot {
  const domain = toWrappedDomain(report?.chatType);
  const stats = report?.stats || {};
  const rawParticipants: any[] = Array.isArray(report?.participants) ? report.participants : [];

  const mappedParticipants: WrappedParticipantSnapshot[] = rawParticipants.map((p: any, idx: number) => {
    const rawName = String(p?.name || '');
    return {
      displayName: formatParticipantName(rawName, idx, options.nameMode, domain),
      isMe: Boolean(p?.isMe),
      sharePct:
        typeof stats?.shareOfVoice?.[rawName] === 'number'
          ? stats.shareOfVoice[rawName]
          : Math.round(100 / Math.max(1, rawParticipants.length)),
      ...(typeof stats?.initiationPct?.[rawName] === 'number'
        ? { initiationPct: stats.initiationPct[rawName] }
        : {}),
    };
  });

  const dateRangeLabel = report?.dateRange
    ? formatDateRangeLabel(report.dateRange.start, report.dateRange.end)
    : '';

  const snapshot: WrappedSnapshot = {
    id: String(report?.id || ''),
    domain,
    title:
      options.nameMode === 'generic'
        ? `${domain === 'romance' ? 'Romance' : domain === 'group' ? 'Group' : 'Friendship'} Wrapped`
        : String(report?.title || formatParticipantsLine(mappedParticipants, options.nameMode, domain)),
    dateRangeLabel,
    participants: mappedParticipants,
    totalMessages: Number(stats?.totalMessages ?? 0),
    displayOptions: {
      nameMode: options.nameMode,
      includeNamesInPreview: Boolean(options.includeNamesInPreview),
    },
  };

  if (Array.isArray(stats?.hourly)) {
    snapshot.hourly = stats.hourly.map((n: any) => Number(n || 0));
  }
  if (typeof stats?.lateNightPct === 'number') {
    snapshot.lateNightPct = stats.lateNightPct;
  }
  if (stats?.recordDay?.date) {
    snapshot.recordDay = {
      date: String(stats.recordDay.date),
      count: Number(stats.recordDay.count || 0),
    };
  }
  if (typeof stats?.longestStreakDays === 'number') {
    snapshot.longestStreakDays = stats.longestStreakDays;
  }
  const peakMonth = findPeakMonth(report);
  if (peakMonth) {
    snapshot.peakMonth = peakMonth;
  }
  const bestMoment = findBestWarmMoment(report);
  if (bestMoment) {
    snapshot.bestMoment = bestMoment;
  }

  return snapshot;
}
