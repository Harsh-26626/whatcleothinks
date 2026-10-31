import { Message, MonthlyStats } from './types.js';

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

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Choose the smallest period size from 1, 2, 3, 4, 6 or 12 months
 * that gives at most 15 periods across the total span in months.
 */
export function choosePeriodSize(totalSpanMonths: number): number {
  const allowedSizes = [1, 2, 3, 4, 6, 12];
  for (const size of allowedSizes) {
    const rawPeriodCount = Math.ceil(totalSpanMonths / size);
    if (rawPeriodCount <= 15) {
      return size;
    }
  }
  return 12;
}

/**
 * Generate human-readable label for a period, e.g.:
 * - "Jul 2023"
 * - "Jul-Aug 2023"
 * - "Nov 2023-Jan 2024"
 */
export function formatPeriodLabel(startMonthKey: string, endMonthKey: string): string {
  const [startYearStr, startMonthStr] = startMonthKey.split('-');
  const [endYearStr, endMonthStr] = endMonthKey.split('-');

  const startYear = parseInt(startYearStr, 10);
  const startMonth = parseInt(startMonthStr, 10);
  const endYear = parseInt(endYearStr, 10);
  const endMonth = parseInt(endMonthStr, 10);

  const startName = MONTH_NAMES[startMonth - 1];
  const endName = MONTH_NAMES[endMonth - 1];

  if (startMonthKey === endMonthKey) {
    return `${startName} ${startYear}`;
  }

  if (startYear === endYear) {
    return `${startName}-${endName} ${startYear}`;
  }

  return `${startName} ${startYear}-${endName} ${endYear}`;
}

/**
 * Get YYYY-MM-DD end date (last day of month) for a given YYYY-MM month key.
 */
