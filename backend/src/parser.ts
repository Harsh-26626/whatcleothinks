import AdmZip from 'adm-zip';
import { Message } from './types.js';

export interface ParseResult {
  messages: Message[];
  participants: string[];
  dateRange: { start: string; end: string };
  isGroup: boolean;
}

// Regex to test Android or iPhone header
// Normalises U+202F and U+00A0 to standard space, strips U+200E, U+200F, U+200B, U+FEFF
export function normalizeText(text: string): string {
  return text
    .replace(/[\u200E\u200F\u200B\uFEFF]/g, '')
    .replace(/[\u202F\u00A0]/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

export function extractTextFromFileBuffer(buffer: Buffer, originalName?: string): string {
  // Check if buffer is a zip (starts with 'PK\x03\x04') or filename ends with .zip
  const isZip = (originalName && originalName.toLowerCase().endsWith('.zip')) ||
    (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04);

  if (isZip) {
    try {
      const zip = new AdmZip(buffer);
      const zipEntries = zip.getEntries();
      const txtEntry = zipEntries.find((entry) => !entry.isDirectory && entry.entryName.toLowerCase().endsWith('.txt'));
      if (!txtEntry) {
        throw new Error('No .txt file found inside zip archive');
      }
      return normalizeText(txtEntry.getData().toString('utf-8'));
    } catch (err: any) {
      throw new Error(err.message || 'Failed to extract text from zip archive');
    }
  }

  return normalizeText(buffer.toString('utf-8'));
}

const SYSTEM_PATTERNS = [
  /^<media omitted>$/i,
  /^media omitted\.?$/i,
  /^<?image omitted>?\.?$/i,
  /^<?sticker omitted>?\.?$/i,
  /^<?video omitted>?\.?$/i,
  /^<?audio omitted>?\.?$/i,
  /^<?gif omitted>?\.?$/i,
  /^<?document omitted>?\.?$/i,
  /^<?contact card omitted>?\.?$/i,
  /^this message was deleted\.?$/i,
  /^you deleted this message\.?$/i,
  /security code changed/i,
  /^missed (voice|video|group) call\.?$/i,
  /^waiting for this message/i,
  /^messages and calls are end-to-end encrypted/i,
  /^null$/i,
];

export function isSystemMessage(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return SYSTEM_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function isSystemSender(sender: string): boolean {
  const s = sender.trim().toLowerCase();
  return (
    s.startsWith('messages and calls are end-to-end encrypted') ||
    s.includes('security code') ||
    s === 'whatsapp' ||
    s === 'system'
  );
}

export function cleanMessageText(text: string): string {
  return text
    .replace(/<this message was edited>/gi, '')
    .trim();
}

function parseAmPm(val?: string | null): boolean | null {
  if (!val) return null;
  const clean = val.toLowerCase().replace(/\./g, '').trim();
  if (clean === 'pm') return true;
  if (clean === 'am') return false;
  return null;
}

export function parseChat(rawContent: string): ParseResult {
  const cleaned = normalizeText(rawContent);
  const lines = cleaned.split('\n');

  // Match Android:
  // "12/03/24, 9:41 pm - Name: message" or "7/26/24, 12:21 PM - Name: message" or "12/03/2024, 21:41 - Name: message"
  // Dashes can be hyphen -, en-dash –, or em-dash -
  const androidRegex = /^(\d{1,4})[./-](\d{1,4})[./-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([aApP]\.?[mM]\.?))?\s*[-–-]\s*(.+)$/;

  // Match iPhone:
  // "[12/03/24, 9:41:22 PM] Name: message" or "[7/26/24, 12:21:45 PM] Name: message" or "[12/03/2024, 21:41:22] Name: message"
  const iphoneRegex = /^\[(\d{1,4})[./-](\d{1,4})[./-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([aApP]\.?[mM]\.?))?\][:\s]*\s*(.+)$/;

  interface CandidateLine {
    raw1: number;
    raw2: number;
    raw3: number;
    hours: number;
    minutes: number;
    seconds: number;
    isPm: boolean | null;
    rest: string;
  }

  const parsedLines: { candidate?: CandidateLine; raw: string }[] = [];
  let hasFirstGt12 = false;
  let hasSecondGt12 = false;
  let hasYearFirst = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match = line.match(androidRegex);
    if (!match) {
      match = line.match(iphoneRegex);
    }

    if (match) {
      const raw1 = parseInt(match[1], 10);
      const raw2 = parseInt(match[2], 10);
      const raw3 = parseInt(match[3], 10);
      const hours = parseInt(match[4], 10);
      const minutes = parseInt(match[5], 10);
      const seconds = match[6] ? parseInt(match[6], 10) : 0;
      const isPm = parseAmPm(match[7]);
      const rest = match[8];

      let n1: number;
      let n2: number;
      if (raw1 > 1000) {
        hasYearFirst = true;
        n1 = raw2;
        n2 = raw3;
      } else {
        n1 = raw1;
        n2 = raw2;
      }

      if (n1 > 12) hasFirstGt12 = true;
      if (n2 > 12) hasSecondGt12 = true;

      parsedLines.push({
        candidate: {
          raw1,
          raw2,
          raw3,
          hours,
          minutes,
          seconds,
          isPm,
          rest,
        },
        raw: line,
      });
    } else {
      parsedLines.push({ raw: line });
    }
  }

  // Date order resolution:
  // If any first number is >12, use DD/MM.
  // If any second number is >12, use MM/DD.
  // If ambiguous, default to DD/MM (India standard) unless year is first (ISO YYYY-MM-DD).
  const isDayFirst = hasFirstGt12 || (!hasSecondGt12 && !hasYearFirst);

  const rawMessages: { ts: Date; sender: string; text: string }[] = [];
  let currentMsg: { ts: Date; sender: string; text: string } | null = null;
  let lastLineWasAccepted = false;

  for (const item of parsedLines) {
    if (item.candidate) {
      if (currentMsg) {
        rawMessages.push(currentMsg);
        currentMsg = null;
      }

      const c = item.candidate;
      let year: number;
      let n1: number;
      let n2: number;

      if (c.raw1 > 1000) {
        year = c.raw1;
        n1 = c.raw2;
        n2 = c.raw3;
      } else {
        year = c.raw3 < 100 ? c.raw3 + 2000 : c.raw3;
        n1 = c.raw1;
        n2 = c.raw2;
      }

      const day = isDayFirst ? n1 : n2;
      const month = isDayFirst ? n2 : n1;

      // Validate day & month
      if (month < 1 || month > 12 || day < 1 || day > 31) {
        lastLineWasAccepted = false;
        continue;
      }

      let hour = c.hours;
      if (c.isPm !== null) {
        if (c.isPm && hour < 12) hour += 12;
        if (!c.isPm && hour === 12) hour = 0;
      }

      const dateUtc = new Date(Date.UTC(year, month - 1, day, hour, c.minutes, c.seconds));

      const colonIndex = c.rest.indexOf(': ');
      if (colonIndex <= 0) {
        // System notification line without sender (e.g. encryption notice, security code changed)
        lastLineWasAccepted = false;
        continue;
      }

      const sender = c.rest.substring(0, colonIndex).trim();
      const text = c.rest.substring(colonIndex + 2);

      if (!sender || isSystemSender(sender)) {
        lastLineWasAccepted = false;
        continue;
      }

      currentMsg = {
        ts: dateUtc,
        sender,
        text,
      };
      lastLineWasAccepted = true;
    } else {
      // Continuation line of multi-line message
      if (lastLineWasAccepted && currentMsg) {
        currentMsg.text += '\n' + item.raw;
      }
    }
  }

  if (currentMsg) {
    rawMessages.push(currentMsg);
  }

  // Filter system messages and empty messages
  const filteredMessages: Message[] = [];
  let nextId = 0;

  for (const msg of rawMessages) {
    const cleanedText = cleanMessageText(msg.text);
    if (!cleanedText) continue;
    if (isSystemMessage(cleanedText)) continue;

    filteredMessages.push({
      id: nextId++,
      ts: msg.ts,
      sender: msg.sender,
      text: cleanedText,
    });
  }

  if (filteredMessages.length < 50) {
    throw new Error('too_short');
  }

  // Find distinct participants
  const senderCounts: Record<string, number> = {};
  for (const m of filteredMessages) {
    senderCounts[m.sender] = (senderCounts[m.sender] || 0) + 1;
  }

  const participants = Object.keys(senderCounts).sort(
    (a, b) => senderCounts[b] - senderCounts[a]
  );
  const isGroup = participants.length > 2;

  const firstMsg = filteredMessages[0];
  const lastMsg = filteredMessages[filteredMessages.length - 1];

  const formatDate = (d: Date) => {
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  return {
    messages: filteredMessages,
    participants,
    dateRange: {
      start: formatDate(firstMsg.ts),
      end: formatDate(lastMsg.ts),
    },
    isGroup,
  };
}
