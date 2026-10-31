import { Message, Quote, ExchangeRange, ResolvedExchange } from './types.js';

/**
 * Resolves raw exchange ranges { fromId, toId } into concrete conversational dialogue:
 * - Checks both fromId and toId exist in the parsed messages
 * - Checks toId >= fromId
 * - Enforces at most 8 messages in the range
 * - Checks all messages are in one conversation window (gap between adjacent messages < 6 hours)
 * - Resolves to exact quotes with formatted date labels
 * - Drops invalid ranges
 */
export function resolveExchangeRanges(
  ranges: ExchangeRange[],
  messages: Message[]
): ResolvedExchange[] {
  if (!Array.isArray(ranges) || ranges.length === 0 || messages.length === 0) {
    return [];
  }

  const idToIndex = new Map<number, number>();
  for (let i = 0; i < messages.length; i++) {
    idToIndex.set(messages[i].id, i);
  }

  const resolved: ResolvedExchange[] = [];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  for (const r of ranges) {
    if (!r || typeof r.fromId !== 'number' || typeof r.toId !== 'number') {
      continue;
    }

    const fromIdx = idToIndex.get(r.fromId);
    const toIdx = idToIndex.get(r.toId);

    // Both IDs must exist
    if (fromIdx === undefined || toIdx === undefined) {
      continue;
    }

    // Must be in chronological order
    if (toIdx < fromIdx) {
      continue;
    }

    const count = toIdx - fromIdx + 1;
    // Must be at most 8 messages and at least 1 message
    if (count > 8 || count < 1) {
      continue;
    }

    const slice = messages.slice(fromIdx, toIdx + 1);

    // Must be in one conversation window: no gap >= 6 hours between adjacent messages
    let inOneWindow = true;
    for (let k = 1; k < slice.length; k++) {
      const gapMs = slice[k].ts.getTime() - slice[k - 1].ts.getTime();
      if (gapMs >= 6 * 3600 * 1000) {
        inOneWindow = false;
        break;
      }
    }

    if (!inOneWindow) {
      continue;
    }

    const firstTs = slice[0].ts;
    const day = firstTs.getUTCDate();
    const month = MONTHS[firstTs.getUTCMonth()];
    const year = firstTs.getUTCFullYear();
    const label = `${day} ${month} ${year}`;
    const dateStr = firstTs.toISOString().slice(0, 10);

    // Cap displayed exchange length to at most 4 messages to keep chat snippets punchy and prevent chat dumps
    const displaySlice = slice.slice(0, 4);

    const quotes: Quote[] = displaySlice.map((m) => ({
      id: m.id,
      sender: m.sender,
      text: m.text,
      ts: m.ts.toISOString(),
    }));

    resolved.push({
      label,
      date: dateStr,
      messages: quotes,
    });
  }

  return resolved;
}

