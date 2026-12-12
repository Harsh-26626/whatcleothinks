import { describe, it, expect } from 'vitest';
import { applyIntenseRule, computePeriods, periodsToMonthlyShim } from '../src/periods.js';
import { selectTurningPoints } from '../src/turningPoints.js';
import { computeStats } from '../src/stats.js';
import { computeLexicalSignals, computeFallbackPeriodTone } from '../src/pipeline.js';
import { Period, Message, SilenceGap, FactsObject } from '../src/types.js';

describe('Chunk 6 - Period Summaries (Tone), Intense Rule, and Turning Points', () => {
  function makeDummyPeriod(
    label: string,
    activityPerMonth: number,
    tone: number | null,
    silent = false
  ): Period {
    return {
      start: '2024-01-01',
      end: '2024-01-31',
      label,
      months: 1,
      messages: activityPerMonth,
      activityPerMonth,
      bySender: { Aarav: Math.floor(activityPerMonth / 2), Meera: Math.ceil(activityPerMonth / 2) },
      initiation: { Aarav: { pct: 50, events: 5 }, Meera: { pct: 50, events: 5 } },
      replyMedianSeconds: { Aarav: 60, Meera: 60 },
      avgMessageLength: 25,
      lateNightPct: 15,
      tone,
      toneReason: tone !== null ? 'Sample tone reason' : null,
      mood: tone !== null ? 'Sample mood' : 'Low message volume',
      keyEvents: [],
      intense: false,
      silent,
    };
  }

  it('1. applyIntenseRule marks periods intense when activity is in top third and tone is in bottom third', () => {
    // 6 periods:
    // Activities: 20, 40, 60, 80, 100, 150 -> Top third (top 2): 100, 150 (threshold: 100)
    // Tones:      25, 30, 60, 70, 80,  90  -> Bottom third (bottom 2): 25, 30 (threshold: 30)
    const p1 = makeDummyPeriod('P1 (Low act, low tone)', 20, 25);
    const p2 = makeDummyPeriod('P2 (Low act, high tone)', 40, 80);
    const p3 = makeDummyPeriod('P3 (Mid act, mid tone)', 60, 60);
    const p4 = makeDummyPeriod('P4 (Mid act, high tone)', 80, 90);
    const p5 = makeDummyPeriod('P5 (High act, high tone - warm peak)', 100, 70);
    const p6 = makeDummyPeriod('P6 (High act, low tone - CONFLICT INTENSE)', 150, 30);

    const periods = [p1, p2, p3, p4, p5, p6];
    applyIntenseRule(periods);

    // Only p6 is both in top third activity (150 >= 100) and bottom third tone (30 <= 30)
    expect(p6.intense).toBe(true);

    // High activity with high tone is warm, NOT intense
    expect(p5.intense).toBe(false);

    // Low activity with low tone is quiet, NOT intense
    expect(p1.intense).toBe(false);
    expect(p2.intense).toBe(false);
    expect(p3.intense).toBe(false);
    expect(p4.intense).toBe(false);
  });

  it('2. selectTurningPoints picks 3-5 candidates with exact dates from code', () => {
    const periods: Period[] = [
      {
        ...makeDummyPeriod('Jan 2024', 50, 80),
        start: '2024-01-01',
        end: '2024-01-31',
      },
      {
        ...makeDummyPeriod('Feb 2024', 60, 40), // Tone drop of 40 (80 -> 40)
        start: '2024-02-01',
        end: '2024-02-28',
      },
      {
        ...makeDummyPeriod('Mar 2024', 55, 75), // Tone rise of 35 (40 -> 75)
        start: '2024-03-01',
        end: '2024-03-31',
      },
    ];

    const silences: SilenceGap[] = [
      {
        start: '2024-01-10',
        end: '2024-02-05',
        days: 26,
        restartedBy: 'Meera',
      },
    ];

    const facts: FactsObject = {
      today: '2024-04-01',
      firstMessage: '2024-01-01T10:00:00',
      lastMessage: '2024-03-30T22:00:00',
      daysSinceLast: 2,
      analysedRange: { start: '2024-01-01', end: '2024-03-30' },
      recordDay: { date: '2024-02-14', count: 45, needsContentCheck: true },
      initiation: { overall: { Aarav: { pct: 50, events: 5 }, Meera: { pct: 50, events: 5 } } },
      firsts: [{ type: 'restartAfterSilence', person: 'Meera', date: '2024-02-05' }],
      lastMessages: [],
    };

    const messages: Message[] = [
      { id: 0, ts: new Date('2024-01-01T10:00:00Z'), sender: 'Aarav', text: 'Hello' },
      { id: 1, ts: new Date('2024-02-14T12:00:00Z'), sender: 'Meera', text: 'Valentine' },
      { id: 2, ts: new Date('2024-03-30T22:00:00Z'), sender: 'Aarav', text: 'Good night' },
    ];

    const turningPoints = selectTurningPoints(periods, silences, facts, messages);

    // Must be between 3 and 5 candidates
    expect(turningPoints.length).toBeGreaterThanOrEqual(3);
    expect(turningPoints.length).toBeLessThanOrEqual(5);

    // Dates must come directly from code
    const dates = turningPoints.map((tp) => tp.date);
    expect(dates).toContain('2024-02-01'); // Tone drop
    expect(dates).toContain('2024-03-01'); // Tone rise
    expect(dates).toContain('2024-02-05'); // Silence break
    expect(dates).toContain('2024-02-14'); // Record day
    expect(dates).toContain('2024-03-30'); // Last exchange

    // Must be in chronological order
    for (let i = 1; i < turningPoints.length; i++) {
      expect(new Date(turningPoints[i].date).getTime()).toBeGreaterThanOrEqual(
        new Date(turningPoints[i - 1].date).getTime()
      );
    }
  });

  it('3. Running a synthetic chat whose busiest period is a conflict gives that period a low tone and intense: true', () => {
    // Construct 3 months of synthetic chat:
    // Month 1 (Jan 2024): 30 messages, warm, jokes and laughter
    // Month 2 (Feb 2024): 100 messages (BUSIEST PERIOD), full of arguments, angry words and apologies
    // Month 3 (Mar 2024): 20 messages, slow recovery
    const messages: Message[] = [];
    let id = 0;

    // Month 1: 30 warm messages
    for (let i = 1; i <= 30; i++) {
      messages.push({
        id: id++,
        ts: new Date(`2024-01-${String((i % 25) + 1).padStart(2, '0')}T10:00:00Z`),
        sender: i % 2 === 0 ? 'Aarav' : 'Meera',
        text: i % 3 === 0 ? 'haha that was so funny lol 😂' : `Regular check-in message ${i}`,
      });
    }

    // Month 2: 100 conflict messages (BUSIEST)
    for (let i = 1; i <= 100; i++) {
      let text = `Argument message ${i}`;
      if (i % 4 === 0) text = 'Why are you doing this? You always ignore me and lie';
      else if (i % 4 === 1) text = 'I am really hurt and angry. stop talking to me';
      else if (i % 4 === 2) text = 'Yeh sab galat hai, bahut gussa aa raha hai mujhe';
      else if (i % 4 === 3) text = 'I am sorry, please mujhe maaf kar do';

      messages.push({
        id: id++,
        ts: new Date(`2024-02-${String((i % 28) + 1).padStart(2, '0')}T14:${String(i % 50).padStart(2, '0')}:00Z`),
        sender: i % 2 === 0 ? 'Aarav' : 'Meera',
        text,
      });
    }

    // Month 3: 20 quiet recovery messages
    for (let i = 1; i <= 20; i++) {
      messages.push({
        id: id++,
        ts: new Date(`2024-03-${String((i % 25) + 1).padStart(2, '0')}T12:00:00Z`),
        sender: i % 2 === 0 ? 'Aarav' : 'Meera',
        text: `Quiet check-in ${i}`,
      });
    }

    // Compute periods
    const periods = computePeriods(messages, ['Aarav', 'Meera']);
    expect(periods.length).toBe(3);

    // Period 2 has the highest volume / activity
    expect(periods[1].messages).toBe(100);
    expect(periods[1].activityPerMonth).toBe(100);
    expect(periods[1].activityPerMonth).toBeGreaterThan(periods[0].activityPerMonth);
    expect(periods[1].activityPerMonth).toBeGreaterThan(periods[2].activityPerMonth);

    // Compute tone using lexical signals for each period
    for (const p of periods) {
      const startMs = new Date(p.start + 'T00:00:00Z').getTime();
      const endMs = new Date(p.end + 'T23:59:59.999Z').getTime();
      const pMsgs = messages.filter((m) => m.ts.getTime() >= startMs && m.ts.getTime() <= endMs);
      const signals = computeLexicalSignals(pMsgs);
      const toneResult = computeFallbackPeriodTone(p, pMsgs, signals);
      p.tone = toneResult.tone;
      p.toneReason = toneResult.toneReason;
      p.mood = toneResult.mood;
      p.keyEvents = toneResult.keyEvents;
    }

    // Month 2 is full of conflict, so its tone must be LOW despite being the busiest period!
    expect(periods[1].tone).not.toBeNull();
    expect(periods[1].tone!).toBeLessThanOrEqual(35);
    expect(periods[0].tone!).toBeGreaterThan(periods[1].tone!); // Month 1 was warmer

    // Apply the intense rule
    applyIntenseRule(periods);

    // Crucial check: Month 2 has top-third activity and bottom-third tone -> intense: true!
    expect(periods[1].intense).toBe(true);

    // Month 1 and Month 3 are not intense
    expect(periods[0].intense).toBe(false);
    expect(periods[2].intense).toBe(false);

    // Compatibility shim check: monthly.closeness maps directly from period.tone
    const monthlyShim = periodsToMonthlyShim(periods);
    expect(monthlyShim[1].closeness).toBe(periods[1].tone);
    expect(monthlyShim[1].mood).toBe(periods[1].mood);
  });
});

