import { z } from 'zod';
import { Message, ReportStats, Period, FactFirst } from './types.js';
import { UNSEEN_PHRASES, HEDGE_PREFIXES } from './unseenPhrases.js';
import { resolveExchangeRanges } from './exchanges.js';
import { v2WriterOutputSchema } from './pipeline.js';

export interface AllowedFacts {
  numbers: Set<number>;
  numbersByUnit: {
    days: Set<number>;
    weeks: Set<number>;
    months: Set<number>;
    messages: Set<number>;
    pct: Set<number>;
    hours: Set<number>;
    minutes: Set<number>;
  };
  dates: Set<string>;
}

export interface VerificationFlag {
  location: string;
  sentence: string;
  reason: string;
}

export interface VerificationResult {
  valid: boolean;
  flagged: VerificationFlag[];
}

export type V2WriterOutput = z.infer<typeof v2WriterOutputSchema>;

/**
 * Builds conservative allowed numbers and dates from stats, facts, periods, and messages.
 */
export function buildAllowedFacts(
  stats: ReportStats,
  periods: Period[] = [],
  messages: Message[] = []
): AllowedFacts {
  const numbers = new Set<number>();
  const days = new Set<number>([1, 2, 3, 4, 5, 7, 14, 21, 30]);
  const weeks = new Set<number>([1, 2, 3, 4, 8, 12, 52]);
  const months = new Set<number>([1, 2, 3, 4, 6, 12]);
  const msgs = new Set<number>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const pct = new Set<number>([0, 50, 100]);
  const hours = new Set<number>([1, 2, 3, 4, 5, 6, 12, 24, 48]);
  const minutes = new Set<number>([1, 2, 5, 10, 15, 30, 45, 60]);
  const dates = new Set<string>();

  // Add helper
  const addNum = (n: number | null | undefined, set?: Set<number>) => {
    if (typeof n === 'number' && !isNaN(n)) {
      numbers.add(n);
      numbers.add(Math.round(n));
      if (set) {
        set.add(n);
        set.add(Math.round(n));
        set.add(Math.floor(n));
        set.add(Math.ceil(n));
      }
    }
  };

  const addDate = (d: string | null | undefined) => {
    if (d && typeof d === 'string' && d.trim().length > 0) {
      const trimmed = d.trim();
      dates.add(trimmed);
      if (trimmed.length >= 7) {
        dates.add(trimmed.slice(0, 7)); // YYYY-MM
      }
      if (trimmed.length >= 10) {
        dates.add(trimmed.slice(0, 10)); // YYYY-MM-DD
      }
    }
  };

  // Facts object
  if (stats.facts) {
    addNum(stats.facts.daysSinceLast, days);
    addDate(stats.facts.today);
    addDate(stats.facts.firstMessage);
    addDate(stats.facts.lastMessage);
    if (stats.facts.analysedRange) {
      addDate(stats.facts.analysedRange.start);
      addDate(stats.facts.analysedRange.end);
      const startMs = new Date(stats.facts.analysedRange.start).getTime();
      const endMs = new Date(stats.facts.analysedRange.end).getTime();
      if (!isNaN(startMs) && !isNaN(endMs)) {
        const spanDays = Math.round((endMs - startMs) / (24 * 3600 * 1000));
        addNum(spanDays, days);
        addNum(Math.round(spanDays / 7), weeks);
        addNum(Math.round(spanDays / 30), months);
      }
    }
    if (stats.facts.recordDay) {
      addNum(stats.facts.recordDay.count, msgs);
      addDate(stats.facts.recordDay.date);
    }
    if (stats.facts.initiation?.overall) {
      for (const val of Object.values(stats.facts.initiation.overall)) {
        addNum(val.pct, pct);
        addNum(val.events, msgs);
      }
    }
    for (const f of stats.facts.firsts || []) {
      addDate(f.date);
    }
  }

  // Stats
  addNum(stats.totalMessages, msgs);
  addNum(stats.longestStreakDays, days);
  addNum(stats.longestSilenceDays, days);
  addNum(stats.lateNightPct, pct);

  if (stats.recordDay) {
    addNum(stats.recordDay.count, msgs);
    addDate(stats.recordDay.date);
  }

  for (const count of Object.values(stats.bySender || {})) {
    addNum(count, msgs);
  }
  for (const val of Object.values(stats.shareOfVoice || {})) {
    addNum(val, pct);
  }
  for (const val of Object.values(stats.initiationPct || {})) {
    addNum(val, pct);
  }
  for (const val of Object.values(stats.replyMedianMinutes || {})) {
    addNum(val, minutes);
  }
  for (const rt of Object.values(stats.replyTime || {})) {
    addNum(Math.round(rt.medianSeconds / 60), minutes);
    addNum(Math.round(rt.p75Seconds / 60), minutes);
    addNum(rt.slowReplies, msgs);
    addNum(rt.restarts, msgs);
    addNum(rt.turnChanges, msgs);
  }
  for (const s of stats.silences || []) {
    addNum(s.days, days);
    addDate(s.start);
    addDate(s.end);
  }

  // Periods
  addNum(periods.length, months);
  for (const p of periods) {
    addNum(p.months, months);
    addNum(p.messages, msgs);
    addNum(p.activityPerMonth, msgs);
    addDate(p.start);
    addDate(p.end);
    addDate(p.label);
  }

  // Messages dates and IDs
  for (const m of messages) {
    addDate(m.ts.toISOString().slice(0, 10));
    addDate(m.ts.toISOString().slice(0, 7));
  }

  return {
    numbers,
    numbersByUnit: {
      days,
      weeks,
      months,
      messages: msgs,
      pct,
      hours,
      minutes,
    },
    dates,
  };
}