function getLastDayOfMonthDate(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  // Passing 0 as day returns the last day of the previous month; month is 1-indexed here,
  // so new Date(Date.UTC(year, month, 0)) returns the last day of 'month'.
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${monthKey}-${String(lastDay).padStart(2, '0')}`;
}

/**
 * Compute adaptive periods for the entire chat history.
 */
export function computePeriods(messages: Message[], participants: string[]): Period[] {
  if (messages.length === 0) {
    return [];
  }

  const firstMsg = messages[0];
  const lastMsg = messages[messages.length - 1];

  const startYear = firstMsg.ts.getUTCFullYear();
  const startMonth = firstMsg.ts.getUTCMonth() + 1;
  const endYear = lastMsg.ts.getUTCFullYear();
  const endMonth = lastMsg.ts.getUTCMonth() + 1;

  const totalSpanMonths = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
  const periodSize = choosePeriodSize(totalSpanMonths);

  // Generate list of all calendar month keys in the span
  const allMonthKeys: string[] = [];
  let curYear = startYear;
  let curMonth = startMonth;

  while (curYear < endYear || (curYear === endYear && curMonth <= endMonth)) {
    allMonthKeys.push(`${curYear}-${String(curMonth).padStart(2, '0')}`);
    curMonth++;
    if (curMonth > 12) {
      curMonth = 1;
      curYear++;
    }
  }

  // Chunk month keys into buckets of periodSize
  const buckets: string[][] = [];
  for (let i = 0; i < allMonthKeys.length; i += periodSize) {
    buckets.push(allMonthKeys.slice(i, i + periodSize));
  }

  // Last-period merge rule:
  // If the last period is shorter than half the period size, merge it into the previous one.
  if (buckets.length > 1) {
    const lastBucket = buckets[buckets.length - 1];
    if (lastBucket.length < periodSize / 2) {
      const popped = buckets.pop()!;
      buckets[buckets.length - 1] = buckets[buckets.length - 1].concat(popped);
    }
  }

  // Index messages by monthKey for quick lookup
  const messagesByMonth = new Map<string, Message[]>();
  for (const m of messages) {
    const mKey = `${m.ts.getUTCFullYear()}-${String(m.ts.getUTCMonth() + 1).padStart(2, '0')}`;
    let list = messagesByMonth.get(mKey);
    if (!list) {
      list = [];
      messagesByMonth.set(mKey, list);
    }
    list.push(m);
  }

  const periods: Period[] = [];

  for (const bucket of buckets) {
    const startMonthKey = bucket[0];
    const endMonthKey = bucket[bucket.length - 1];
    const startDate = `${startMonthKey}-01`;
    const endDate = getLastDayOfMonthDate(endMonthKey);
    const label = formatPeriodLabel(startMonthKey, endMonthKey);
    const monthsCount = bucket.length;

    // Collect all messages belonging to the months in this bucket
    const periodMsgs: Message[] = [];
    for (const mKey of bucket) {
      const msgs = messagesByMonth.get(mKey);
      if (msgs) {
        periodMsgs.push(...msgs);
      }
    }

    // Sort to be strictly chronological
    periodMsgs.sort((a, b) => a.id - b.id);

    // Initialize bySender
    const bySender: Record<string, number> = {};
    for (const p of participants) {
      bySender[p] = 0;
    }

    if (periodMsgs.length === 0) {
      const initiation: Record<string, { pct: number; events: number }> = {};
      const replyMedianSeconds: Record<string, number> = {};
      for (const p of participants) {
        initiation[p] = { pct: 0, events: 0 };
        replyMedianSeconds[p] = 0;
      }

      periods.push({
        start: startDate,
        end: endDate,
        label,
        months: monthsCount,
        messages: 0,
        activityPerMonth: 0,
        bySender,
        initiation,
        replyMedianSeconds,
        avgMessageLength: 0,
        lateNightPct: 0,
        tone: null,
        toneReason: null,
        mood: 'No messages',
        keyEvents: [],
        intense: false,
        silent: true,
      });
      continue;
    }

    // Message counts by sender
    let totalTextLen = 0;
    let lateNightCount = 0;

    for (const m of periodMsgs) {
      bySender[m.sender] = (bySender[m.sender] || 0) + 1;
      totalTextLen += m.text.length;
      const hour = m.ts.getUTCHours();
      if (hour >= 23 || hour < 5) {
        lateNightCount++;
      }
    }

    // Initiation calculation: gap >= 6 hours (21600000 ms) or first message of period
    const initiationEvents: Record<string, number> = {};
    for (const p of participants) {
      initiationEvents[p] = 0;
    }

    let prevTime = 0;
    for (let i = 0; i < periodMsgs.length; i++) {
      const m = periodMsgs[i];
      const t = m.ts.getTime();
      if (i === 0 || t - prevTime >= 6 * 60 * 60 * 1000) {
        if (initiationEvents[m.sender] !== undefined) {
          initiationEvents[m.sender]++;
        }
      }
      prevTime = t;
    }

    const totalInitiations = Object.values(initiationEvents).reduce((a, b) => a + b, 0);
    const initiation: Record<string, { pct: number; events: number }> = {};
    for (const p of participants) {
      const ev = initiationEvents[p] || 0;
      initiation[p] = {
        events: ev,
        pct: totalInitiations > 0 ? Math.round((ev / totalInitiations) * 100) : 0,
      };
    }

    // Reply time calculation: turn changes (next sender != prev sender)
    const replyDelays: Record<string, number[]> = {};
    for (const p of participants) {
      replyDelays[p] = [];
    }

    for (let i = 1; i < periodMsgs.length; i++) {
      const prev = periodMsgs[i - 1];
      const curr = periodMsgs[i];
      if (curr.sender !== prev.sender) {
        const diffSeconds = Math.round((curr.ts.getTime() - prev.ts.getTime()) / 1000);
        // Exclude restarts after 6+ hours of silence from reply median
        if (diffSeconds >= 0 && diffSeconds < 6 * 60 * 60 && replyDelays[curr.sender]) {
          replyDelays[curr.sender].push(diffSeconds);
        }
      }
    }

    const replyMedianSeconds: Record<string, number> = {};
    for (const p of participants) {
      const delays = (replyDelays[p] || []).sort((a, b) => a - b);
      if (delays.length === 0) {
        replyMedianSeconds[p] = 0;
      } else {
        const mid = Math.floor(delays.length / 2);
        replyMedianSeconds[p] =
          delays.length % 2 !== 0 ? delays[mid] : Math.round((delays[mid - 1] + delays[mid]) / 2);
      }
    }

    const activityPerMonth = Math.round((periodMsgs.length / monthsCount) * 10) / 10;
    const avgMessageLength = Math.round((totalTextLen / periodMsgs.length) * 10) / 10;
    const lateNightPct = Math.round((lateNightCount / periodMsgs.length) * 100);

    // Minimum messages scale with period size (about 10 per month); below it, tone is null.
    const minRequiredMsgs = 10 * monthsCount;
    const hasEnoughVolume = periodMsgs.length >= minRequiredMsgs;

    let tone: number | null = null;
    let mood = 'Low message volume';
    let toneReason: string | null = null;

    if (hasEnoughVolume) {
      // Baseline calculation until Chunk 6 AI tone model prompt is connected
      const normalizedScore = Math.min(95, Math.max(45, Math.round(50 + (activityPerMonth / 200) * 45)));
      tone = normalizedScore;
      mood = 'Steady conversation';
      toneReason = 'Regular active exchanges';
    } else {
      toneReason = 'Too few messages to judge tone';
    }

    periods.push({
      start: startDate,
      end: endDate,
      label,
      months: monthsCount,
      messages: periodMsgs.length,
      activityPerMonth,
      bySender,
      initiation,
      replyMedianSeconds,
      avgMessageLength,
      lateNightPct,
      tone,
      toneReason,
      mood,
      keyEvents: [],
      intense: false,
      silent: false,
    });
  }

  return periods;
}

/**
 * Compatibility shim: Populates legacy MonthlyStats[] array from Period[]
 * so that the existing frontend charts, reports, and API callers continue working.
 */
export function periodsToMonthlyShim(periods: Period[]): MonthlyStats[] {
  return periods.map((p) => {
    const monthKey = p.start.substring(0, 7); // YYYY-MM
    const initiationPct: Record<string, number> = {};
    for (const [k, v] of Object.entries(p.initiation)) {
      initiationPct[k] = v.pct;
    }

    const replyMedianMinutes: Record<string, number> = {};
    for (const [k, v] of Object.entries(p.replyMedianSeconds)) {
      replyMedianMinutes[k] = Math.round((v / 60) * 10) / 10;
    }

    return {
      month: monthKey,
      messages: p.messages,
      bySender: p.bySender,
      initiationPct,
      replyMedianMinutes,
      avgMessageLength: p.avgMessageLength,
      lateNightPct: p.lateNightPct,
      closeness: p.tone,
      mood: p.mood,
    };
  });
}

/**
 * Sets intense: true when activityPerMonth is in the top third of periods
 * and tone is in the bottom third of periods.
 */
export function applyIntenseRule(periods: Period[]): void {
  const scoredPeriods = periods.filter(
    (p) => !p.silent && p.tone !== null && p.activityPerMonth > 0
  );

  if (scoredPeriods.length === 0) {
    for (const p of periods) {
      p.intense = false;
    }
    return;
  }

  // Activity threshold: top third
  const activities = scoredPeriods.map((p) => p.activityPerMonth).sort((a, b) => a - b);
  const bottomCount = Math.max(1, Math.floor(scoredPeriods.length / 3));
  const activityThreshold = activities[activities.length - bottomCount];

  // Tone threshold: bottom third
  const tones = scoredPeriods.map((p) => p.tone!).sort((a, b) => a - b);
  const toneThreshold = tones[bottomCount - 1];

  for (const p of periods) {
    if (!p.silent && p.tone !== null) {
      const isTopThirdActivity = p.activityPerMonth >= activityThreshold;
      const isBottomThirdTone = p.tone <= toneThreshold;
      p.intense = isTopThirdActivity && isBottomThirdTone;
    } else {
      p.intense = false;
    }
  }
}
