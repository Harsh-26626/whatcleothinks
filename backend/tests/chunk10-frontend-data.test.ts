import { describe, it, expect } from 'vitest';
import {
  formatReplyTimeInWords,
  formatReplyTail,
  getStepSubtitle,
  hasEnoughInitiationEvents,
  normalizePeriods,
} from '../src/formatters.js';
import { Period, MonthlyItem } from '../src/types.js';

describe('Chunk 10 - Frontend Data Normalization, Reply Time, and Periods Chart', () => {
  describe('Reply Time Formatting (Words + Tail, Never "0m")', () => {
    it('formats medianSeconds under 60 as "under a minute" and never "0m"', () => {
      expect(formatReplyTimeInWords(0)).toBe('under a minute');
      expect(formatReplyTimeInWords(15)).toBe('under a minute');
      expect(formatReplyTimeInWords(59)).toBe('under a minute');
    });

    it('formats minutes under 60 in natural words', () => {
      expect(formatReplyTimeInWords(60)).toBe('about 1 min');
      expect(formatReplyTimeInWords(240)).toBe('about 4 mins');
      expect(formatReplyTimeInWords(600)).toBe('about 10 mins');
    });

    it('formats hours in natural words', () => {
      expect(formatReplyTimeInWords(3600)).toBe('about 1 hr');
      expect(formatReplyTimeInWords(7200)).toBe('about 2 hrs');
      expect(formatReplyTimeInWords(18000)).toBe('about 5 hrs');
    });

    it('handles legacy fallbackMinutes without displaying "0m"', () => {
      expect(formatReplyTimeInWords(undefined, 0)).toBe('under a minute');
      expect(formatReplyTimeInWords(undefined, 0.4)).toBe('under a minute');
      expect(formatReplyTimeInWords(undefined, 4.2)).toBe('about 4 min');
      expect(formatReplyTimeInWords(undefined, 120)).toBe('about 2 hrs');
      expect(formatReplyTimeInWords()).toBe('under a minute');
    });

    it('computes reply tail separating >1h slow replies and 6h+ restarts', () => {
      const tail = formatReplyTail({
        medianSeconds: 45,
        p75Seconds: 180,
        slowReplies: 14,
        restarts: 5,
        turnChanges: 140,
      });

      expect(tail).not.toBeNull();
      expect(tail?.slowPct).toBe(10); // 14 / 140 = 10%
      expect(tail?.restarts).toBe(5);
    });

    it('returns null tail if turnChanges is 0', () => {
      expect(formatReplyTail(undefined)).toBeNull();
      expect(
        formatReplyTail({
          medianSeconds: 0,
          p75Seconds: 0,
          slowReplies: 0,
          restarts: 0,
          turnChanges: 0,
        })
      ).toBeNull();
    });
  });

  describe('Initiation Sufficiency (<10 events rule)', () => {
    it('flags under 10 events as insufficient ("too few to compare")', () => {
      expect(hasEnoughInitiationEvents(0)).toBe(false);
      expect(hasEnoughInitiationEvents(1)).toBe(false);
      expect(hasEnoughInitiationEvents(5)).toBe(false);
      expect(hasEnoughInitiationEvents(9)).toBe(false);
    });

    it('permits comparison when initiation events >= 10', () => {
      expect(hasEnoughInitiationEvents(10)).toBe(true);
      expect(hasEnoughInitiationEvents(24)).toBe(true);
      expect(hasEnoughInitiationEvents(100)).toBe(true);
    });
  });

  describe('Step Subtitle Calculation', () => {
    it('returns exact step descriptions', () => {
      expect(getStepSubtitle(1)).toBe('Monthly');
      expect(getStepSubtitle(2)).toBe('Every 2 months');
      expect(getStepSubtitle(3)).toBe('Every 3 months');
      expect(getStepSubtitle(4)).toBe('Every 4 months');
      expect(getStepSubtitle(6)).toBe('Every 6 months');
      expect(getStepSubtitle(12)).toBe('Every year');
    });
  });

  describe('Periods Normalization and Tone Gaps', () => {
    it('preserves tone gaps (null) and does not coerce to zero', () => {
      const periods: Period[] = [
        {
          start: '2024-01-01',
          end: '2024-02-28',
          label: 'Jan–Feb 2024',
          months: 2,
          messages: 400,
          activityPerMonth: 200,
          bySender: { UserA: 200, UserB: 200 },
          initiation: { UserA: { pct: 50, events: 5 }, UserB: { pct: 50, events: 5 } },
          replyMedianSeconds: { UserA: 60, UserB: 60 },
          avgMessageLength: 25,
          lateNightPct: 15,
          tone: 75,
          toneReason: 'Warm',
          mood: 'Friendly',
          keyEvents: [],
          intense: false,
          silent: false,
        },
        {
          start: '2024-03-01',
          end: '2024-04-30',
          label: 'Mar–Apr 2024',
          months: 2,
          messages: 10,
          activityPerMonth: 5,
          bySender: { UserA: 6, UserB: 4 },
          initiation: { UserA: { pct: 50, events: 1 }, UserB: { pct: 50, events: 1 } },
          replyMedianSeconds: { UserA: 3600, UserB: 3600 },
          avgMessageLength: 10,
          lateNightPct: 0,
          tone: null, // TONE GAP!
          toneReason: 'Low volume',
          mood: 'Silent',
          keyEvents: [],
          intense: false,
          silent: true,
        },
        {
          start: '2024-05-01',
          end: '2024-06-30',
          label: 'May–Jun 2024',
          months: 2,
          messages: 800,
          activityPerMonth: 400,
          bySender: { UserA: 400, UserB: 400 },
          initiation: { UserA: { pct: 50, events: 8 }, UserB: { pct: 50, events: 8 } },
          replyMedianSeconds: { UserA: 40, UserB: 40 },
          avgMessageLength: 30,
          lateNightPct: 20,
          tone: 42,
          toneReason: 'Conflict',
          mood: 'Tense',
          keyEvents: ['Dispute'],
          intense: true, // INTENSE BAND!
          silent: false,
        },
      ];

      const normalized = normalizePeriods(periods);
      expect(normalized).toHaveLength(3);

      // Period 1: Normal
      expect(normalized[0].tone).toBe(75);
      expect(normalized[0].activityPerMonth).toBe(200);
      expect(normalized[0].intense).toBe(false);

      // Period 2: Tone gap preserved as null
      expect(normalized[1].tone).toBeNull();
      expect(normalized[1].tone).not.toBe(0);
      expect(normalized[1].silent).toBe(true);

      // Period 3: Intense period
      expect(normalized[2].tone).toBe(42);
      expect(normalized[2].intense).toBe(true);
      expect(normalized[2].activityPerMonth).toBe(400);
    });

    it('supports backward compatibility fallback for old reports (monthly with closeness)', () => {
      const monthly: MonthlyItem[] = [
        {
          month: '2024-07',
          messages: 340,
          bySender: { Meera: 185, Aarav: 155 },
          initiationPct: { Meera: 50, Aarav: 50 },
          replyMedianMinutes: { Meera: 4.8, Aarav: 5.2 },
          avgMessageLength: 30.1,
          lateNightPct: 22,
          closeness: 72,
          mood: 'Quick updates',
        },
        {
          month: '2024-08',
          messages: 0,
          bySender: {},
          initiationPct: {},
          replyMedianMinutes: {},
          avgMessageLength: 0,
          lateNightPct: 0,
          closeness: null,
          mood: 'Low volume',
        },
      ];

      const normalized = normalizePeriods(undefined, monthly);
      expect(normalized).toHaveLength(2);

      expect(normalized[0].tone).toBe(72);
      expect(normalized[0].activityPerMonth).toBe(340);
      expect(normalized[0].months).toBe(1);
      expect(normalized[0].intense).toBe(false);

      expect(normalized[1].tone).toBeNull();
      expect(normalized[1].silent).toBe(true);
    });
  });
});