/**
 * Splits prose text into individual sentences.
 */
export function splitIntoSentences(text: string): string[] {
  if (!text || typeof text !== 'string') return [];
  return text
    .replace(/([.!?])\s+/g, '$1\n')
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Checks if a sentence asserts an unhedged claim about the unseen.
 */
export function isUnseenClaim(sentence: string): { flagged: boolean; matchedPhrase?: string; reason?: string } {
  const lower = sentence.toLowerCase();

  for (const phrase of UNSEEN_PHRASES) {
    if (lower.includes(phrase.toLowerCase())) {
      // Check absolute bans (fights, upset, safety/danger)
      const isAbsoluteBan = /no fight|not upset|wasn't upset|in danger/i.test(phrase);
      if (isAbsoluteBan) {
        return {
          flagged: true,
          matchedPhrase: phrase,
          reason: `States prohibited claim about offline events/feelings/safety: "${phrase}"`,
        };
      }

      // Check if sentence has a hedging read qualifier
      const hasHedge = HEDGE_PREFIXES.some((hedge) => lower.includes(hedge));
      if (!hasHedge) {
        return {
          flagged: true,
          matchedPhrase: phrase,
          reason: `States unseen feeling or motive as fact without hedge: "${phrase}"`,
        };
      }
    }
  }

  return { flagged: false };
}

/**
 * Checks if a sentence claims a "first" or "never" / "always" without ground truth in facts.firsts.
 */
export function isFalseFirst(
  sentence: string,
  firsts: FactFirst[] = []
): { flagged: boolean; matchedWord?: string; reason?: string } {
  const match = sentence.match(/\b(for the first time|first time|never before|always|never)\b/i);
  if (!match) {
    return { flagged: false };
  }

  const matchedWord = match[1].toLowerCase();

  // If there are entries in facts.firsts, check if the sentence refers to any of them
  const matchesGroundTruth = firsts.some((f) => {
    const personMatch = f.person && sentence.toLowerCase().includes(f.person.toLowerCase());
    const dateMatch = f.date && sentence.includes(f.date.slice(0, 7));
    const typeMatch = /restart|silence/i.test(sentence);
    return personMatch && (dateMatch || typeMatch);
  });

  if (matchesGroundTruth) {
    return { flagged: false };
  }

  return {
    flagged: true,
    matchedWord,
    reason: `Claims "${matchedWord}" without ground truth entry in facts.firsts`,
  };
}

/**
 * Checks if numbers with units or explicit ISO dates in a sentence clearly mismatch facts.
 */
export function checkNumberMismatches(
  sentence: string,
  allowedFacts: AllowedFacts
): { flagged: boolean; mismatch?: string; reason?: string } {
  // 1. Check numbers followed by units
  const unitRegex = /\b(\d+(?:\.\d+)?)\s*(days?|weeks?|months?|messages?|msgs?|%|percent|hours?|hrs?|minutes?|mins?)\b/gi;
  let match: RegExpExecArray | null;

  while ((match = unitRegex.exec(sentence)) !== null) {
    const num = parseFloat(match[1]);
    const rawUnit = match[2].toLowerCase();

    let category: 'days' | 'weeks' | 'months' | 'messages' | 'pct' | 'hours' | 'minutes';
    if (/days?/i.test(rawUnit)) category = 'days';
    else if (/weeks?/i.test(rawUnit)) category = 'weeks';
    else if (/months?/i.test(rawUnit)) category = 'months';
    else if (/messages?|msgs?/i.test(rawUnit)) category = 'messages';
    else if (/%|percent/i.test(rawUnit)) category = 'pct';
    else if (/hours?|hrs?/i.test(rawUnit)) category = 'hours';
    else category = 'minutes';

    const unitSet = allowedFacts.numbersByUnit[category];
    const rounded = Math.round(num);
    const floor = Math.floor(num);
    const ceil = Math.ceil(num);

    const isMatch =
      unitSet.has(num) ||
      unitSet.has(rounded) ||
      unitSet.has(floor) ||
      unitSet.has(ceil) ||
      allowedFacts.numbers.has(num) ||
      allowedFacts.numbers.has(rounded);

    if (!isMatch) {
      return {
        flagged: true,
        mismatch: match[0],
        reason: `Number mismatch: "${match[0]}" does not match any fact in ${category}`,
      };
    }
  }

  // 2. Check explicit ISO dates (e.g. 2024-05-10)
  const dateRegex = /\b(\d{4}-\d{2}-\d{2})\b/g;
  while ((match = dateRegex.exec(sentence)) !== null) {
    const dateStr = match[1];
    if (!allowedFacts.dates.has(dateStr)) {
      return {
        flagged: true,
        mismatch: dateStr,
        reason: `Date mismatch: "${dateStr}" does not exist in chat history`,
      };
    }
  }

  return { flagged: false };
}

/**
 * Runs full verification on a V2 writer output against facts, stats, periods, and messages.
 */
export function verifyNarrative(
  draft: V2WriterOutput,
  stats: ReportStats,
  periods: Period[] = [],
  messages: Message[] = []
): VerificationResult {
  const allowedFacts = buildAllowedFacts(stats, periods, messages);
  const firsts = stats.facts?.firsts || [];
  const flagged: VerificationFlag[] = [];

  const checkSentence = (s: string, location: string) => {
    const trimmed = s.trim();
    if (trimmed.length < 5) return;

    // 1. Unseen claims
    const unseen = isUnseenClaim(trimmed);
    if (unseen.flagged) {
      flagged.push({
        location,
        sentence: trimmed,
        reason: unseen.reason || 'States claim about the unseen as fact',
      });
      return;
    }

    // 2. False firsts
    const first = isFalseFirst(trimmed, firsts);
    if (first.flagged) {
      flagged.push({
        location,
        sentence: trimmed,
        reason: first.reason || 'Unverified first / never claim',
      });
      return;
    }

    // 3. Number / Date mismatches
    const numCheck = checkNumberMismatches(trimmed, allowedFacts);
    if (numCheck.flagged) {
      flagged.push({
        location,
        sentence: trimmed,
        reason: numCheck.reason || 'Number or date mismatch',
      });
      return;
    }
  };

  const checkBlock = (text: string, locationPrefix: string) => {
    const sentences = splitIntoSentences(text);
    for (let i = 0; i < sentences.length; i++) {
      checkSentence(sentences[i], `${locationPrefix}[${i}]`);
    }
  };

  // Check thesis
  if (draft.thesis) {
    checkBlock(draft.thesis, 'thesis');
  }

  // Check opening
  if (draft.opening) {
    for (let i = 0; i < (draft.opening.proof || []).length; i++) {
      checkSentence(draft.opening.proof[i], `opening.proof[${i}]`);
    }
    if (draft.opening.turn) {
      checkSentence(draft.opening.turn, 'opening.turn');
    }
    if (draft.opening.whyYoureHere) {
      checkSentence(draft.opening.whyYoureHere, 'opening.whyYoureHere');
    }
  }

  // Check chapters
  for (let chIdx = 0; chIdx < (draft.chapters || []).length; chIdx++) {
    const ch = draft.chapters[chIdx];
    for (let pIdx = 0; pIdx < (ch.paragraphs || []).length; pIdx++) {
      const p = ch.paragraphs[pIdx];
      const sentences = splitIntoSentences(p);
      for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
        checkSentence(sentences[sIdx], `chapters[${chIdx}].paragraphs[${pIdx}][${sIdx}]`);
      }
    }

    // Check exchange ranges resolve properly
    if (ch.exchangeRanges && ch.exchangeRanges.length > 0 && messages.length > 0) {
      const resolved = resolveExchangeRanges(ch.exchangeRanges, messages);
      if (resolved.length === 0 && ch.exchangeRanges.length > 0) {
        flagged.push({
          location: `chapters[${chIdx}].exchangeRanges`,
          sentence: `Chapter "${ch.title}" exchangeRanges`,
          reason: 'Exchange ranges failed to resolve within valid conversational boundaries',
        });
      }
    }
  }

  // Check turning points
  for (let tpIdx = 0; tpIdx < (draft.turningPoints || []).length; tpIdx++) {
    const tp = draft.turningPoints[tpIdx];
    if (tp.note) {
      checkBlock(tp.note, `turningPoints[${tpIdx}].note`);
    }
  }

  // Check closing
  for (let cIdx = 0; cIdx < (draft.closing || []).length; cIdx++) {
    checkSentence(draft.closing[cIdx], `closing[${cIdx}]`);
  }

  return {
    valid: flagged.length === 0,
    flagged,
  };
}

