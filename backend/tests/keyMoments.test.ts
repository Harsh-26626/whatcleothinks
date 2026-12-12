import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { scoreMessage, rankKeyMoments, buildTranscript, formatDateHeader } from '../src/keyMoments.js';
import { KEY_MOMENT_KEYWORDS } from '../src/keywords.js';
import { computeStats } from '../src/stats.js';
import { computePeriods } from '../src/periods.js';
import { parseChat } from '../src/parser.js';
import { Message, Period, FactsObject } from '../src/types.js';

describe('Chunk 5 - Key-Moment Ranking & Transcript Formatting', () => {
  it('1. scoreMessage accurately scores each individual signal and combinations', () => {
    const silenceIds = new Set<number>([42]);
    const recordDay = '2024-05-15';

    // Normal message: score 0
    const msgNormal: Message = {
      id: 1,
      ts: new Date('2024-05-10T10:00:00Z'),
      sender: 'Aarav',
      text: 'Ok see you tomorrow',
    };
    expect(scoreMessage(msgNormal, 0, 100, silenceIds, recordDay)).toBe(0);

    // Length > 300 chars: score 3
    const msgLong: Message = {
      id: 2,
      ts: new Date('2024-05-10T10:00:00Z'),
      sender: 'Aarav',
      text: 'a'.repeat(305),
    };
    expect(scoreMessage(msgLong, 0, 100, silenceIds, recordDay)).toBe(3);

    // ALL-CAPS message (>= 10 letters): score 3
    const msgAllCaps: Message = {
      id: 3,
      ts: new Date('2024-05-10T10:00:00Z'),
      sender: 'Meera',
      text: 'WHY ARE YOU DOING THIS',
    };
    expect(scoreMessage(msgAllCaps, 0, 100, silenceIds, recordDay)).toBe(3);

    // Emotional keywords in English and Hinglish: score 2 per keyword
    const msgKeywords: Message = {
      id: 4,
      ts: new Date('2024-05-10T10:00:00Z'),
      sender: 'Meera',
      text: 'I am so sorry, mujhe maaf kar do', // matches 'sorry' and 'maaf'
    };
    expect(scoreMessage(msgKeywords, 0, 100, silenceIds, recordDay)).toBe(4);

    // Phrase keyword match: 'should have told'
    const msgPhrase: Message = {
      id: 5,
      ts: new Date('2024-05-10T10:00:00Z'),
      sender: 'Aarav',
      text: 'I should have told you earlier about this',
    };
    expect(scoreMessage(msgPhrase, 0, 100, silenceIds, recordDay)).toBe(2);

    // First message after 21+ day silence: score 5
    const msgSilence: Message = {
      id: 42,
      ts: new Date('2024-05-10T10:00:00Z'),
      sender: 'Meera',
      text: 'Hey',
    };
    expect(scoreMessage(msgSilence, 0, 100, silenceIds, recordDay)).toBe(5);

    // In last 10 messages of chat: score 4
    const msgLast10: Message = {
      id: 95,
      ts: new Date('2024-05-10T10:00:00Z'),
      sender: 'Aarav',
      text: 'Talk soon',
    };
    expect(scoreMessage(msgLast10, 95, 100, silenceIds, recordDay)).toBe(4);

    // On record day: score 3
    const msgRecordDay: Message = {
      id: 50,
      ts: new Date('2024-05-15T12:00:00Z'),
      sender: 'Meera',
      text: 'Busy day',
    };
    expect(scoreMessage(msgRecordDay, 50, 100, silenceIds, recordDay)).toBe(3);

    // Combined signals: On record day (3) + emotional keyword (2) + ALL-CAPS (3)
    const msgCombo: Message = {
      id: 51,
      ts: new Date('2024-05-15T14:00:00Z'),
      sender: 'Aarav',
      text: 'PLEASE STOP TALKING LIKE THAT', // all-caps (3) + 'stop talking' (2) + record day (3) = 8
    };
    expect(scoreMessage(msgCombo, 51, 100, silenceIds, recordDay)).toBe(8);
  });

  it('2. Correctly merges overlapping and contiguous ±15 message windows', () => {
    // Generate a synthetic chat of 100 messages with monotonically increasing timestamps
    const messages: Message[] = [];
    for (let i = 0; i < 100; i++) {
      messages.push({
        id: i,
        ts: new Date(Date.UTC(2024, 0, 1, 10, 0, i)),
        sender: i % 2 === 0 ? 'Aarav' : 'Meera',
        text: `Normal chat message ${i}`,
      });
    }

    // Set two important moments close to each other: index 20 and index 28
    // Window for 20 is [5, 35]. Window for 28 is [13, 43].
    // Merged window must span [5, 43].
    messages[20].text = 'I am so sorry for everything'; // keyword 'sorry'
    messages[28].text = 'I miss you so much'; // keyword 'miss'

    // Another distant moment at index 80: window [65, 95]
    messages[80].text = 'We need to talk about our relationship'; // keyword 'relationship'

    const windows = rankKeyMoments(messages);

    // Expect at least two distinct merged windows: one containing [5, 43] and one containing index 80
    expect(windows.length).toBeGreaterThanOrEqual(2);

    const firstWindow = windows.find((w) => w.startIdx <= 20 && w.endIdx >= 28);
    expect(firstWindow).toBeDefined();
    expect(firstWindow!.startIdx).toBe(5);
    expect(firstWindow!.endIdx).toBe(43);
    expect(firstWindow!.messages.length).toBe(39); // 43 - 5 + 1 = 39

    const secondWindow = windows.find((w) => w.startIdx <= 80 && w.endIdx >= 80);
    expect(secondWindow).toBeDefined();
    expect(secondWindow!.startIdx).toBe(65);
    expect(secondWindow!.endIdx).toBe(99);
  });

  it('3. Enforces at most 3 candidate moments per period', () => {
    // Synthetic chat of 120 messages in one 1-month period
    const period: Period = {
      start: '2024-03-01',
      end: '2024-03-31',
      label: 'Mar 2024',
      months: 1,
      messages: 120,
      activityPerMonth: 120,
      bySender: { Aarav: 60, Meera: 60 },
      initiation: { Aarav: { pct: 50, events: 5 }, Meera: { pct: 50, events: 5 } },
      replyMedianSeconds: { Aarav: 60, Meera: 60 },
      avgMessageLength: 25,
      lateNightPct: 10,
      tone: 50,
      toneReason: 'Test',
      mood: 'Normal',
      keyEvents: [],
      intense: false,
      silent: false,
    };

    const messages: Message[] = [];
    for (let i = 0; i < 120; i++) {
      messages.push({
        id: i,
        ts: new Date(`2024-03-15T12:${String(i % 60).padStart(2, '0')}:00Z`),
        sender: i % 2 === 0 ? 'Aarav' : 'Meera',
        text: `Message ${i}`,
      });
    }

    // Add 10 scored messages in this period at spaced intervals
    // Indices 10, 20, 30, 40, 50, 60, 70, 80, 90, 100
    for (let k = 1; k <= 10; k++) {
      messages[k * 10].text = `Emotional message ${k} sorry love trust`;
    }

    const windows = rankKeyMoments(messages, [period]);

    // Since candidate moments per period are capped at 3:
    // At most 3 windows (or merged windows) can be produced from this single period
    expect(windows.length).toBeLessThanOrEqual(3);
  });

  it('4. buildTranscript formats date headers per day and message lines correctly', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2024-07-13T09:12:00Z'), sender: 'Aarav', text: 'Hey notes mil gaye?' },
      { id: 1, ts: new Date('2024-07-13T09:14:00Z'), sender: 'Meera', text: 'Haan yaar bhej rahi hu' },
      { id: 2, ts: new Date('2024-07-14T23:42:00Z'), sender: 'Aarav', text: 'Soya nahi abhi tak?' },
      { id: 3, ts: new Date('2024-07-14T23:44:00Z'), sender: 'Meera', text: 'Assignment kar rahi thi' },
    ];

    const transcript = buildTranscript(messages);
    const lines = transcript.split('\n');

    expect(lines[0]).toBe('13 Jul 2024');
    expect(lines[1]).toBe('[0] Aarav: Hey notes mil gaye?');
    expect(lines[2]).toBe('[1] Meera: Haan yaar bhej rahi hu');
    expect(lines[3]).toBe('14 Jul 2024');
    expect(lines[4]).toBe('[2] Aarav: Soya nahi abhi tak?');
    expect(lines[5]).toBe('[3] Meera: Assignment kar rahi thi');
  });

  it('5. rankKeyMoments and buildTranscript on real fixture sample_chat_aarav_meera.txt', () => {
    const sampleChatPath = path.resolve(process.cwd(), '../sample_chat_aarav_meera.txt');
    const altPath = path.resolve(process.cwd(), 'sample_chat_aarav_meera.txt');
    const filePath = fs.existsSync(sampleChatPath) ? sampleChatPath : altPath;
    const content = fs.readFileSync(filePath, 'utf-8');

    const parseResult = parseChat(content);
    const periods = computePeriods(parseResult.messages, parseResult.participants);
    const stats = computeStats(parseResult.messages, parseResult.participants);

    const windows = rankKeyMoments(parseResult.messages, periods, stats.facts);

    expect(windows.length).toBeGreaterThanOrEqual(1);
    expect(windows.length).toBeLessThanOrEqual(20);

    // Each window must have messages and valid date bounds
    for (const w of windows) {
      expect(w.messages.length).toBeGreaterThan(0);
      expect(w.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(w.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      // Verify transcript can be built for each window
      const t = buildTranscript(w.messages);
      expect(t.length).toBeGreaterThan(0);
      expect(t).toContain('[')
      expect(t).toContain(']');
    }
  });
});
