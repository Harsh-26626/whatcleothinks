import { Period, FactsObject, SilenceGap, Message, TurningPoint } from './types.js';
import { formatDateKey } from './stats.js';
import { formatDateHeader } from './keyMoments.js';

export interface TurningPointCandidate extends TurningPoint {
  date: string;
  type?: 'tone_drop' | 'tone_rise' | 'silence_break' | 'record_day' | 'last_exchange' | 'first_exchange';
}

/**
 * Selects 3-5 turning points in code as ground truth for the writer.
 * Candidates: largest tone drops, largest tone rises, longest silences and who ended them,
 * the record day, and the last exchange.
 */
export function selectTurningPoints(
  periods: Period[] = [],
  silences: SilenceGap[] = [],
  facts?: FactsObject,
  messages: Message[] = []
): TurningPointCandidate[] {
  const candidates: TurningPointCandidate[] = [];

  // 1. Largest tone drop between consecutive periods
  let maxDrop = 0;
  let maxDropIdx = -1;

  for (let i = 1; i < periods.length; i++) {
    const prev = periods[i - 1];
    const curr = periods[i];
    if (prev.tone !== null && curr.tone !== null) {
      const drop = prev.tone - curr.tone;
      if (drop > maxDrop) {
        maxDrop = drop;
        maxDropIdx = i;
      }
    }
  }

  if (maxDrop >= 10 && maxDropIdx !== -1) {
    const p = periods[maxDropIdx];
    candidates.push({
      date: p.start,
      month: p.start.slice(0, 7),
      label: p.label,
      title: 'Shift in conversation tone',
      note: `Tone dropped from ${periods[maxDropIdx - 1].tone} to ${p.tone} in ${p.label}`,
      type: 'tone_drop',
    });
  }

  // 2. Largest tone rise between consecutive periods
  let maxRise = 0;
  let maxRiseIdx = -1;

  for (let i = 1; i < periods.length; i++) {
    const prev = periods[i - 1];
    const curr = periods[i];
    if (prev.tone !== null && curr.tone !== null) {
      const rise = curr.tone - prev.tone;
      if (rise > maxRise) {
        maxRise = rise;
        maxRiseIdx = i;
      }
    }
  }

  if (maxRise >= 10 && maxRiseIdx !== -1) {
    const p = periods[maxRiseIdx];
    candidates.push({
      date: p.start,
      month: p.start.slice(0, 7),
      label: p.label,
      title: 'Warmth and ease return',
      note: `Tone rose from ${periods[maxRiseIdx - 1].tone} to ${p.tone} in ${p.label}`,
      type: 'tone_rise',
    });
  }

  // 3. Longest silences and who ended them
  if (silences.length > 0) {
    const sortedSilences = [...silences].sort((a, b) => b.days - a.days);
    const topSilence = sortedSilences[0];
    const silenceDate = new Date(topSilence.end + 'T00:00:00Z');
    candidates.push({
      date: topSilence.end,
      month: topSilence.end.slice(0, 7),
      label: formatDateHeader(silenceDate),
      title: 'Longest pause in conversation',
      note: `${topSilence.days} days of silence, ended by ${topSilence.restartedBy}`,
      type: 'silence_break',
    });

    if (sortedSilences.length > 1 && sortedSilences[1].days >= 30) {
      const secondSilence = sortedSilences[1];
      const secondDate = new Date(secondSilence.end + 'T00:00:00Z');
      candidates.push({
        date: secondSilence.end,
        month: secondSilence.end.slice(0, 7),
        label: formatDateHeader(secondDate),
        title: 'Extended quiet period',
        note: `${secondSilence.days} days of silence, ended by ${secondSilence.restartedBy}`,
        type: 'silence_break',
      });
    }
  }

  // 4. Record day
  if (facts?.recordDay && facts.recordDay.count > 0 && facts.recordDay.date) {
    const rDate = new Date(facts.recordDay.date + 'T00:00:00Z');
    candidates.push({
      date: facts.recordDay.date,
      month: facts.recordDay.date.slice(0, 7),
      label: formatDateHeader(rDate),
      title: 'Peak message exchange',
      note: `Record volume with ${facts.recordDay.count} messages in a single day`,
      type: 'record_day',
    });
  }

  // 5. Last exchange
  if (messages.length > 0) {
    const lastMsg = messages[messages.length - 1];
    const lastDateKey = formatDateKey(lastMsg.ts);
    candidates.push({
      date: lastDateKey,
      month: lastDateKey.slice(0, 7),
      label: formatDateHeader(lastMsg.ts),
      title: 'Where the chat leaves off',
      note: 'The final exchange in this exported conversation',
      type: 'last_exchange',
    });
  }

  // Deduplicate candidates by exact date
  const seenDates = new Set<string>();
  const uniqueCandidates: TurningPointCandidate[] = [];

  for (const c of candidates) {
    if (!seenDates.has(c.date)) {
      seenDates.add(c.date);
      uniqueCandidates.push(c);
    }
  }

  // If fewer than 3, add the beginning of the chat
  if (uniqueCandidates.length < 3 && messages.length > 0) {
    const firstMsg = messages[0];
    const firstDateKey = formatDateKey(firstMsg.ts);
    if (!seenDates.has(firstDateKey)) {
      seenDates.add(firstDateKey);
      uniqueCandidates.push({
        date: firstDateKey,
        month: firstDateKey.slice(0, 7),
        label: formatDateHeader(firstMsg.ts),
        title: 'How it began',
        note: 'First message in the analysed chat history',
        type: 'first_exchange',
      });
    }
  }

  // Sort chronologically by date
  uniqueCandidates.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Cap at 5 candidates
  if (uniqueCandidates.length > 5) {
    return uniqueCandidates.slice(0, 5);
  }

  return uniqueCandidates;
}

