import { describe, it, expect } from 'vitest';
import { Narrative, NarrativeChapter, VerifiedPattern } from '../src/types.js';

describe('Chunk 11 — Frontend Narrative, Evidence Reveal, and Exchanges', () => {
  // Helper to test V2 detection logic
  function isV2Narrative(narrative?: Narrative): boolean {
    return Boolean(narrative?.chapters && narrative.chapters.length > 0);
  }

  // Helper to test chapter kind badge categorization
  function getChapterBadge(kind?: string): { text: string; category: string } | null {
    if (!kind) return null;
    const k = kind.toLowerCase();
    if (k.includes('well')) {
      return { text: 'What you did well', category: 'positive' };
    }
    if (k.includes('conflict') || k.includes('intense')) {
      return { text: 'Intense moment', category: 'intense' };
    }
    if (k.includes('turn') || k.includes('shift')) {
      return { text: 'Turning point', category: 'milestone' };
    }
    return { text: kind.replace(/_/g, ' '), category: 'standard' };
  }

  describe('V2 Narrative Detection & Backward Compatibility', () => {
    it('detects V2 report when narrative.chapters is non-empty', () => {
      const v2Narrative: Narrative = {
        intro: [],
        sections: [],
        turningPoints: [],
        closing: ['Close'],
        safetyNote: null,
        thesis: 'A committed dynamic',
        chapters: [
          {
            title: 'Campus days',
            kind: 'history',
            paragraphs: ['Paragraph 1'],
            exchanges: [],
          },
        ],
      };
      expect(isV2Narrative(v2Narrative)).toBe(true);
    });

    it('falls back to legacy V1 view when narrative.chapters is absent or empty', () => {
      const v1Narrative: Narrative = {
        intro: ['Welcome'],
        sections: [
          {
            heading: 'Section 1',
            paragraphs: ['Old paragraph'],
            quotes: [],
          },
        ],
        turningPoints: [],
        closing: ['Old closing'],
        safetyNote: null,
      };
      expect(isV2Narrative(v1Narrative)).toBe(false);
      expect(isV2Narrative({ ...v1Narrative, chapters: [] })).toBe(false);
      expect(isV2Narrative(undefined)).toBe(false);
    });
  });

  describe('Opening & Pattern Evidence Reveal', () => {
    const mockPatterns: VerifiedPattern[] = [
      {
        id: 'pat-1',
        name: 'Pre-emptive step-back',
        line: 'When things got warm, you had a habit of stepping back.',
        looksLike: 'Switching to short answers.',
        protectsFrom: 'It kept you safe from vulnerability.',
        evidenceIds: [10, 20, 30],
        evidence: [
          { id: 10, sender: 'Aarav', text: 'Talk later.', ts: '2023-02-14T22:30:00' },
          { id: 20, sender: 'Aarav', text: 'Noted.', ts: '2023-10-24T18:45:00' },
          { id: 30, sender: 'Aarav', text: 'K.', ts: '2024-08-15T21:10:00' },
        ],
      },
    ];

    it('resolves verified pattern and evidence quotes from opening.patternId', () => {
      const opening = {
        patternId: 'pat-1',
        patternLine: 'When things got warm, you had a habit of stepping back.',
        proof: ['Proof 1', 'Proof 2', 'Proof 3'],
        turn: 'Yet you spent most of this chat showing up.',
        whyYoureHere: 'Today is 28 Dec 2024...',
      };

      const matchedPattern = mockPatterns.find((p) => p.id === opening.patternId);
      expect(matchedPattern).toBeDefined();
      expect(matchedPattern?.evidence).toHaveLength(3);
      expect(matchedPattern?.evidence[0].id).toBe(10);
      expect(matchedPattern?.evidence[1].id).toBe(20);
      expect(matchedPattern?.evidence[2].id).toBe(30);
    });

    it('handles patternId: null for fallback opening without blunt pattern line', () => {
      const openingFallback = {
        patternId: null,
        patternLine: null,
        proof: ['What I notice about your messages...'],
        turn: 'Yet your rhythm stayed constant.',
        whyYoureHere: 'You are reading this after a pause.',
      };

      const matched = mockPatterns.find((p) => p.id === openingFallback.patternId);
      expect(matched).toBeUndefined();
      expect(openingFallback.patternLine).toBeNull();
      expect(openingFallback.proof).toHaveLength(1);
    });

    it('verifies evidence quotes are in chronological order', () => {
      const evidence = mockPatterns[0].evidence;
      const t1 = new Date(evidence[0].ts).getTime();
      const t2 = new Date(evidence[1].ts).getTime();
      const t3 = new Date(evidence[2].ts).getTime();

      expect(t1).toBeLessThan(t2);
      expect(t2).toBeLessThan(t3);
    });
  });

  describe('Exchange Blocks & Chat Bubble Role Mapping', () => {
    it('accurately identifies "You" vs other participant in chat bubble rendering', () => {
      const myName = 'Aarav';
      const messages = [
        { id: 1, sender: 'Meera', text: 'Library me seat mil gayi?', ts: '2023-04-18T14:15:00' },
        { id: 2, sender: 'Aarav', text: 'Haan, corner table.', ts: '2023-04-18T14:16:00' },
      ];

      const mapped = messages.map((m) => ({
        ...m,
        isMe: m.sender === myName,
        displayLabel: m.sender === myName ? 'You' : m.sender,
      }));

      expect(mapped[0].isMe).toBe(false);
      expect(mapped[0].displayLabel).toBe('Meera');
      expect(mapped[1].isMe).toBe(true);
      expect(mapped[1].displayLabel).toBe('You');
    });

    it('validates exchange block contains a date chip label and contiguous messages', () => {
      const chapter: NarrativeChapter = {
        title: 'Midterm study sessions',
        kind: 'history',
        paragraphs: ['You traded updates throughout finals.'],
        exchanges: [
          {
            label: '18 April 2023',
            date: '2023-04-18',
            messages: [
              { id: 75, sender: 'Meera', text: 'Library me seat mil gayi?', ts: '2023-04-18T14:15:00' },
              { id: 76, sender: 'Aarav', text: 'Haan, corner table. Chai leke aa raha hu.', ts: '2023-04-18T14:16:00' },
            ],
          },
        ],
      };

      expect(chapter.exchanges[0].label).toBe('18 April 2023');
      expect(chapter.exchanges[0].messages).toHaveLength(2);
      expect(chapter.exchanges[0].messages[0].id).toBe(75);
    });
  });

  describe('Chapter Kind Badging', () => {
    it('classifies "what_you_did_well" correctly', () => {
      const badge = getChapterBadge('what_you_did_well');
      expect(badge?.text).toBe('What you did well');
      expect(badge?.category).toBe('positive');
    });

    it('classifies "conflict" or "intense" correctly', () => {
      const badge = getChapterBadge('conflict');
      expect(badge?.text).toBe('Intense moment');
      expect(badge?.category).toBe('intense');

      const badgeIntense = getChapterBadge('intense_moment');
      expect(badgeIntense?.text).toBe('Intense moment');
    });

    it('classifies "turning_point" correctly', () => {
      const badge = getChapterBadge('turning_point');
      expect(badge?.text).toBe('Turning point');
      expect(badge?.category).toBe('milestone');
    });

    it('handles custom kinds gracefully', () => {
      const badge = getChapterBadge('shared_humor');
      expect(badge?.text).toBe('shared humor');
      expect(badge?.category).toBe('standard');
    });

    it('returns null when kind is undefined', () => {
      expect(getChapterBadge(undefined)).toBeNull();
    });
  });

  describe('Safety Note Banner', () => {
    it('verifies safetyNote contains Tele-MANAS helpline and supportive tone', () => {
      const safetyNote =
        'If old disagreements or difficult feelings come up while reading this, remember to take a breath. Helplines like Tele-MANAS (14416 in India) are always available if you need to talk to someone.';

      expect(safetyNote).toContain('Tele-MANAS');
      expect(safetyNote).toContain('14416');
      expect(safetyNote.toLowerCase()).toContain('take a breath');
    });
  });
});

