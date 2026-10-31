import { Message, Period, FactsObject, KeyMomentWindow } from './types.js';
import { KEY_MOMENT_KEYWORDS } from './keywords.js';
import { formatDateKey } from './stats.js';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatDateHeader(d: Date): string {
  const day = d.getUTCDate();
  const month = MONTH_NAMES[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function scoreMessage(
  msg: Message,
  index: number,
  totalMessages: number,
  silenceMsgIds: Set<number>,
  recordDayDate?: string
): number {
  let score = 0;
  const text = msg.text.trim();

  // 1. Length over about 300 characters
  if (text.length >= 300) {
    score += 3;
  }

  // 2. ALL-CAPS messages (at least 10 letters)
  const letters = text.replace(/[^a-zA-Z\p{L}]/gu, '');
  if (letters.length >= 10 && letters === letters.toUpperCase()) {
    score += 3;
  }

  // 3. Emotional keywords (English and Hinglish)
  const lowerText = text.toLowerCase();
  for (const kw of KEY_MOMENT_KEYWORDS) {
    if (kw.includes(' ')) {
      // Phrase match (e.g. "should have told", "stop talking")
      if (lowerText.includes(kw)) {
        score += 2;
      }
    } else {
      // Single word boundary match
      const wordRegex = new RegExp(`(^|[^a-z0-9])${kw}([^a-z0-9]|$)`, 'i');
      if (wordRegex.test(lowerText)) {
        score += 2;
      }
    }
  }

  // 4. First message after a silence of 21+ days
  if (silenceMsgIds.has(msg.id)) {
    score += 5;
  }

  // 5. The last 10 messages of the chat
  if (index >= totalMessages - 10) {
    score += 4;
  }

  // 6. All messages on the record day
  if (recordDayDate) {
    const msgDate = formatDateKey(msg.ts);
    if (msgDate === recordDayDate) {
      score += 3;
    }
  }

  return score;
}

export function buildTranscript(messages: Message[]): string {
  if (messages.length === 0) return '';

  const lines: string[] = [];
  let lastDateHeader = '';

  for (const m of messages) {
    const header = formatDateHeader(m.ts);
    if (header !== lastDateHeader) {
      lines.push(header);
      lastDateHeader = header;
    }
    lines.push(`[${m.id}] ${m.sender}: ${m.text}`);
  }

  return lines.join('\n');
}

export function rankKeyMoments(
  messages: Message[],
  periods: Period[] = [],
  facts?: FactsObject
): KeyMomentWindow[] {
  if (messages.length === 0) {
    return [];
  }

  // Ensure chronological sort
  const sortedMessages = [...messages].sort((a, b) => a.ts.getTime() - b.ts.getTime());
  const totalMessages = sortedMessages.length;

  // Identify first messages after silences of 21+ days
  const silenceMsgIds = new Set<number>();
  for (let i = 1; i < totalMessages; i++) {
    const gapMs = sortedMessages[i].ts.getTime() - sortedMessages[i - 1].ts.getTime();
    const gapDays = Math.floor(gapMs / (1000 * 60 * 60 * 24));
    if (gapDays >= 21) {
      silenceMsgIds.add(sortedMessages[i].id);
    }
  }

  const recordDayDate = facts?.recordDay?.date;

  // Compute scores for each message
  const scores: number[] = new Array(totalMessages);
  for (let i = 0; i < totalMessages; i++) {
    scores[i] = scoreMessage(sortedMessages[i], i, totalMessages, silenceMsgIds, recordDayDate);
  }

  // Select top candidate message indices: at most 3 per period so whole history is covered
  const selectedIndices: number[] = [];

  if (periods && periods.length > 0) {
    for (const period of periods) {
      const periodStartMs = new Date(period.start + 'T00:00:00Z').getTime();
      const periodEndMs = new Date(period.end + 'T23:59:59.999Z').getTime();

      // Collect message indices falling in this period
      const periodIndices: number[] = [];
      for (let i = 0; i < totalMessages; i++) {
        const t = sortedMessages[i].ts.getTime();
        if (t >= periodStartMs && t <= periodEndMs) {
          periodIndices.push(i);
        }
      }

      if (periodIndices.length === 0) continue;

      // Sort by score descending, then by length descending
      periodIndices.sort((a, b) => {
        if (scores[b] !== scores[a]) {
          return scores[b] - scores[a];
        }
        return sortedMessages[b].text.length - sortedMessages[a].text.length;
      });

      // Filter those with positive score
      const positiveScores = periodIndices.filter((idx) => scores[idx] > 0);

      if (positiveScores.length > 0) {
        // Take at most 3 top-scoring messages for this period
        for (let k = 0; k < Math.min(3, positiveScores.length); k++) {
          selectedIndices.push(positiveScores[k]);
        }
      } else {
        // Fallback: pick top 1 message from this period so history is covered
        selectedIndices.push(periodIndices[0]);
      }
    }
  } else {
    // No periods provided: sort all messages by score
    const allIndices = Array.from({ length: totalMessages }, (_, i) => i);
    allIndices.sort((a, b) => {
      if (scores[b] !== scores[a]) {
        return scores[b] - scores[a];
      }
      return sortedMessages[b].text.length - sortedMessages[a].text.length;
    });

    const positiveIndices = allIndices.filter((idx) => scores[idx] > 0);
    if (positiveIndices.length > 0) {
      selectedIndices.push(...positiveIndices.slice(0, Math.min(20, positiveIndices.length)));
    } else {
      selectedIndices.push(...allIndices.slice(0, Math.min(20, totalMessages)));
    }
  }

  // Deduplicate candidate indices
  const uniqueIndices = Array.from(new Set(selectedIndices));

  // If candidate count exceeds 20, sort by score descending and cap at 20
  let finalIndices = uniqueIndices;
  if (finalIndices.length > 20) {
    finalIndices.sort((a, b) => scores[b] - scores[a]);
    finalIndices = finalIndices.slice(0, 20);
  }

  // Build raw ±15 message windows
  interface RawWindow {
    start: number;
    end: number;
  }

  const rawWindows: RawWindow[] = finalIndices.map((idx) => ({
    start: Math.max(0, idx - 15),
    end: Math.min(totalMessages - 1, idx + 15),
  }));

  // Sort windows by start index
  rawWindows.sort((a, b) => a.start - b.start);

  // Merge overlapping or directly adjacent windows
  const mergedRanges: RawWindow[] = [];
  for (const w of rawWindows) {
    if (mergedRanges.length === 0) {
      mergedRanges.push({ ...w });
    } else {
      const last = mergedRanges[mergedRanges.length - 1];
      if (w.start <= last.end + 1) {
        // Overlapping or touching, merge
        last.end = Math.max(last.end, w.end);
      } else {
        mergedRanges.push({ ...w });
      }
    }
  }

  // Convert merged ranges to KeyMomentWindow objects
  const windows: KeyMomentWindow[] = mergedRanges.map((range) => {
    const windowMessages = sortedMessages.slice(range.start, range.end + 1);
    return {
      startIdx: range.start,
      endIdx: range.end,
      startDate: formatDateKey(windowMessages[0].ts),
      endDate: formatDateKey(windowMessages[windowMessages.length - 1].ts),
      messages: windowMessages,
    };
  });

  return windows;
}
