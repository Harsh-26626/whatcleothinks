import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resolveExchangeRanges } from '../src/exchanges.js';
import {
  buildCleoV2SystemPrompt,
  v2WriterOutputSchema,
  generateStubReport,
  runPipeline,
} from '../src/pipeline.js';
import { Message, ReportStats, Period } from '../src/types.js';
import { postReportSchema, validateUserNote } from '../src/routes/reports.js';
import { Prisma } from '@prisma/client';

describe('Chunk 8 - Cleo Writer, Exchanges, and User Note', () => {
  const sampleMessages: Message[] = [
    { id: 1, sender: 'Alice', text: 'Hey, are you free tomorrow?', ts: new Date('2024-05-10T10:00:00Z') },
    { id: 2, sender: 'Bob', text: 'Yes! What time were you thinking?', ts: new Date('2024-05-10T10:05:00Z') },
    { id: 3, sender: 'Alice', text: 'Around 2pm near the cafe', ts: new Date('2024-05-10T10:10:00Z') },
    { id: 4, sender: 'Bob', text: 'Perfect, see you there!', ts: new Date('2024-05-10T10:15:00Z') },
    { id: 5, sender: 'Alice', text: 'Hey, thanks for meeting up', ts: new Date('2024-05-10T18:00:00Z') }, // 7h 45m gap
    { id: 6, sender: 'Bob', text: 'Had a great time!', ts: new Date('2024-05-10T18:10:00Z') },
    { id: 7, sender: 'Alice', text: 'msg 7', ts: new Date('2024-05-10T18:15:00Z') },
    { id: 8, sender: 'Bob', text: 'msg 8', ts: new Date('2024-05-10T18:20:00Z') },
    { id: 9, sender: 'Alice', text: 'msg 9', ts: new Date('2024-05-10T18:25:00Z') },
    { id: 10, sender: 'Bob', text: 'msg 10', ts: new Date('2024-05-10T18:30:00Z') },
    { id: 11, sender: 'Alice', text: 'msg 11', ts: new Date('2024-05-10T18:35:00Z') },
    { id: 12, sender: 'Bob', text: 'msg 12', ts: new Date('2024-05-10T18:40:00Z') },
    { id: 13, sender: 'Alice', text: 'msg 13', ts: new Date('2024-05-10T18:45:00Z') },
    { id: 14, sender: 'Bob', text: 'msg 14', ts: new Date('2024-05-10T18:50:00Z') },
    { id: 15, sender: 'Alice', text: 'msg 15', ts: new Date('2024-05-10T18:55:00Z') },
  ];

  describe('Exchange Resolution (resolveExchangeRanges)', () => {
    it('resolves valid continuous exchanges within a 6-hour window into quotes and readable date label', () => {
      const ranges = [{ fromId: 1, toId: 4 }];
      const resolved = resolveExchangeRanges(ranges, sampleMessages);

      expect(resolved).toHaveLength(1);
      expect(resolved[0].label).toBe('10 May 2024');
      expect(resolved[0].date).toBe('2024-05-10');
      expect(resolved[0].messages).toHaveLength(4);
      expect(resolved[0].messages[0].id).toBe(1);
      expect(resolved[0].messages[3].id).toBe(4);
    });

    it('rejects ranges with more than 8 messages', () => {
      // 1 to 10 has 10 messages
      const ranges = [{ fromId: 1, toId: 10 }];
      const resolved = resolveExchangeRanges(ranges, sampleMessages);
      expect(resolved).toHaveLength(0);
    });

    it('rejects ranges where adjacent messages have a gap >= 6 hours', () => {
      // Message 4 is at 10:15, Message 5 is at 18:00 (gap is 7h 45m)
      const ranges = [{ fromId: 4, toId: 6 }];
      const resolved = resolveExchangeRanges(ranges, sampleMessages);
      expect(resolved).toHaveLength(0);
    });

    it('rejects ranges where fromId or toId does not exist', () => {
      const ranges = [
        { fromId: 999, toId: 2 },
        { fromId: 1, toId: 888 },
      ];
      const resolved = resolveExchangeRanges(ranges, sampleMessages);
      expect(resolved).toHaveLength(0);
    });

    it('rejects reversed ranges where toId is before fromId', () => {
      const ranges = [{ fromId: 4, toId: 2 }];
      const resolved = resolveExchangeRanges(ranges, sampleMessages);
      expect(resolved).toHaveLength(0);
    });
  });

  describe('Cleo V2 System Prompt (buildCleoV2SystemPrompt)', () => {
    it('fills all template placeholders correctly and contains required directives', () => {
      const prompt = buildCleoV2SystemPrompt('2024-11-02', 'Aarav', 'Meera', 'romance');

      expect(prompt).toContain('Today is 2024-11-02');
      expect(prompt).toContain('Aarav and Meera');
      expect(prompt).toContain('Chat type: romance');

      // Check Voice & Persona
      expect(prompt).toContain('VOICE & PERSONA');
      expect(prompt).toContain('NOT an analytical machine');
      expect(prompt).toContain('Talk directly to Aarav ("you")');

      // Check Critical Writing Rules
      expect(prompt).toContain('CRITICAL WRITING RULES');
      expect(prompt).toContain('NO CALENDAR DATES OR TIMESTAMPS IN PROSE');
      expect(prompt).toContain('NO MESSAGE IDs');
      expect(prompt).toContain('STORY & VIBE OVER DATA');
      expect(prompt).toContain('RARE & SHORT EXCHANGES');

      // Check Structure
      expect(prompt).toContain('STRUCTURE');
      expect(prompt).toContain('Thesis: One bold, insightful sentence');

      // Check Safety
      expect(prompt).toContain('SAFETY');
      expect(prompt).toContain('Tele-MANAS (14416 in India)');
    });
  });

  describe('V2 Writer Output Schema (v2WriterOutputSchema)', () => {
    it('successfully parses a compliant V2 output', () => {
      const validJson = {
        title: 'The Balance of Effort',
        thesis: 'You consistently matched enthusiasm with subtle hesitation.',
        opening: {
          patternId: 'pat-1',
          proof: [
            'On 10 May 2024, you answered immediately.',
            'On 15 June 2024, you waited 3 days before checking in.',
            'Across August, you shared notes but kept plans tentative.',
          ],
          turn: 'Yet you spent most of this chat showing up when it truly mattered.',
          whyYoureHere: 'It has been 14 days since the last message, and looking back brings clarity.',
        },
        chapters: [
          {
            title: 'The initial spark and shared jokes',
            kind: 'opening',
            paragraphs: ['Paragraph 1 with date 10 May 2024.', 'Paragraph 2 with quote.'],
            exchangeRanges: [{ fromId: 1, toId: 3 }],
          },
          {
            title: 'Where silence replaced conversation',
            kind: 'shift',
            paragraphs: ['Paragraph 1 on 15 June 2024.', 'Paragraph 2.'],
            exchangeRanges: [],
          },
        ],
        turningPoints: [
          {
            date: '2024-05-10',
            title: 'The first deep conversation',
            note: 'A shift towards shared vulnerability.',
          },
        ],
        closing: ['Take what served you and leave the rest.', 'Keep moving forward.'],
        safetyNote: null,
      };

      const parsed = v2WriterOutputSchema.parse(validJson);
      expect(parsed.title).toBe('The Balance of Effort');
      expect(parsed.thesis).toBe('You consistently matched enthusiasm with subtle hesitation.');
      expect(parsed.opening.patternId).toBe('pat-1');
      expect(parsed.chapters).toHaveLength(2);
      expect(parsed.chapters[0].exchangeRanges).toEqual([{ fromId: 1, toId: 3 }]);
    });

    it('accepts null patternId when patterns are empty', () => {
      const validJson = {
        title: 'Reflections',
        thesis: 'A journey through shared moments.',
        opening: {
          patternId: null,
          proof: ['Detail 1 on 10 May 2024'],
          turn: 'Yet you remained connected.',
          whyYoureHere: 'Looking back on the last 5 days.',
        },
        chapters: [
          {
            title: 'A chapter',
            paragraphs: ['Some text with 10 May 2024.'],
            exchangeRanges: [],
          },
        ],
        turningPoints: [
          {
            date: '2024-05-10',
            title: 'A turn',
            note: 'Explanation',
          },
        ],
        closing: ['Closing thought.'],
        safetyNote: null,
      };

      const parsed = v2WriterOutputSchema.parse(validJson);
      expect(parsed.opening.patternId).toBeNull();
    });

    it('rejects invalid json missing thesis or opening turn', () => {
      const invalidJson = {
        title: 'Missing Thesis',
        opening: {
          patternId: null,
          proof: ['Detail 1'],
          whyYoureHere: 'Why',
        },
        chapters: [],
        turningPoints: [],
        closing: [],
      };

      expect(() => v2WriterOutputSchema.parse(invalidJson)).toThrow();
    });
  });

  describe('User Note Handling & Security', () => {
    it('accepts valid userNote <= 500 characters and trims it', () => {
      const raw = '   I just want to know if I overreacted last month.   ';
      const result = validateUserNote(raw);
      expect(result.error).toBeUndefined();
      expect(result.value).toBe('I just want to know if I overreacted last month.');
    });

    it('accepts undefined and null userNote', () => {
      expect(validateUserNote(undefined)).toEqual({ value: undefined });
      expect(validateUserNote(null)).toEqual({ value: undefined });
      expect(validateUserNote('   ')).toEqual({ value: undefined });
    });

    it('rejects userNote longer than 500 characters', () => {
      const longNote = 'a'.repeat(501);
      const result = validateUserNote(longNote);
      expect(result.error).toBe('User note must be at most 500 characters.');
      expect(result.value).toBeUndefined();
    });

    it('rejects non-string userNote', () => {
      const result = validateUserNote(12345);
      expect(result.error).toBe('User note must be a string.');
      expect(result.value).toBeUndefined();
    });

    it('verifies userNote is not in Prisma Report model columns (non-persisted)', () => {
      // Prisma.ReportScalarFieldEnum contains all actual columns in the PostgreSQL reports table
      const fields = Object.keys(Prisma.ReportScalarFieldEnum);
      expect(fields).not.toContain('userNote');
      expect(fields).not.toContain('note');
    });
  });

  describe('V2 Pipeline Integration & Stub Report', () => {
    const stats: ReportStats = {
      totalMessages: 15,
      bySender: { Alice: 8, Bob: 7 },
      shareOfVoice: { Alice: 53.3, Bob: 46.7 },
      initiationPct: { Alice: 60, Bob: 40 },
      replyMedianMinutes: { Alice: 5, Bob: 5 },
      replyTime: {
        Alice: { medianMinutes: 5, p90Minutes: 15, under1mPct: 20, over1hPct: 0, over6hPct: 0, count: 7 },
        Bob: { medianMinutes: 5, p90Minutes: 15, under1mPct: 20, over1hPct: 0, over6hPct: 0, count: 7 },
      },
      silences: [],
      recordDay: { date: '2024-05-10', count: 15 },
      longestStreakDays: 1,
      longestSilenceDays: 0,
      hourly: new Array(24).fill(0),
      lateNightPct: 0,
      topWords: { Alice: [], Bob: [] },
      topEmojis: { Alice: [], Bob: [] },
      facts: {
        today: '2024-11-02',
        firstMessage: '2024-05-10T10:00:00Z',
        lastMessage: '2024-05-10T18:55:00Z',
        daysSinceLast: 176,
        analysedRange: { start: '2024-05-10', end: '2024-05-10' },
        recordDay: { date: '2024-05-10', count: 15, needsContentCheck: false },
        initiation: { overall: { Alice: { pct: 60, events: 3 }, Bob: { pct: 40, events: 2 } } },
        firsts: [],
        lastMessages: [],
      },
    };

    const periods: Period[] = [
      {
        start: '2024-05-01',
        end: '2024-05-31',
        label: 'May 2024',
        months: 1,
        messages: 15,
        activityPerMonth: 15,
        tone: 80,
        toneReason: 'Friendly banter',
        mood: 'Warm and friendly',
        keyEvents: ['Coffee meetup'],
      },
    ];

    it('generates a report with V2 shape (thesis, opening, chapters, exchanges) and backward-compatible shims', async () => {
      const report = await generateStubReport(
        sampleMessages,
        stats,
        [],
        {
          chatType: 'romance',
          personaId: 'cleo',
          myName: 'Alice',
          participants: ['Alice', 'Bob'],
          pipelineV2: true,
        },
        undefined,
        periods
      );

      expect(report.narrative.thesis).toBeDefined();
      expect(typeof report.narrative.thesis).toBe('string');
      expect(report.narrative.opening).toBeDefined();
      expect(report.narrative.opening?.proof).toHaveLength(3);
      expect(report.narrative.opening?.turn).toBeDefined();
      expect(report.narrative.opening?.whyYoureHere).toBeDefined();

      expect(report.narrative.chapters).toBeDefined();
      expect(report.narrative.chapters!.length).toBeGreaterThan(0);
      expect(report.narrative.chapters![0].exchanges).toBeDefined();

      // Backward-compatibility shims
      expect(report.narrative.intro).toBeDefined();
      expect(report.narrative.intro.length).toBeGreaterThan(0);
      expect(report.narrative.sections).toBeDefined();
      expect(report.narrative.sections.length).toBeGreaterThan(0);
      expect(report.narrative.turningPoints).toBeDefined();
      expect(report.narrative.closing).toBeDefined();
    });
  });
});
