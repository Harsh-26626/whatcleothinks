import { MonthlyItem, Period, PersonReplyTime } from '../types';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats a YYYY-MM-DD range cleanly, e.g. "14 Feb to 5 Oct 2026"
 * (omits start year when both dates fall in the same year).
 */
export function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '';
  const parseParts = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map((n) => parseInt(n, 10));
    if (!y || !m || !d || m < 1 || m > 12) return null;
    return { y, m, d, label: SHORT_MONTHS[m - 1] };
  };

  const s = parseParts(start);
  const e = parseParts(end);
  if (!s || !e) return `${start} to ${end}`;

  if (s.y === e.y) {
    return `${s.d} ${s.label} to ${e.d} ${e.label} ${e.y}`;
  }
  return `${s.d} ${s.label} ${s.y} to ${e.d} ${e.label} ${e.y}`;
}

/**
 * Formats a YYYY-MM-DD date into "14 Feb 2026".
 */
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d || m < 1 || m > 12) return iso;
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
}

/**
 * Formats median reply time into human words. Never returns "0m".
 */
export function formatReplyTimeInWords(medianSec?: number, fallbackMin?: number): string {
  if (medianSec !== undefined) {
    if (medianSec < 60) return 'under a minute';
    if (medianSec < 3600) {
      const mins = Math.max(1, Math.round(medianSec / 60));
      return `about ${mins} min${mins === 1 ? '' : 's'}`;
    }
    const hrs = Math.max(1, Math.round(medianSec / 3600));
    return `about ${hrs} hr${hrs === 1 ? '' : 's'}`;
  }
  if (fallbackMin !== undefined) {
    if (fallbackMin === 0 || fallbackMin < 1) return 'under a minute';
    if (fallbackMin < 60) return `about ${Math.round(fallbackMin)} min`;
    return `about ${Math.round(fallbackMin / 60)} hrs`;
  }
  return 'under a minute';
}

/**
 * Computes tail of replies (replies > 1h and restarts after 6h+ silence).
 */
export function formatReplyTail(
  rt?: PersonReplyTime
): { slowPct: number; restarts: number } | null {
  if (!rt || rt.turnChanges === 0) return null;
  const slowPct = Math.round((rt.slowReplies / rt.turnChanges) * 100);
  return { slowPct, restarts: rt.restarts };
}

/**
 * Returns user-friendly step description based on months per period.
 */
export function getStepSubtitle(stepMonths: number): string {
  if (stepMonths === 1) return 'Monthly';
  if (stepMonths === 12) return 'Every year';
  return `Every ${stepMonths} months`;
}

/**
 * Validates whether initiation events meet the threshold (>= 10 events).
 */
export function hasEnoughInitiationEvents(totalEvents: number): boolean {
  return totalEvents >= 10;
}

export interface NormalizedChartPoint {
  index: number;
  label: string;
  start: string;
  end: string;
  messages: number;
  activityPerMonth: number;
  tone: number | null;
  toneReason: string | null;
  mood: string;
  intense: boolean;
  silent: boolean;
  months: number;
}

/**
 * Normalizes either V2 periods or legacy V1 monthly items into a unified chart point structure.
 * Tone gaps (null) are strictly preserved as null (never converted to 0).
 */
export function normalizePeriods(
  periods?: Period[],
  monthly?: MonthlyItem[]
): NormalizedChartPoint[] {
  if (periods && periods.length > 0) {
    return periods.map((p, idx) => ({
      index: idx,
      label: p.label || `${p.start.slice(0, 7)}`,
      start: p.start,
      end: p.end,
      messages: p.messages,
      activityPerMonth: p.activityPerMonth ?? Math.round(p.messages / Math.max(1, p.months)),
      tone: p.tone,
      toneReason: p.toneReason,
      mood: p.mood,
      intense: Boolean(p.intense),
      silent: Boolean(p.silent),
      months: p.months || 1,
    }));
  }

  if (monthly && monthly.length > 0) {
    return monthly.map((m, idx) => {
      let label = m.month;
      try {
        const parts = m.month.split('-');
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, 1);
        label = d.toLocaleDateString([], { month: 'short', year: 'numeric' });
      } catch {
        // use fallback
      }
      return {
        index: idx,
        label,
        start: `${m.month}-01`,
        end: `${m.month}-28`,
        messages: m.messages,
        activityPerMonth: m.messages,
        tone: m.closeness,
        toneReason: null,
        mood: m.mood,
        intense: false,
        silent: m.messages === 0,
        months: 1,
      };
    });
  }

  return [];
}

