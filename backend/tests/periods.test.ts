import { describe, it, expect } from 'vitest';
import {
  choosePeriodSize,
  formatPeriodLabel,
  computePeriods,
  periodsToMonthlyShim,
  Period,
} from '../src/periods.js';
import { Message } from '../src/types.js';

describe('Chunk 2 — Adaptive Periods and Long Chats', () => {
  describe('choosePeriodSize', () => {
    it('chooses size 1 for 6 months (yields 6 periods)', () => {
      expect(choosePeriodSize(6)).toBe(1);
    });

    it('chooses size 1 for 15 months (yields 15 periods)', () => {
      expect(choosePeriodSize(15)).toBe(1);
    });

    it('chooses size 2 for 24 months / 2 years (yields 12 periods)', () => {
      expect(choosePeriodSize(24)).toBe(2);
    });

    it('chooses size 3 for 36 months / 3 years (yields 12 periods)', () => {
      expect(choosePeriodSize(36)).toBe(3);
    });

    it('chooses size 4 for 60 months / 5 years (yields 15 periods)', () => {
      expect(choosePeriodSize(60)).toBe(4);
    });

    it('chooses size 12 for 120 months / 10 years (yields 10 periods)', () => {
      expect(choosePeriodSize(120)).toBe(12);
    });
  });

  describe('formatPeriodLabel', () => {
    it('formats single month correctly', () => {
      expect(formatPeriodLabel('2023-07', '2023-07')).toBe('Jul 2023');
    });

    it('formats multi-month in same year correctly', () => {
      expect(formatPeriodLabel('2023-07', '2023-08')).toBe('Jul-Aug 2023');
      expect(formatPeriodLabel('2023-01', '2023-04')).toBe('Jan-Apr 2023');
    });

    it('formats multi-month across year boundary correctly', () => {
      expect(formatPeriodLabel('2023-11', '2024-02')).toBe('Nov 2023-Feb 2024');
    });
  });

  describe('computePeriods', () => {
    it('yields exactly 12 two-month periods for a 2-year chat', () => {
      // 24 months from 2022-01-10 to 2023-12-20
      const messages: Message[] = [];
      let id = 1;
      for (let year = 2022; year <= 2023; year++) {
        for (let month = 1; month <= 12; month++) {
          const monthStr = String(month).padStart(2, '0');
          for (let k = 0; k < 25; k++) {
            messages.push({
              id: id++,
              sender: k % 2 === 0 ? 'Aarav' : 'Meera',
              text: `Message ${id} in ${year}-${monthStr}`,
              ts: new Date(`${year}-${monthStr}-15T12:00:00Z`),
            });
          }
        }
      }

      const periods = computePeriods(messages, ['Aarav', 'Meera']);
      expect(periods.length).toBe(12);

      for (const p of periods) {
        expect(p.months).toBe(2);
        expect(p.silent).toBe(false);
        expect(p.messages).toBe(50);
        expect(p.activityPerMonth).toBe(25);
        expect(p.tone).not.toBeNull();
      }

      expect(periods[0].label).toBe('Jan-Feb 2022');
      expect(periods[11].label).toBe('Nov-Dec 2023');
    });

    it('merges last period into previous when shorter than half the period size', () => {
      // 49 months: choosePeriodSize(49) chooses 4 (49/4 = 12.25 -> 13 buckets <= 15).
      // 49 months / size 4 -> 12 buckets of 4, and 1 bucket of 1 month.
      // Last bucket has 1 month < 4 / 2 (2). It must merge into previous period -> 12 periods, last has 5 months.
      const messages: Message[] = [];
      let id = 1;
      // 49 months: from Jan 2020 to Jan 2024
      for (let m = 0; m < 49; m++) {
        const year = 2020 + Math.floor(m / 12);
        const month = (m % 12) + 1;
        const monthStr = String(month).padStart(2, '0');
        messages.push({
          id: id++,
          sender: 'Aarav',
          text: `Message in ${year}-${monthStr}`,
          ts: new Date(`${year}-${monthStr}-10T12:00:00Z`),
        });
      }

      const periods = computePeriods(messages, ['Aarav']);
      expect(periods.length).toBe(12);
      expect(periods[0].months).toBe(4);
      expect(periods[10].months).toBe(4);
      expect(periods[11].months).toBe(5); // 4 + 1 merged
    });

    it('keeps last period when it is at least half the period size', () => {
      // 50 months: choosePeriodSize(50) chooses 4 (50/4 = 12.5 -> 13 buckets <= 15).
      // 50 months / size 4 -> 12 buckets of 4, and 1 bucket of 2 months.
      // 2 is not < 4/2 (2). Kept as separate 13th period!
      const messages: Message[] = [];
      let id = 1;
      for (let m = 0; m < 50; m++) {
        const year = 2020 + Math.floor(m / 12);
        const month = (m % 12) + 1;
        const monthStr = String(month).padStart(2, '0');
        messages.push({
          id: id++,
          sender: 'Aarav',
          text: `Message in ${year}-${monthStr}`,
          ts: new Date(`${year}-${monthStr}-10T12:00:00Z`),
        });
      }

      const periods = computePeriods(messages, ['Aarav']);
      expect(periods.length).toBe(13);
      expect(periods[0].months).toBe(4);
      expect(periods[11].months).toBe(4);
      expect(periods[12].months).toBe(2);
    });

    it('correctly marks empty periods as silent with tone: null', () => {
      // Messages in Jan 2024 and Apr 2024 (4 months span: Jan, Feb, Mar, Apr). Size 1.
      const messages: Message[] = [
        {
          id: 1,
          sender: 'Aarav',
          text: 'Hello in January',
          ts: new Date('2024-01-10T10:00:00Z'),
        },
        {
          id: 2,
          sender: 'Meera',
          text: 'Hello back in April',
          ts: new Date('2024-04-10T10:00:00Z'),
        },
      ];

      const periods = computePeriods(messages, ['Aarav', 'Meera']);
      expect(periods.length).toBe(4);

      // Month 0: Jan 2024
      expect(periods[0].label).toBe('Jan 2024');
      expect(periods[0].silent).toBe(false);
      expect(periods[0].messages).toBe(1);
      // Volume < 10: tone is null
      expect(periods[0].tone).toBeNull();

      // Month 1: Feb 2024
      expect(periods[1].label).toBe('Feb 2024');
      expect(periods[1].silent).toBe(true);
      expect(periods[1].messages).toBe(0);
      expect(periods[1].tone).toBeNull();
      expect(periods[1].mood).toBe('No messages');

      // Month 2: Mar 2024
      expect(periods[2].label).toBe('Mar 2024');
      expect(periods[2].silent).toBe(true);
      expect(periods[2].messages).toBe(0);
      expect(periods[2].tone).toBeNull();

      // Month 3: Apr 2024
      expect(periods[3].label).toBe('Apr 2024');
      expect(periods[3].silent).toBe(false);
      expect(periods[3].messages).toBe(1);
    });

    it('calculates initiation and replyMedianSeconds accurately', () => {
      const messages: Message[] = [
        {
          id: 1,
          sender: 'Aarav',
          text: 'Hi Meera',
          ts: new Date('2024-01-01T10:00:00Z'),
        },
        {
          id: 2,
          sender: 'Meera',
          text: 'Hey Aarav',
          ts: new Date('2024-01-01T10:01:00Z'), // 60s reply
        },
        {
          id: 3,
          sender: 'Aarav',
          text: 'How are you?',
          ts: new Date('2024-01-01T10:02:00Z'), // 60s reply
        },
        // 7 hours later -> new initiation by Meera
        {
          id: 4,
          sender: 'Meera',
          text: 'Are you free?',
          ts: new Date('2024-01-01T17:02:00Z'),
        },
        {
          id: 5,
          sender: 'Aarav',
          text: 'Yes',
          ts: new Date('2024-01-01T17:03:00Z'), // 60s reply
        },
      ];

      const periods = computePeriods(messages, ['Aarav', 'Meera']);
      expect(periods.length).toBe(1);
      const p = periods[0];

      // Aarav initiated at 10:00, Meera initiated at 17:02 (7 hours later)
      expect(p.initiation['Aarav'].events).toBe(1);
      expect(p.initiation['Meera'].events).toBe(1);
      expect(p.initiation['Aarav'].pct).toBe(50);
      expect(p.initiation['Meera'].pct).toBe(50);

      // Reply times
      expect(p.replyMedianSeconds['Meera']).toBe(60);
      expect(p.replyMedianSeconds['Aarav']).toBe(60);
    });
  });

  describe('periodsToMonthlyShim', () => {
    it('bridges Period[] into legacy MonthlyStats[] cleanly', () => {
      const periods: Period[] = [
        {
          start: '2023-07-01',
          end: '2023-08-31',
          label: 'Jul-Aug 2023',
          months: 2,
          messages: 200,
          activityPerMonth: 100,
          bySender: { Aarav: 110, Meera: 90 },
          initiation: {
            Aarav: { pct: 55, events: 11 },
            Meera: { pct: 45, events: 9 },
          },
          replyMedianSeconds: { Aarav: 45, Meera: 65 },
          avgMessageLength: 28.4,
          lateNightPct: 35,
          tone: 78,
          toneReason: 'Active steady chats',
          mood: 'Steady conversation',
          keyEvents: ['Met for dinner'],
          intense: false,
          silent: false,
        },
      ];

      const monthly = periodsToMonthlyShim(periods);
      expect(monthly.length).toBe(1);
      const m = monthly[0];
      expect(m.month).toBe('2023-07');
      expect(m.messages).toBe(200);
      expect(m.bySender).toEqual({ Aarav: 110, Meera: 90 });
      expect(m.initiationPct).toEqual({ Aarav: 55, Meera: 45 });
      expect(m.replyMedianMinutes).toEqual({ Aarav: 0.8, Meera: 1.1 });
      expect(m.avgMessageLength).toBe(28.4);
      expect(m.lateNightPct).toBe(35);
      expect(m.closeness).toBe(78);
      expect(m.mood).toBe('Steady conversation');
    });
  });
});
