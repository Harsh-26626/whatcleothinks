import { describe, it, expect } from 'vitest';
import { verifyPatterns } from '../src/patterns.js';
import { Message, RawPattern } from '../src/types.js';

describe('Chunk 7 — Pattern Verification Rules', () => {
  const sampleMessages: Message[] = [
    {
      id: 1,
      sender: 'Aarav',
      text: 'First message on Jan 10',
      ts: new Date('2024-01-10T10:00:00Z'),
    },
    {
      id: 2,
      sender: 'Aarav',
      text: 'Second message on Jan 10 (same day)',
      ts: new Date('2024-01-10T14:30:00Z'),
    },
    {
      id: 3,
      sender: 'Aarav',
      text: 'Message on Jan 15',
      ts: new Date('2024-01-15T11:00:00Z'),
    },
    {
      id: 4,
      sender: 'Aarav',
      text: 'Message on Jan 20',
      ts: new Date('2024-01-20T16:00:00Z'),
    },
    {
      id: 5,
      sender: 'Meera',
      text: 'Reply from Meera on Jan 20',
      ts: new Date('2024-01-20T16:05:00Z'),
    },
    {
      id: 6,
      sender: 'Aarav',
      text: 'Another message on Jan 25',
      ts: new Date('2024-01-25T18:00:00Z'),
    },
  ];

  it('1. Valid pattern: >= 3 valid IDs, right sender, >= 3 distinct days is preserved and resolved', () => {
    const rawPatterns: RawPattern[] = [
      {
        name: 'Checking in after quiet spells',
        line: 'When things between you and Meera went quiet, you reached out first with a low-stakes check-in.',
        looksLike: 'You sent gentle open-ended questions after multi-day pauses in conversation.',
        protectsFrom: 'It reads like it kept you safe from feeling like the connection had slipped away entirely.',
        evidenceIds: [1, 3, 4], // Jan 10, Jan 15, Jan 20 -> 3 distinct days, all Aarav
      },
    ];

    const verified = verifyPatterns(rawPatterns, sampleMessages, 'Aarav', 'romance');

    expect(verified.length).toBe(1);
    expect(verified[0].id).toBe('pattern-1');
    expect(verified[0].name).toBe('Checking in after quiet spells');
    expect(verified[0].line).toContain('When things between you and Meera went quiet');
    expect(verified[0].looksLike).toBe('You sent gentle open-ended questions after multi-day pauses in conversation.');
    expect(verified[0].protectsFrom).toContain('It reads like it kept you safe');
    expect(verified[0].evidenceIds).toEqual([1, 3, 4]);

    // Verifies evidence quotes resolved accurately from chat messages
    expect(verified[0].evidence.length).toBe(3);
    expect(verified[0].evidence[0]).toEqual({
      id: 1,
      sender: 'Aarav',
      text: 'First message on Jan 10',
      ts: '2024-01-10T10:00:00.000Z',
    });
    expect(verified[0].evidence[1]).toEqual({
      id: 3,
      sender: 'Aarav',
      text: 'Message on Jan 15',
      ts: '2024-01-15T11:00:00.000Z',
    });
    expect(verified[0].evidence[2]).toEqual({
      id: 4,
      sender: 'Aarav',
      text: 'Message on Jan 20',
      ts: '2024-01-20T16:00:00.000Z',
    });
  });

  it('2. Too few IDs: drops pattern if evidenceIds has fewer than 3 IDs', () => {
    const rawPatterns: RawPattern[] = [
      {
        name: 'Quick replies',
        line: 'When you received a text, you replied immediately.',
        looksLike: 'Short rapid replies within a minute.',
        protectsFrom: 'It reads like it kept you safe from losing their attention.',
        evidenceIds: [1, 3], // Only 2 IDs
      },
    ];

    const verified = verifyPatterns(rawPatterns, sampleMessages, 'Aarav', 'romance');
    expect(verified).toEqual([]);
  });

  it('3. Same-day IDs: drops pattern if evidence spans fewer than 3 distinct days', () => {
    const rawPatterns: RawPattern[] = [
      {
        name: 'Clustered sending',
        line: 'When you had a thought, you sent multiple messages in quick succession.',
        looksLike: 'Multiple messages sent within hours of each other.',
        protectsFrom: 'It reads like it helped you make sure you were heard.',
        evidenceIds: [1, 2, 3], // Msg 1 & 2 are both on 2024-01-10, Msg 3 on 2024-01-15 -> only 2 distinct days!
      },
    ];

    const verified = verifyPatterns(rawPatterns, sampleMessages, 'Aarav', 'romance');
    expect(verified).toEqual([]);
  });

  it('4. Wrong sender: drops pattern if evidence includes a message not sent by the user', () => {
    const rawPatterns: RawPattern[] = [
      {
        name: 'Mutual exchange assumption',
        line: 'When a topic came up, you kept probing.',
        looksLike: 'Asking follow-up questions.',
        protectsFrom: 'It reads like it kept the conversation moving.',
        evidenceIds: [1, 3, 5], // Msg 5 is sent by Meera, not Aarav!
      },
    ];

    const verified = verifyPatterns(rawPatterns, sampleMessages, 'Aarav', 'romance');
    expect(verified).toEqual([]);
  });

  it('5. Unknown ID: drops pattern if any evidence ID does not exist in the chat', () => {
    const rawPatterns: RawPattern[] = [
      {
        name: 'Late night responses',
        line: 'When midnight came, you checked in.',
        looksLike: 'Sending late night notes.',
        protectsFrom: 'It reads like it kept you connected before bed.',
        evidenceIds: [1, 3, 9999], // ID 9999 does not exist
      },
    ];

    const verified = verifyPatterns(rawPatterns, sampleMessages, 'Aarav', 'romance');
    expect(verified).toEqual([]);
  });

  it('6. Mixed batch: preserves valid patterns and filters out failing ones', () => {
    const rawPatterns: RawPattern[] = [
      // Failing: too few IDs
      {
        name: 'Pattern A (too few)',
        line: 'When quiet, you left.',
        looksLike: 'Silence.',
        protectsFrom: 'Safety.',
        evidenceIds: [1, 4],
      },
      // Valid: 3 distinct days, right sender, all exist
      {
        name: 'Pattern B (valid)',
        line: 'When things felt steady, you shared small life updates.',
        looksLike: 'Photos and short anecdotes.',
        protectsFrom: 'It reads like it kept warmth alive without demanding answers.',
        evidenceIds: [1, 3, 6], // Jan 10, Jan 15, Jan 25
      },
      // Failing: wrong sender
      {
        name: 'Pattern C (wrong sender)',
        line: 'When Meera called, you answered.',
        looksLike: 'Quick answers.',
        protectsFrom: 'Safety.',
        evidenceIds: [1, 3, 5],
      },
    ];

    const verified = verifyPatterns(rawPatterns, sampleMessages, 'Aarav', 'romance');
    expect(verified.length).toBe(1);
    expect(verified[0].name).toBe('Pattern B (valid)');
    expect(verified[0].id).toBe('pattern-1');
    expect(verified[0].evidence.length).toBe(3);
  });

  it('7. Handles empty array or invalid pattern inputs gracefully', () => {
    expect(verifyPatterns([], sampleMessages, 'Aarav')).toEqual([]);
    expect(verifyPatterns([null as any, {} as any], sampleMessages, 'Aarav')).toEqual([]);
  });

  it('8. Group chat support: allows group-level patterns with participant evidence across 3 days', () => {
    const groupMessages: Message[] = [
      { id: 101, sender: 'Aarav', text: 'Plan for Sunday?', ts: new Date('2024-02-01T10:00:00Z') },
      { id: 102, sender: 'Meera', text: 'Count me in', ts: new Date('2024-02-05T11:00:00Z') },
      { id: 103, sender: 'Rohan', text: 'Same here', ts: new Date('2024-02-10T12:00:00Z') },
    ];

    const groupPattern: RawPattern = {
      name: 'Group planning momentum',
      line: 'When group meetups were proposed, members quickly chimed in with confirmations.',
      looksLike: 'Rapid confirmation bursts for group hangouts.',
      protectsFrom: 'It reads like it kept the group from losing momentum.',
      evidenceIds: [101, 102, 103],
    };

    const verified = verifyPatterns([groupPattern], groupMessages, 'Aarav', 'group');
    expect(verified.length).toBe(1);
    expect(verified[0].name).toBe('Group planning momentum');
    expect(verified[0].evidence.length).toBe(3);
  });
});

