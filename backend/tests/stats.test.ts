import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { computeStats, computeMonthlyStats, calculatePercentile } from '../src/stats.js';
import { parseChat } from '../src/parser.js';
import { Message } from '../src/types.js';

describe('Stats and Monthly Computation', () => {
  it('computes correct share of voice and message counts', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2023-05-01T10:00:00Z'), sender: 'Alice', text: 'Hi' },
      { id: 1, ts: new Date('2023-05-01T10:02:00Z'), sender: 'Bob', text: 'Hello' },
      { id: 2, ts: new Date('2023-05-01T10:05:00Z'), sender: 'Alice', text: 'How are you?' },
    ];

    const stats = computeStats(messages, ['Alice', 'Bob']);
    expect(stats.totalMessages).toBe(3);
    expect(stats.bySender['Alice']).toBe(2);
    expect(stats.bySender['Bob']).toBe(1);
    expect(stats.shareOfVoice['Alice']).toBe(67);
    expect(stats.shareOfVoice['Bob']).toBe(33);
  });

  it('detects conversation initiations with 6+ hours gap and includes event counts in facts', () => {
    const messages: Message[] = [
      // Alice starts first
      { id: 0, ts: new Date('2023-05-01T08:00:00Z'), sender: 'Alice', text: 'Good morning' },
      // Bob replies 5 min later (not an initiation)
      { id: 1, ts: new Date('2023-05-01T08:05:00Z'), sender: 'Bob', text: 'Morning!' },
      // Bob sends another 7 hours later (initiation by Bob!)
      { id: 2, ts: new Date('2023-05-01T15:05:00Z'), sender: 'Bob', text: 'Free for lunch?' },
    ];

    const stats = computeStats(messages, ['Alice', 'Bob']);
    // 2 total initiations: Alice (1), Bob (1)
    expect(stats.initiationPct['Alice']).toBe(50);
    expect(stats.initiationPct['Bob']).toBe(50);

    expect(stats.facts?.initiation.overall['Alice']).toEqual({ pct: 50, events: 1 });
    expect(stats.facts?.initiation.overall['Bob']).toEqual({ pct: 50, events: 1 });
  });

  it('calculates median reply time within 12 hours window (legacy) and detailed replyTime in seconds', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2023-05-01T10:00:00Z'), sender: 'Alice', text: 'Question 1' },
      // Bob replies in 4 minutes (240s)
      { id: 1, ts: new Date('2023-05-01T10:04:00Z'), sender: 'Bob', text: 'Answer 1' },
      // Alice replies in 6 minutes (360s)
      { id: 2, ts: new Date('2023-05-01T10:10:00Z'), sender: 'Alice', text: 'Question 2' },
      // Bob replies in 10 minutes (600s)
      { id: 3, ts: new Date('2023-05-01T10:20:00Z'), sender: 'Bob', text: 'Answer 2' },
    ];

    const stats = computeStats(messages, ['Alice', 'Bob']);
    // Bob deltas: 4 min, 10 min -> median = (4+10)/2 = 7.0
    expect(stats.replyMedianMinutes['Bob']).toBe(7);
    // Alice deltas: 6 min -> median = 6.0
    expect(stats.replyMedianMinutes['Alice']).toBe(6);

    // replyTime in seconds:
    // Bob delays: [240, 600] -> median: 420s, p75: 510s, 0 slowReplies, 0 restarts, 2 turn changes
    expect(stats.replyTime).toBeDefined();
    expect(stats.replyTime!['Bob'].medianSeconds).toBe(420);
    expect(stats.replyTime!['Bob'].p75Seconds).toBe(510);
    expect(stats.replyTime!['Bob'].slowReplies).toBe(0);
    expect(stats.replyTime!['Bob'].restarts).toBe(0);
    expect(stats.replyTime!['Bob'].turnChanges).toBe(2);

    // Alice delays: [360] -> median: 360s, p75: 360s, 0 slowReplies, 0 restarts, 1 turn change
    expect(stats.replyTime!['Alice'].medianSeconds).toBe(360);
    expect(stats.replyTime!['Alice'].p75Seconds).toBe(360);
    expect(stats.replyTime!['Alice'].slowReplies).toBe(0);
    expect(stats.replyTime!['Alice'].restarts).toBe(0);
    expect(stats.replyTime!['Alice'].turnChanges).toBe(1);
  });

  it('separates slowReplies (1-6h) and restarts (6h+) correctly at turn changes', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2023-05-01T08:00:00Z'), sender: 'Aarav', text: 'Good morning' },
      // Meera replies in 30 seconds (normal reply)
      { id: 1, ts: new Date('2023-05-01T08:00:30Z'), sender: 'Meera', text: 'Hey' },
      // Aarav sends another 2 hours later (slow reply, 1-6h)
      { id: 2, ts: new Date('2023-05-01T10:00:30Z'), sender: 'Aarav', text: 'Busy?' },
      // Meera replies 7 hours later (restart, 6h+)
      { id: 3, ts: new Date('2023-05-01T17:00:30Z'), sender: 'Meera', text: 'Sorry was in class' },
      // Aarav replies in 45 seconds (normal reply)
      { id: 4, ts: new Date('2023-05-01T17:01:15Z'), sender: 'Aarav', text: 'No problem' },
    ];

    const stats = computeStats(messages, ['Aarav', 'Meera']);

    // Aarav:
    // Turn 1 at id 2: 2 hours (7200s) -> slow reply (1-6h)
    // Turn 2 at id 4: 45 seconds -> normal reply
    // Delays for Aarav: [45, 7200]. median = (45+7200)/2 = 3623s.
    expect(stats.replyTime!['Aarav'].slowReplies).toBe(1);
    expect(stats.replyTime!['Aarav'].restarts).toBe(0);
    expect(stats.replyTime!['Aarav'].turnChanges).toBe(2);
    expect(stats.replyTime!['Aarav'].medianSeconds).toBe(3623);

    // Meera:
    // Turn 1 at id 1: 30s -> normal reply
    // Turn 2 at id 3: 7h (25200s) -> restart (6h+)
    // Delays for Meera: [30] (restart excluded from normal reply distribution)
    expect(stats.replyTime!['Meera'].slowReplies).toBe(0);
    expect(stats.replyTime!['Meera'].restarts).toBe(1);
    expect(stats.replyTime!['Meera'].turnChanges).toBe(2);
    expect(stats.replyTime!['Meera'].medianSeconds).toBe(30);
  });

  it('detects silences of 21+ days with start, end, days and restartedBy, and sets firsts', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2023-01-01T10:00:00Z'), sender: 'Aarav', text: 'Happy new year' },
      { id: 1, ts: new Date('2023-01-01T10:05:00Z'), sender: 'Meera', text: 'Same to you!' },
      // 30 days of silence: 2023-01-01 to 2023-01-31. Restarted by Aarav.
      { id: 2, ts: new Date('2023-01-31T12:00:00Z'), sender: 'Aarav', text: 'Hey, long time' },
      { id: 3, ts: new Date('2023-01-31T12:10:00Z'), sender: 'Meera', text: 'Yes so busy' },
      // 25 days of silence: 2023-01-31 to 2023-02-25. Restarted by Meera.
      { id: 4, ts: new Date('2023-02-25T14:00:00Z'), sender: 'Meera', text: 'Are you free today?' },
    ];

    const stats = computeStats(messages, ['Aarav', 'Meera']);
    expect(stats.silences).toBeDefined();
    expect(stats.silences!.length).toBe(2);

    expect(stats.silences![0]).toEqual({
      start: '2023-01-01',
      end: '2023-01-31',
      days: 30,
      restartedBy: 'Aarav',
    });

    expect(stats.silences![1]).toEqual({
      start: '2023-01-31',
      end: '2023-02-25',
      days: 25,
      restartedBy: 'Meera',
    });

    expect(stats.longestSilenceDays).toBe(30);

    // First restart after silence by each person
    expect(stats.facts?.firsts).toEqual([
      { type: 'restartAfterSilence', person: 'Aarav', date: '2023-01-31' },
      { type: 'restartAfterSilence', person: 'Meera', date: '2023-02-25' },
    ]);
  });

  it('computes accurate facts object including daysSinceLast, analysedRange, recordDay and lastMessages', () => {
    const messages: Message[] = [
      { id: 10, ts: new Date('2023-06-01T09:00:00Z'), sender: 'Aarav', text: 'First message' },
      { id: 11, ts: new Date('2023-06-01T09:05:00Z'), sender: 'Meera', text: 'Reply' },
      { id: 12, ts: new Date('2023-06-02T10:00:00Z'), sender: 'Aarav', text: 'Day 2 msg 1' },
      { id: 13, ts: new Date('2023-06-02T10:01:00Z'), sender: 'Aarav', text: 'Day 2 msg 2' },
      { id: 14, ts: new Date('2023-06-02T10:02:00Z'), sender: 'Meera', text: 'Day 2 msg 3' },
      { id: 15, ts: new Date('2023-06-10T12:00:00Z'), sender: 'Meera', text: 'Final message' },
    ];

    const fixedToday = '2023-06-20';
    const stats = computeStats(messages, ['Aarav', 'Meera'], fixedToday);

    expect(stats.facts).toBeDefined();
    expect(stats.facts!.today).toBe('2023-06-20');
    expect(stats.facts!.firstMessage).toBe('2023-06-01T09:00:00');
    expect(stats.facts!.lastMessage).toBe('2023-06-10T12:00:00');
    // Difference between 2023-06-10 and 2023-06-20 is 10 days
    expect(stats.facts!.daysSinceLast).toBe(10);
    expect(stats.facts!.analysedRange).toEqual({ start: '2023-06-01', end: '2023-06-10' });
    // Record day is 2023-06-02 with 3 messages
    expect(stats.facts!.recordDay).toEqual({ date: '2023-06-02', count: 3, needsContentCheck: true });
    // Last messages contains all 6 messages
    expect(stats.facts!.lastMessages.length).toBe(6);
    expect(stats.facts!.lastMessages[5]).toEqual({
      id: 15,
      sender: 'Meera',
      text: 'Final message',
      ts: '2023-06-10T12:00:00',
    });
  });

  it('runs against sample_chat_aarav_meera.txt and outputs sensible, non-zero reply-time values', () => {
    const sampleChatPath = path.resolve(process.cwd(), '../sample_chat_aarav_meera.txt');
    const altPath = path.resolve(process.cwd(), 'sample_chat_aarav_meera.txt');
    const filePath = fs.existsSync(sampleChatPath) ? sampleChatPath : altPath;
    const content = fs.readFileSync(filePath, 'utf-8');

    const parseResult = parseChat(content);
    expect(parseResult.messages.length).toBeGreaterThanOrEqual(90);
    expect(parseResult.participants).toContain('Aarav');
    expect(parseResult.participants).toContain('Meera');

    const stats = computeStats(parseResult.messages, parseResult.participants, '2024-12-31');

    // Both Aarav and Meera must have sensible non-zero median reply times in seconds
    expect(stats.replyTime).toBeDefined();
    expect(stats.replyTime!['Aarav'].medianSeconds).toBeGreaterThan(0);
    expect(stats.replyTime!['Meera'].medianSeconds).toBeGreaterThan(0);
    expect(stats.replyTime!['Aarav'].p75Seconds).toBeGreaterThanOrEqual(stats.replyTime!['Aarav'].medianSeconds);
    expect(stats.replyTime!['Meera'].p75Seconds).toBeGreaterThanOrEqual(stats.replyTime!['Meera'].medianSeconds);
    expect(stats.replyTime!['Aarav'].turnChanges).toBeGreaterThan(10);
    expect(stats.replyTime!['Meera'].turnChanges).toBeGreaterThan(10);

    // Check facts
    expect(stats.facts).toBeDefined();
    expect(stats.facts!.analysedRange.start).toBe('2024-07-13');
    expect(stats.facts!.analysedRange.end).toBe('2024-12-25');
    expect(stats.facts!.recordDay.count).toBeGreaterThan(5);
    expect(stats.facts!.recordDay.needsContentCheck).toBe(true);
    expect(stats.facts!.lastMessages.length).toBe(10);
    expect(stats.facts!.initiation.overall['Aarav'].events).toBeGreaterThan(0);
    expect(stats.facts!.initiation.overall['Meera'].events).toBeGreaterThan(0);
  });

  it('filters Hinglish and English stopwords in top words', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2023-05-01T10:00:00Z'), sender: 'natasha', text: 'hai yeh kya baat hui college chalenge' },
      { id: 1, ts: new Date('2023-05-01T10:02:00Z'), sender: 'natasha', text: 'college assignment submission today' },
      { id: 2, ts: new Date('2023-05-01T10:05:00Z'), sender: 'natasha', text: 'college canteen best hai' },
    ];

    const stats = computeStats(messages, ['natasha']);
    expect(stats.topWords['natasha']).toContain('college');
    expect(stats.topWords['natasha']).not.toContain('hai');
    expect(stats.topWords['natasha']).not.toContain('yeh');
  });

  it('extracts top emojis using emoji-regex', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2023-05-01T10:00:00Z'), sender: 'natasha', text: 'so funny 😭 😭 😂' },
      { id: 1, ts: new Date('2023-05-01T10:02:00Z'), sender: 'natasha', text: 'crying 😭' },
    ];

    const stats = computeStats(messages, ['natasha']);
    expect(stats.topEmojis['natasha'][0]).toBe('😭');
    expect(stats.topEmojis['natasha']).toContain('😂');
  });

  it('computes monthly aggregations', () => {
    const messages: Message[] = [
      { id: 0, ts: new Date('2023-05-01T10:00:00Z'), sender: 'Alice', text: 'May msg 1' },
      { id: 1, ts: new Date('2023-05-15T12:00:00Z'), sender: 'Bob', text: 'May msg 2' },
      { id: 2, ts: new Date('2023-06-01T10:00:00Z'), sender: 'Alice', text: 'June msg 1' },
    ];

    const monthly = computeMonthlyStats(messages, ['Alice', 'Bob']);
    expect(monthly.length).toBe(2);
    expect(monthly[0].month).toBe('2023-05');
    expect(monthly[0].messages).toBe(2);
    expect(monthly[1].month).toBe('2023-06');
    expect(monthly[1].messages).toBe(1);
  });
});
