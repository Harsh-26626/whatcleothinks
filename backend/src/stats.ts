import emojiRegex from 'emoji-regex';
import {
  Message,
  ReportStats,
  MonthlyStats,
  PersonReplyTime,
  SilenceGap,
  FactFirst,
  FactMessage,
  FactsObject,
} from './types.js';

const GAP_HOURS = 6;
const REPLY_MAX_HOURS = 12;

const HINGLISH_STOPWORDS = new Set([
  // Hinglish
  'hai', 'hain', 'ho', 'hu', 'hoon', 'tha', 'thi', 'the', 'to', 'toh', 'ki', 'ka', 'ke', 'ko',
  'me', 'mein', 'se', 'ne', 'pe', 'par', 'aur', 'or', 'ya', 'ye', 'yeh', 'wo', 'woh',
  'kya', 'kyun', 'kyu', 'kaise', 'nahi', 'nhi', 'na', 'haan', 'han', 'ha', 'ok', 'okay',
  'acha', 'accha', 'achha', 'bhi', 'hi', 'bas', 'abhi', 'kuch', 'kuchh',
  'rahi', 'raha', 'rahe', 'kar', 'karo', 'karna', 'kr', 'kiya', 'mat', 'mera', 'meri', 'mere',
  'tera', 'teri', 'tere', 'tum', 'tu', 'main', 'mai', 'hum', 'aap',
  'mujhe', 'tujhe', 'usko', 'isko', 'jo', 'jab', 'tab', 'lo', 'de', 'do', 'dena', 'le', 'lena',
  'gya', 'gaya', 'gayi', 'wala', 'wali', 'bhai', 'yaar',
  'message', 'media', 'omitted', 'deleted',
  // Common English
  'the', 'a', 'an', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'can', 'could',
  'of', 'in', 'for', 'on', 'with', 'at', 'by', 'from', 'up', 'about', 'into', 'over', 'after',
  'between', 'through', 'out', 'against', 'during', 'before', 'that', 'this', 'these', 'those',
  'what', 'which', 'who', 'whom', 'whose', 'why', 'how', 'all', 'any', 'both', 'each', 'few',
  'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so',
  'than', 'too', 'very', 'just', 'you', 'your', 'yours', 'she', 'he', 'her', 'him', 'his',
  'they', 'them', 'their', 'theirs', 'we', 'our', 'ours', 'i', 'my', 'me', 'mine', 'it', 'its',
  'yes', 'yeah', 'noo', 'yup', 'like', 'get', 'got', 'know', 'see', 'come', 'go', 'going',
  'went', 'gone', 'think', 'say', 'said', 'tell', 'told', 'make', 'made', 'well', 'now', 'then',
]);

export function calculateMedian(numbers: number[]): number {
  if (numbers.length === 0) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(median * 10) / 10;
}

export function calculatePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return Math.round(sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower));
}

