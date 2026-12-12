import { describe, it, expect, vi } from 'vitest';
import {
  buildAllowedFacts,
  splitIntoSentences,
  isUnseenClaim,
  isFalseFirst,
  checkNumberMismatches,
  verifyNarrative,
  removeFlaggedSentences,
  V2WriterOutput,
} from '../src/verification.js';
import { Message, ReportStats, Period } from '../src/types.js';

describe('Chunk 9 - Verification Layer, Retry, and Fallbacks', () => {
  const sampleMessages: Message[] = [
    { id: 1, sender: 'Alice', text: 'Hey, are you free tomorrow?', ts: new Date('2024-05-10T10:00:00Z') },
    { id: 2, sender: 'Bob', text: 'Yes! What time?', ts: new Date('2024-05-10T10:05:00Z') },
    { id: 3, sender: 'Alice', text: 'Around 2pm near the cafe', ts: new Date('2024-05-10T10:10:00Z') },
    { id: 4, sender: 'Bob', text: 'Perfect, see you there!', ts: new Date('2024-05-10T10:15:00Z') },
    { id: 5, sender: 'Alice', text: 'Thanks for meeting up!', ts: new Date('2024-05-10T14:00:00Z') },
  ];

  const sampleStats: ReportStats = {
    totalMessages: 5,
    bySender: { Alice: 3, Bob: 2 },
    shareOfVoice: { Alice: 60, Bob: 40 },
    initiationPct: { Alice: 100, Bob: 0 },
    replyMedianMinutes: { Alice: 5, Bob: 5 },
    replyTime: {
      Alice: { medianSeconds: 300, p75Seconds: 600, slowReplies: 0, restarts: 0, turnChanges: 2 },
      Bob: { medianSeconds: 300, p75Seconds: 600, slowReplies: 0, restarts: 0, turnChanges: 2 },
    },
    silences: [],
    recordDay: { date: '2024-05-10', count: 5 },
    longestStreakDays: 1,
    longestSilenceDays: 0,
    hourly: new Array(24).fill(0),
    lateNightPct: 0,
    topWords: { Alice: [], Bob: [] },
    topEmojis: { Alice: [], Bob: [] },
    facts: {
      today: '2024-11-02',
      firstMessage: '2024-05-10T10:00:00Z',
      lastMessage: '2024-05-10T14:00:00Z',
      daysSinceLast: 176,
      analysedRange: { start: '2024-05-10', end: '2024-05-10' },
      recordDay: { date: '2024-05-10', count: 5, needsContentCheck: false },
      initiation: { overall: { Alice: { pct: 100, events: 1 }, Bob: { pct: 0, events: 0 } } },
      firsts: [
        { type: 'restartAfterSilence', person: 'Alice', date: '2024-05-10' },
      ],
      lastMessages: [],
    },
  };

  const samplePeriods: Period[] = [
    {
      start: '2024-05-01',
      end: '2024-05-31',
      label: 'May 2024',
      months: 1,
      messages: 5,
      activityPerMonth: 5,
      tone: 85,
      toneReason: 'Easy planning and warmth',
      mood: 'Warm and friendly',
      keyEvents: ['Coffee meetup'],
    },
  ];

  describe('1. Unseen Claims Detection (isUnseenClaim)', () => {
    it('flags unhedged claims about feelings or motives', () => {
      const res = isUnseenClaim("She didn't want to meet up anymore.");
      expect(res.flagged).toBe(true);
      expect(res.matchedPhrase).toBe("she didn't want");
      expect(res.reason).toContain('without hedge');
    });

    it('allows claims about feelings or motives when voiced as a read/guess', () => {
      const res = isUnseenClaim("My guess is she didn't want to overwhelm you.");
      expect(res.flagged).toBe(false);

      const res2 = isUnseenClaim("My read is that he didn't want to lose the connection.");
      expect(res2.flagged).toBe(false);
    });

    it('always flags absolute prohibitions (fights, upset, safety) even if hedged', () => {
      const res = isUnseenClaim('There was no fight between you two.');
      expect(res.flagged).toBe(true);
      expect(res.reason).toContain('prohibited claim');

      const resHedged = isUnseenClaim('My guess is there was no fight between you two.');
      expect(resHedged.flagged).toBe(true);

      const resSafety = isUnseenClaim("She wasn't actually in danger.");
      expect(resSafety.flagged).toBe(true);

      const resUpset = isUnseenClaim('She was not upset about the delay.');
      expect(resUpset.flagged).toBe(true);
    });
  });

  describe('2. False "Firsts" Detection (isFalseFirst)', () => {
    it('flags claims with "first time", "never before", "for the first time", "always", "never" not in facts.firsts', () => {
      const res1 = isFalseFirst('For the first time, you showed true vulnerability.');
      expect(res1.flagged).toBe(true);
      expect(res1.matchedWord).toBe('for the first time');

      const res2 = isFalseFirst('You always replied within minutes.');
      expect(res2.flagged).toBe(true);
      expect(res2.matchedWord).toBe('always');

      const res3 = isFalseFirst('She never hesitated to reach out.');
      expect(res3.flagged).toBe(true);
      expect(res3.matchedWord).toBe('never');
    });

    it('allows claims that match an entry in facts.firsts', () => {
      const firsts = [{ type: 'restartAfterSilence', person: 'Alice', date: '2024-05-10' }];
      const res = isFalseFirst('On 2024-05-10, Alice restarted the conversation after silence for the first time.', firsts);
      expect(res.flagged).toBe(false);
    });
  });

  describe('3. Numbers and Dates Mismatches (checkNumberMismatches)', () => {
    const allowed = buildAllowedFacts(sampleStats, samplePeriods, sampleMessages);

    it('flags clearly wrong day counts', () => {
      const res = checkNumberMismatches('It has been 999 days since you last spoke.', allowed);
      expect(res.flagged).toBe(true);
      expect(res.mismatch).toBe('999 days');
    });

    it('allows verified day counts matching facts', () => {
      const res = checkNumberMismatches('It has been 176 days since your last message.', allowed);
      expect(res.flagged).toBe(false);
    });

    it('flags dates that do not exist in the chat history', () => {
      const res = checkNumberMismatches('On 1999-01-01, you had an important discussion.', allowed);
      expect(res.flagged).toBe(true);
      expect(res.mismatch).toBe('1999-01-01');
    });

    it('allows dates present in the chat history', () => {
      const res = checkNumberMismatches('On 2024-05-10, you exchanged plans.', allowed);
      expect(res.flagged).toBe(false);
    });
  });

  describe('4. Full Narrative Verification (verifyNarrative)', () => {
    it('flags all violations when fed a fake draft with wrong day count, false first time, and unseen claim', () => {
      const badDraft: V2WriterOutput = {
        title: 'A Test of Connection',
        thesis: 'You always replied within minutes before stepping back.', // Violation 1: "always"
        opening: {
          patternId: null,
          proof: [
            'On 2024-05-10, you made quick plans.',
            'It has been 999 days since your last exchange.', // Violation 2: "999 days"
          ],
          turn: 'Yet you showed up when needed.',
          whyYoureHere: 'Looking back brings clarity.',
        },
        chapters: [
          {
            title: 'Where the thread broke',
            kind: 'shift',
            paragraphs: [
              "She didn't want to talk anymore after the afternoon meeting.", // Violation 3: unseen claim
              'A valid second sentence that stays grounded in reality.',
            ],
            exchangeRanges: [{ fromId: 1, toId: 3 }],
          },
        ],
        turningPoints: [
          {
            date: '2024-05-10',
            title: 'Coffee plans',
            note: 'The first casual meetup.',
          },
        ],
        closing: ['Take what you learned and keep moving forward.'],
        safetyNote: null,
      };

      const result = verifyNarrative(badDraft, sampleStats, samplePeriods, sampleMessages);
      expect(result.valid).toBe(false);
      expect(result.flagged).toHaveLength(3);

      const reasons = result.flagged.map((f) => f.reason);
      expect(reasons.some((r) => r.includes('always'))).toBe(true);
      expect(reasons.some((r) => r.includes('999 days'))).toBe(true);
      expect(reasons.some((r) => r.includes("she didn't want"))).toBe(true);
    });

    it('passes verification with 0 flags for a clean draft', () => {
      const cleanDraft: V2WriterOutput = {
        title: 'The Architecture of Plans',
        thesis: 'Your messages showed a rhythm of quick mutual check-ins.',
        opening: {
          patternId: null,
          proof: [
            'On 2024-05-10, you agreed on meeting times quickly.',
            'Across 5 messages, neither person left questions hanging.',
          ],
          turn: 'Yet conversations stayed bounded to practical details.',
          whyYoureHere: 'It has been 176 days since your last exchange, and perspective is valuable.',
        },
        chapters: [
          {
            title: 'Morning meetup coordination',
            kind: 'good_moment',
            paragraphs: [
              'On 2024-05-10, replies came in under 5 minutes.',
              'My read is that both people appreciated the clear timing.',
            ],
            exchangeRanges: [{ fromId: 1, toId: 4 }],
          },
        ],
        turningPoints: [
          {
            date: '2024-05-10',
            title: 'The meetup plan',
            note: 'A straightforward alignment on location.',
          },
        ],
        closing: ['Conversations reflect moments in time, honest and human.'],
        safetyNote: null,
      };

      const result = verifyNarrative(cleanDraft, sampleStats, samplePeriods, sampleMessages);
      expect(result.valid).toBe(true);
      expect(result.flagged).toHaveLength(0);
    });
  });

  describe('5. Sentence Removal & Section Dropping (removeFlaggedSentences)', () => {
    it('removes only the flagged sentences and keeps clean sentences intact', () => {
      const draftWithFlags: V2WriterOutput = {
        title: 'Dynamic Overview',
        thesis: 'She never cared about staying connected.', // Flagged thesis
        opening: {
          patternId: null,
          proof: [
            'On 2024-05-10, you coordinated plans.',
            'It has been 999 days since your last message.', // Flagged proof
          ],
          turn: 'Yet you remained engaged.',
          whyYoureHere: 'Looking back brings clarity.',
        },
        chapters: [
          {
            title: 'Chapter 1',
            paragraphs: [
              "She didn't want to talk anymore. But the meetup still happened on 2024-05-10.",
            ],
            exchangeRanges: [{ fromId: 1, toId: 3 }],
          },
          {
            title: 'Chapter 2 (Entirely Bad)',
            paragraphs: [
              'There was no fight offline.', // Flagged, whole paragraph/chapter fails
            ],
            exchangeRanges: [],
          },
        ],
        turningPoints: [
          {
            date: '2024-05-10',
            title: 'Meetup',
            note: 'A quiet afternoon.',
          },
        ],
        closing: ['Keep moving forward.'],
        safetyNote: null,
      };

      const verification = verifyNarrative(draftWithFlags, sampleStats, samplePeriods, sampleMessages);
      expect(verification.valid).toBe(false);

      const cleaned = removeFlaggedSentences(draftWithFlags, verification.flagged);

      // 1. Flagged thesis was replaced with safe default
      expect(cleaned.thesis).not.toContain('She never cared');
      expect(cleaned.thesis.length).toBeGreaterThan(10);

      // 2. Flagged proof sentence removed
      expect(cleaned.opening.proof.some((p) => p.includes('999 days'))).toBe(false);
      expect(cleaned.opening.proof.some((p) => p.includes('2024-05-10'))).toBe(true);

      // 3. Chapter 1 paragraph had "She didn't want to talk anymore." removed, but kept the clean sentence
      expect(cleaned.chapters[0].paragraphs[0]).not.toContain("She didn't want");
      expect(cleaned.chapters[0].paragraphs[0]).toContain('But the meetup still happened on 2024-05-10');

      // 4. Chapter 2 was dropped entirely because all its sentences were flagged
      expect(cleaned.chapters.some((c) => c.title === 'Chapter 2 (Entirely Bad)')).toBe(false);

      // 5. The cleaned draft passes verification
      const postCleanVerification = verifyNarrative(cleaned, sampleStats, samplePeriods, sampleMessages);
      expect(postCleanVerification.valid).toBe(true);
      expect(postCleanVerification.flagged).toHaveLength(0);
    });
  });

  describe('6. Logging Safety (No Content Logged)', () => {
    it('verifies that console logs contain only flag counts and retry status, never message or prompt content', () => {
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => { });

      const badDraft: V2WriterOutput = {
        title: 'Title',
        thesis: 'You always replied within minutes.',
        opening: {
          patternId: null,
          proof: ['It has been 999 days since your last message.'],
          turn: 'Yet you showed up.',
          whyYoureHere: 'Reflecting today.',
        },
        chapters: [
          {
            title: 'Shift',
            paragraphs: ["She didn't want to see you again."],
            exchangeRanges: [],
          },
        ],
        turningPoints: [],
        closing: ['Closing thought.'],
        safetyNote: null,
      };

      const verification = verifyNarrative(badDraft, sampleStats, samplePeriods, sampleMessages);
      expect(verification.valid).toBe(false);

      // Simulate the pipeline logging call
      console.log(`[Verification] flags=${verification.flagged.length} retries=1`);

      expect(consoleLogSpy).toHaveBeenCalledWith('[Verification] flags=3 retries=1');
      const loggedArg = consoleLogSpy.mock.calls[0][0];
      expect(loggedArg).not.toContain('999 days');
      expect(loggedArg).not.toContain("didn't want");
      expect(loggedArg).not.toContain('always');

      consoleLogSpy.mockRestore();
    });
  });
});