/**
 * Removes flagged sentences from a draft narrative output.
 * If a paragraph becomes empty, it is dropped.
 * If a whole chapter has all paragraphs dropped, that chapter is dropped.
 */
export function removeFlaggedSentences(
  draft: V2WriterOutput,
  flagged: VerificationFlag[]
): V2WriterOutput {
  if (!flagged || flagged.length === 0) return draft;

  const flaggedSet = new Set(flagged.map((f) => f.sentence.trim()));

  const isFlaggedSentence = (s: string) => {
    const trimmed = s.trim();
    if (flaggedSet.has(trimmed)) return true;
    for (const f of flagged) {
      if (trimmed.includes(f.sentence.trim()) || f.sentence.trim().includes(trimmed)) {
        return true;
      }
    }
    return false;
  };

  // Clone draft
  const cleaned: V2WriterOutput = JSON.parse(JSON.stringify(draft));

  // 1. Clean thesis
  if (cleaned.thesis && isFlaggedSentence(cleaned.thesis)) {
    cleaned.thesis = 'Your conversations showed distinct rhythms of shared closeness and quiet stretches.';
  }

  // 2. Clean opening
  if (cleaned.opening) {
    cleaned.opening.proof = (cleaned.opening.proof || []).filter((p) => !isFlaggedSentence(p));
    if (cleaned.opening.proof.length === 0) {
      cleaned.opening.proof = ['The conversation moved through distinct phases of engagement over time.'];
    }
    if (cleaned.opening.turn && isFlaggedSentence(cleaned.opening.turn)) {
      cleaned.opening.turn = 'Yet you remained steady and present whenever the conversation resumed.';
    }
    if (cleaned.opening.whyYoureHere && isFlaggedSentence(cleaned.opening.whyYoureHere)) {
      cleaned.opening.whyYoureHere = 'Looking back across the entire history helps put the dynamic into perspective.';
    }
  }

  // 3. Clean chapters
  const cleanedChapters = [];
  for (const ch of cleaned.chapters || []) {
    const cleanedParagraphs: string[] = [];
    for (const p of ch.paragraphs || []) {
      const sentences = splitIntoSentences(p);
      const surviving = sentences.filter((s) => !isFlaggedSentence(s));
      if (surviving.length > 0) {
        cleanedParagraphs.push(surviving.join(' '));
      }
    }

    // Keep chapter only if it still has content
    if (cleanedParagraphs.length > 0) {
      ch.paragraphs = cleanedParagraphs;
      cleanedChapters.push(ch);
    }
  }

  // Ensure at least one chapter survives
  if (cleanedChapters.length === 0 && (cleaned.chapters || []).length > 0) {
    cleanedChapters.push({
      title: 'A reflection on the dynamic',
      kind: 'shift',
      paragraphs: ['Your messages reflect two people who shared real warmth across different seasons.'],
      exchangeRanges: [],
    });
  }
  cleaned.chapters = cleanedChapters;

  // 4. Clean turning points
  for (const tp of cleaned.turningPoints || []) {
    if (tp.note && isFlaggedSentence(tp.note)) {
      tp.note = 'A notable shift in the rhythm and tone of your conversations.';
    }
  }

  // 5. Clean closing
  cleaned.closing = (cleaned.closing || []).filter((c) => !isFlaggedSentence(c));
  if (cleaned.closing.length === 0) {
    cleaned.closing = ['Remember that conversations represent moments in time—honest, imperfect, and human.'];
  }

  return cleaned;
}