export function formatDateKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatMonthKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatIsoTimestamp(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const h = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  const s = String(d.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}:${s}`;
}

export function computeStats(
  messages: Message[],
  participants: string[],
  serverDate?: string
): ReportStats {
  const totalMessages = messages.length;
  const today = serverDate || formatDateKey(new Date());

  if (totalMessages === 0) {
    const emptyInitiation: Record<string, { pct: number; events: number }> = {};
    const emptyReplyTime: Record<string, PersonReplyTime> = {};
    const emptySenderMap: Record<string, number> = {};
    const emptyWordsMap: Record<string, string[]> = {};
    const emptyEmojisMap: Record<string, string[]> = {};

    for (const p of participants) {
      emptyInitiation[p] = { pct: 0, events: 0 };
      emptyReplyTime[p] = {
        medianSeconds: 0,
        p75Seconds: 0,
        slowReplies: 0,
        restarts: 0,
        turnChanges: 0,
      };
      emptySenderMap[p] = 0;
      emptyWordsMap[p] = [];
      emptyEmojisMap[p] = [];
    }

    return {
      totalMessages: 0,
      bySender: emptySenderMap,
      shareOfVoice: { ...emptySenderMap },
      initiationPct: { ...emptySenderMap },
      replyMedianMinutes: { ...emptySenderMap },
      recordDay: { date: '', count: 0, needsContentCheck: true },
      longestStreakDays: 0,
      longestSilenceDays: 0,
      hourly: new Array(24).fill(0),
      lateNightPct: 0,
      daily: {},
      topWords: emptyWordsMap,
      topEmojis: emptyEmojisMap,
      replyTime: emptyReplyTime,
      silences: [],
      facts: {
        today,
        firstMessage: '',
        lastMessage: '',
        daysSinceLast: 0,
        analysedRange: { start: '', end: '' },
        recordDay: { date: '', count: 0, needsContentCheck: true },
        initiation: { overall: emptyInitiation },
        firsts: [],
        lastMessages: [],
      },
    };
  }

  // Ensure chronological order
  const sortedMessages = [...messages].sort((a, b) => a.ts.getTime() - b.ts.getTime());

  const bySender: Record<string, number> = {};
  const hourly: number[] = new Array(24).fill(0);
  const daily: Record<string, number> = {};
  const replyDeltasMinutes: Record<string, number[]> = {};
  let lateNightCount = 0;

  for (const p of participants) {
    bySender[p] = 0;
    replyDeltasMinutes[p] = [];
  }

  // Top words and emojis structures
  const wordFreqBySender: Record<string, Record<string, number>> = {};
  const emojiFreqBySender: Record<string, Record<string, number>> = {};
  for (const p of participants) {
    wordFreqBySender[p] = {};
    emojiFreqBySender[p] = {};
  }

  const regexEmoji = emojiRegex();

  // 1. Process basic metrics (counts, hourly, daily, words, emojis)
  for (let i = 0; i < sortedMessages.length; i++) {
    const msg = sortedMessages[i];
    const prevMsg = i > 0 ? sortedMessages[i - 1] : null;

    bySender[msg.sender] = (bySender[msg.sender] || 0) + 1;

    const hour = msg.ts.getUTCHours();
    hourly[hour] = (hourly[hour] || 0) + 1;

    // Late night (22:00 to 04:00 => 22, 23, 0, 1, 2, 3)
    if (hour >= 22 || hour < 4) {
      lateNightCount++;
    }

    const dateKey = formatDateKey(msg.ts);
    daily[dateKey] = (daily[dateKey] || 0) + 1;

    // Legacy reply time check within 12 hours window (for backward compatibility)
    if (prevMsg && msg.sender !== prevMsg.sender) {
      const gapHours = (msg.ts.getTime() - prevMsg.ts.getTime()) / (1000 * 60 * 60);
      if (gapHours <= REPLY_MAX_HOURS && gapHours >= 0) {
        const deltaMinutes = (msg.ts.getTime() - prevMsg.ts.getTime()) / (1000 * 60);
        if (!replyDeltasMinutes[msg.sender]) {
          replyDeltasMinutes[msg.sender] = [];
        }
        replyDeltasMinutes[msg.sender].push(deltaMinutes);
      }
    }

    // Top words
    if (!wordFreqBySender[msg.sender]) {
      wordFreqBySender[msg.sender] = {};
    }
    const textWithoutUrls = msg.text.replace(/https?:\/\/\S+/gi, ' ');
    const tokens = textWithoutUrls
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/);

    for (const t of tokens) {
      if (t.length >= 3 && !HINGLISH_STOPWORDS.has(t) && !/^\d+$/.test(t)) {
        wordFreqBySender[msg.sender][t] = (wordFreqBySender[msg.sender][t] || 0) + 1;
      }
    }

    // Top emojis
    if (!emojiFreqBySender[msg.sender]) {
      emojiFreqBySender[msg.sender] = {};
    }
    const emojiMatches = msg.text.match(regexEmoji);
    if (emojiMatches) {
      for (const em of emojiMatches) {
        emojiFreqBySender[msg.sender][em] = (emojiFreqBySender[msg.sender][em] || 0) + 1;
      }
    }
  }

  // 2. Initiation calculation: gap >= 6 hours or first message of chat
  const initiationEvents: Record<string, number> = {};
  for (const p of participants) {
    initiationEvents[p] = 0;
  }

  let prevInitiationTime = 0;
  for (let i = 0; i < sortedMessages.length; i++) {
    const m = sortedMessages[i];
    const t = m.ts.getTime();
    if (i === 0 || t - prevInitiationTime >= GAP_HOURS * 60 * 60 * 1000) {
      if (initiationEvents[m.sender] !== undefined) {
        initiationEvents[m.sender]++;
      } else {
        initiationEvents[m.sender] = 1;
      }
    }
    prevInitiationTime = t;
  }

  const totalInitiations = Object.values(initiationEvents).reduce((a, b) => a + b, 0);
  const initiationOverall: Record<string, { pct: number; events: number }> = {};
  const initiationPct: Record<string, number> = {};
  for (const p of participants) {
    const ev = initiationEvents[p] || 0;
    const pct = totalInitiations > 0 ? Math.round((ev / totalInitiations) * 100) : 0;
    initiationOverall[p] = { pct, events: ev };
    initiationPct[p] = pct;
  }

  // 3. Reply time calculation at turn changes only
  const replyDelaysSeconds: Record<string, number[]> = {};
  const slowRepliesCounts: Record<string, number> = {};
  const restartsCounts: Record<string, number> = {};
  const turnChangesCounts: Record<string, number> = {};

  for (const p of participants) {
    replyDelaysSeconds[p] = [];
    slowRepliesCounts[p] = 0;
    restartsCounts[p] = 0;
    turnChangesCounts[p] = 0;
  }

  for (let i = 1; i < sortedMessages.length; i++) {
    const prev = sortedMessages[i - 1];
    const curr = sortedMessages[i];
    if (curr.sender !== prev.sender) {
      const diffSeconds = Math.max(0, Math.round((curr.ts.getTime() - prev.ts.getTime()) / 1000));
      const sender = curr.sender;

      if (turnChangesCounts[sender] !== undefined) {
        turnChangesCounts[sender]++;
      } else {
        turnChangesCounts[sender] = 1;
        slowRepliesCounts[sender] = 0;
        restartsCounts[sender] = 0;
        replyDelaysSeconds[sender] = [];
      }

      if (diffSeconds >= 6 * 3600) {
        // Restarts: a message after 6+ hours of silence
        restartsCounts[sender]++;
      } else {
        // Normal or slow replies (< 6 hours)
        if (diffSeconds >= 3600) {
          // Slow replies: replies after 1-6 hours
          slowRepliesCounts[sender]++;
        }
        replyDelaysSeconds[sender].push(diffSeconds);
      }
    }
  }

  const replyTime: Record<string, PersonReplyTime> = {};
  const replyMedianMinutes: Record<string, number> = {};

  for (const p of participants) {
    const delays = (replyDelaysSeconds[p] || []).sort((a, b) => a - b);
    const slowReplies = slowRepliesCounts[p] || 0;
    const restarts = restartsCounts[p] || 0;
    const turnChanges = turnChangesCounts[p] || 0;

    let medianSec = 0;
    let p75Sec = 0;

    if (delays.length > 0) {
      const rawMedian = calculateMedian(delays);
      // Ensure sensible non-zero value when replies exist
      medianSec = Math.max(1, Math.round(rawMedian));
      const rawP75 = calculatePercentile(delays, 75);
      p75Sec = Math.max(medianSec, Math.round(rawP75));
    }

    replyTime[p] = {
      medianSeconds: medianSec,
      p75Seconds: p75Sec,
      slowReplies,
      restarts,
      turnChanges,
    };

    replyMedianMinutes[p] = calculateMedian(replyDeltasMinutes[p] || []);
  }

  // 4. Silences list: every gap of 21+ days
  const silences: SilenceGap[] = [];
  let longestSilenceDays = 0;

  for (let i = 1; i < sortedMessages.length; i++) {
    const prev = sortedMessages[i - 1];
    const curr = sortedMessages[i];
    const gapMs = curr.ts.getTime() - prev.ts.getTime();
    const gapDays = Math.floor(gapMs / (1000 * 60 * 60 * 24));
    if (gapDays > longestSilenceDays) {
      longestSilenceDays = gapDays;
    }
    if (gapDays >= 21) {
      silences.push({
        start: formatDateKey(prev.ts),
        end: formatDateKey(curr.ts),
        days: gapDays,
        restartedBy: curr.sender,
      });
    }
  }

  // 5. Share of voice
  const shareOfVoice: Record<string, number> = {};
  for (const p of participants) {
    shareOfVoice[p] = totalMessages > 0 ? Math.round(((bySender[p] || 0) / totalMessages) * 100) : 0;
  }

  // 6. Record day
  let recordDay = { date: '', count: 0 };
  for (const [date, count] of Object.entries(daily)) {
    if (count > recordDay.count) {
      recordDay = { date, count };
    }
  }

  // 7. Longest streak
  const uniqueDates = Object.keys(daily).sort();
  let longestStreakDays = uniqueDates.length > 0 ? 1 : 0;
  let currentStreak = uniqueDates.length > 0 ? 1 : 0;

  for (let i = 1; i < uniqueDates.length; i++) {
    const prevDate = new Date(uniqueDates[i - 1] + 'T00:00:00Z');
    const currDate = new Date(uniqueDates[i] + 'T00:00:00Z');
    const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      currentStreak++;
      if (currentStreak > longestStreakDays) {
        longestStreakDays = currentStreak;
      }
    } else {
      currentStreak = 1;
    }
  }

  // 8. Top words per sender (top 5)
  const topWords: Record<string, string[]> = {};
  for (const p of participants) {
    const freq = wordFreqBySender[p] || {};
    topWords[p] = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word);
  }

  // 9. Top emojis per sender (top 3)
  const topEmojis: Record<string, string[]> = {};
  for (const p of participants) {
    const freq = emojiFreqBySender[p] || {};
    topEmojis[p] = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([em]) => em);
  }

  const lateNightPct = totalMessages > 0 ? Math.round((lateNightCount / totalMessages) * 100) : 0;

  // 10. Facts Object
  const firstMsg = sortedMessages[0];
  const lastMsg = sortedMessages[sortedMessages.length - 1];

  const todayDate = new Date(today + 'T00:00:00Z');
  const lastDate = new Date(formatDateKey(lastMsg.ts) + 'T00:00:00Z');
  const daysSinceLast = Math.max(0, Math.round((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24)));

  const firsts: FactFirst[] = [];
  const seenRestarters = new Set<string>();
  for (const silence of silences) {
    if (!seenRestarters.has(silence.restartedBy)) {
      seenRestarters.add(silence.restartedBy);
      firsts.push({
        type: 'restartAfterSilence',
        person: silence.restartedBy,
        date: silence.end,
      });
    }
  }

  const lastMessages: FactMessage[] = sortedMessages.slice(-10).map((m) => ({
    id: m.id,
    sender: m.sender,
    text: m.text,
    ts: formatIsoTimestamp(m.ts),
  }));

  const facts: FactsObject = {
    today,
    firstMessage: formatIsoTimestamp(firstMsg.ts),
    lastMessage: formatIsoTimestamp(lastMsg.ts),
    daysSinceLast,
    analysedRange: {
      start: formatDateKey(firstMsg.ts),
      end: formatDateKey(lastMsg.ts),
    },
    recordDay: {
      date: recordDay.date,
      count: recordDay.count,
      needsContentCheck: true,
    },
    initiation: {
      overall: initiationOverall,
    },
    firsts,
    lastMessages,
  };

  return {
    totalMessages,
    bySender,
    shareOfVoice,
    initiationPct,
    replyMedianMinutes,
    recordDay: {
      date: recordDay.date,
      count: recordDay.count,
      needsContentCheck: true,
    },
    longestStreakDays,
    longestSilenceDays,
    hourly,
    lateNightPct,
    daily,
    topWords,
    topEmojis,
    replyTime,
    silences,
    facts,
  };
}

export function computeMonthlyStats(messages: Message[], participants: string[]): MonthlyStats[] {
  // Group messages by YYYY-MM
  const monthGroups: Record<string, Message[]> = {};
  for (const msg of messages) {
    const monthKey = formatMonthKey(msg.ts);
    if (!monthGroups[monthKey]) {
      monthGroups[monthKey] = [];
    }
    monthGroups[monthKey].push(msg);
  }

  const months = Object.keys(monthGroups).sort();
  const monthlyStats: MonthlyStats[] = [];

  for (const month of months) {
    const monthMsgs = monthGroups[month];
    const monthTotal = monthMsgs.length;

    const bySender: Record<string, number> = {};
    const initiationCounts: Record<string, number> = {};
    const replyDeltas: Record<string, number[]> = {};
    let totalTextLen = 0;
    let lateNightCount = 0;

    for (const p of participants) {
      bySender[p] = 0;
      initiationCounts[p] = 0;
      replyDeltas[p] = [];
    }

    let totalInitiations = 0;

    for (let i = 0; i < monthMsgs.length; i++) {
      const msg = monthMsgs[i];
      const prevMsg = i > 0 ? monthMsgs[i - 1] : null;

      bySender[msg.sender] = (bySender[msg.sender] || 0) + 1;
      totalTextLen += msg.text.length;

      const hour = msg.ts.getUTCHours();
      if (hour >= 22 || hour < 4) {
        lateNightCount++;
      }

      if (prevMsg) {
        const gapHours = (msg.ts.getTime() - prevMsg.ts.getTime()) / (1000 * 60 * 60);
        if (gapHours >= GAP_HOURS) {
          initiationCounts[msg.sender] = (initiationCounts[msg.sender] || 0) + 1;
          totalInitiations++;
        }
        if (msg.sender !== prevMsg.sender && gapHours <= REPLY_MAX_HOURS && gapHours >= 0) {
          const deltaMinutes = (msg.ts.getTime() - prevMsg.ts.getTime()) / (1000 * 60);
          replyDeltas[msg.sender].push(deltaMinutes);
        }
      } else {
        initiationCounts[msg.sender] = (initiationCounts[msg.sender] || 0) + 1;
        totalInitiations++;
      }
    }

    const initiationPct: Record<string, number> = {};
    for (const p of participants) {
      initiationPct[p] = totalInitiations > 0 ? Math.round(((initiationCounts[p] || 0) / totalInitiations) * 100) : 0;
    }

    const replyMedianMinutes: Record<string, number> = {};
    for (const p of participants) {
      replyMedianMinutes[p] = calculateMedian(replyDeltas[p] || []);
    }

    const avgMessageLength = monthTotal > 0 ? Math.round((totalTextLen / monthTotal) * 10) / 10 : 0;
    const lateNightPct = monthTotal > 0 ? Math.round((lateNightCount / monthTotal) * 100) : 0;

    monthlyStats.push({
      month,
      messages: monthTotal,
      bySender,
      initiationPct,
      replyMedianMinutes,
      avgMessageLength,
      lateNightPct,
      closeness: null,
      mood: 'Unanalyzed',
    });
  }

  return monthlyStats;
}
