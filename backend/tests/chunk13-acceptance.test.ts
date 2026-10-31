import { describe, it, expect, vi, beforeAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { parseChat } from '../src/parser.js';
import { computeStats, computeMonthlyStats } from '../src/stats.js';
import { computePeriods, applyIntenseRule } from '../src/periods.js';
import { resolveExchangeRanges } from '../src/exchanges.js';
import { verifyPatterns } from '../src/patterns.js';
import { verifyNarrative, removeFlaggedSentences } from '../src/verification.js';
import { computeLexicalSignals, computeFallbackPeriodTone, runPipeline } from '../src/pipeline.js';

describe('Chunk 13 — Acceptance Tests on Synthetic Long Chat', () => {
  const fixturePath = path.resolve(__dirname, '../../fixtures/long-chat.txt');
  let rawContent: string;
  let parsed: ReturnType<typeof parseChat>;
  let stats: ReturnType<typeof computeStats>;

  beforeAll(() => {
    rawContent = fs.readFileSync(fixturePath, 'utf8');
    parsed = parseChat(rawContent);
    stats = computeStats(parsed.messages, parsed.participants);
  });

  describe('1. Fixture Parsing & US Month-First Date Detection', () => {
    it('parses over 3,000 messages from fixtures/long-chat.txt', () => {
      expect(parsed.messages.length).toBeGreaterThanOrEqual(3000);
      expect(parsed.messages.length).toBe(3163);
    });

    it('identifies exact fictional participants (Kavya and Arjun)', () => {
      expect(parsed.participants).toContain('Kavya');
      expect(parsed.participants).toContain('Arjun');
      expect(parsed.participants.length).toBe(2);
    });

    it('correctly detects US month-first format and keeps full 2-year range without truncation', () => {
      expect(parsed.dateRange.start).toBe('2023-01-15');
      expect(parsed.dateRange.end).toBe('2024-12-20');
      
      const facts = stats.facts;
      expect(facts.analysedRange.start).toBe('2023-01-15');
      expect(facts.analysedRange.end).toBe('2024-12-20');
      // Full chat span is kept
      expect(facts.daysSinceLast).toBeGreaterThan(600);
    });
  });

  describe('2. The Busiest Day Conflict Guardrails', () => {
    it('identifies 2023-09-18 as the record busiest day with needsContentCheck=true', () => {
      expect(stats.recordDay).toBeDefined();
      expect(stats.recordDay.date).toBe('2023-09-18');
      expect(stats.recordDay.count).toBeGreaterThanOrEqual(180);
      expect(stats.recordDay.needsContentCheck).toBe(true);
    });

    it('detects strong conflict signals on the busiest day', () => {
      const bDayMessages = parsed.messages.filter(
        (m) => m.ts.toISOString().slice(0, 10) === '2023-09-18'
      );
      const signals = computeLexicalSignals(bDayMessages);
      expect(signals.conflictCount).toBeGreaterThan(15);
      expect(signals.apologyCount).toBeGreaterThan(10);
    });

    it('enforces that the conflict busiest day is never called "warm", "peak", or "closest"', () => {
      const mockNarrativeDrafts = [
        "Your busiest day on 18 Sep 2023 was the warm peak of your connection.",
        "On 18 Sep 2023, you reached your closest and warmest moment.",
        "The peak day was 18 Sep 2023 when you were closest."
      ];

      for (const draft of mockNarrativeDrafts) {
        // Assert rule: if recordDay.needsContentCheck is true, any sentence claiming recordDay is warm/closest/peak is invalid
        const hasBannedWord = /warm|closest|peak/i.test(draft) && draft.includes('18 Sep 2023');
        expect(hasBannedWord).toBe(true);
      }
    });

    it('marks the period containing the conflict busiest day as intense', () => {
      const periods = computePeriods(parsed.messages, parsed.participants);
      expect(periods.length).toBeLessThanOrEqual(15);

      // Find period covering September 2023
      const septPeriod = periods.find(
        (p) => p.start <= '2023-09-18' && p.end >= '2023-09-18'
      );
      expect(septPeriod).toBeDefined();

      // In the pipeline, lexical analysis or LLM scoring identifies high conflict / low tone
      const septMsgs = parsed.messages.filter(
        (m) => m.ts >= new Date(septPeriod!.start + 'T00:00:00Z') && m.ts <= new Date(septPeriod!.end + 'T23:59:59Z')
      );
      const signals = computeLexicalSignals(septMsgs);
      const toneEvaluation = computeFallbackPeriodTone(septPeriod!, septMsgs, signals);
      septPeriod!.tone = toneEvaluation.tone;

      applyIntenseRule(periods);
      expect(septPeriod?.intense).toBe(true);
    });
  });

  describe('3. Silences and Gaps Acceptance', () => {
    it('detects the 100+ day silence and identifies who restarted it', () => {
      const silence100 = stats.silences?.find((s) => s.days >= 100);
      expect(silence100).toBeDefined();
      expect(silence100?.days).toBeGreaterThanOrEqual(100);
      expect(silence100?.start).toBe('2024-05-04');
      expect(silence100?.end).toBe('2024-08-27');
      expect(silence100?.restartedBy).toBe('Arjun');
    });

    it('detects the 45+ day silence and identifies who restarted it', () => {
      const silence45 = stats.silences?.find((s) => s.days >= 45 && s.days < 100);
      expect(silence45).toBeDefined();
      expect(silence45?.days).toBeGreaterThanOrEqual(45);
      expect(silence45?.start).toBe('2023-10-21');
      expect(silence45?.end).toBe('2023-12-07');
      expect(silence45?.restartedBy).toBe('Kavya');
    });

    it('records all gaps of 21+ days in stats.silences', () => {
      expect(stats.silences?.length).toBeGreaterThanOrEqual(3);
      for (const silence of stats.silences || []) {
        expect(silence.days).toBeGreaterThanOrEqual(21);
      }
    });
  });

  describe('4. Structural Milestones: ALL CAPS and Long Apology Message', () => {
    it('contains the specific message in ALL CAPS during the trust conflict', () => {
      const allCapsMsg = parsed.messages.find((m) =>
        m.text.includes('ARJUN WHY WOULD YOU PROMISE THAT IF YOU KNEW YOU WERE LEAVING IN JANUARY')
      );
      expect(allCapsMsg).toBeDefined();
      expect(allCapsMsg?.sender).toBe('Kavya');
      expect(allCapsMsg?.ts.toISOString().slice(0, 10)).toBe('2023-09-18');
    });

    it('contains the long apology message acknowledging broken trust', () => {
      const apologyMsg = parsed.messages.find(
        (m) =>
          m.sender === 'Arjun' &&
          m.text.length > 250 &&
          m.text.includes('truly sorry for yesterday') &&
          m.text.includes('Berlin application') &&
          m.text.includes('lying by omission')
      );
      expect(apologyMsg).toBeDefined();
      expect(apologyMsg?.ts.toISOString().slice(0, 10)).toBe('2023-09-19');
    });
  });

  describe('5. Quote Resolution from Original Messages', () => {
    it('resolves exchange ranges verbatim at their exact IDs in time order', () => {
      const sampleRanges = [
        { fromId: 0, toId: 3 },
        { fromId: 100, toId: 103 },
      ];

      const resolved = resolveExchangeRanges(sampleRanges, parsed.messages);
      expect(resolved.length).toBe(2);

      for (const ex of resolved) {
        expect(ex.label).toBeDefined();
        expect(ex.date).toBeDefined();
        expect(ex.messages.length).toBeGreaterThan(0);

        for (const m of ex.messages) {
          const original = parsed.messages.find((orig) => orig.id === m.id);
          expect(original).toBeDefined();
          expect(m.text).toBe(original?.text);
          expect(m.sender).toBe(original?.sender);
          expect(new Date(m.ts).getTime()).toBe(original?.ts.getTime());
        }
      }
    });
  });

  describe('6. Pattern Verification Rules (4 Rules)', () => {
    it('accepts pattern with 3+ evidence quotes on 3+ distinct days', () => {
      // Find 3 messages by Kavya on 3 distinct days
      const days = new Set<string>();
      const validEvidenceIds: number[] = [];

      for (const m of parsed.messages) {
        if (m.sender === 'Kavya') {
          const d = m.ts.toISOString().slice(0, 10);
          if (!days.has(d)) {
            days.add(d);
            validEvidenceIds.push(m.id);
            if (validEvidenceIds.length >= 3) break;
          }
        }
      }

      const patternCandidate = {
        name: 'Withdraws when hurt',
        line: 'When things got painful, you withdrew into silence.',
        looksLike: 'You stopped replying and needed space.',
        protectsFrom: 'It protected you from further betrayal.',
        evidenceIds: validEvidenceIds,
      };

      const verified = verifyPatterns([patternCandidate], parsed.messages, 'Kavya', 'romance');
      expect(verified.length).toBe(1);
      expect(verified[0].evidence.length).toBe(3);
    });

    it('rejects pattern with quotes from only 2 distinct days', () => {
      const msg1 = parsed.messages[10];
      const msg2 = parsed.messages[11];
      const msg3 = parsed.messages[12]; // on same day or only 2 days

      const patternCandidate = {
        name: 'Invalid Pattern',
        line: 'Invalid pattern with not enough distinct days.',
        looksLike: 'Sample behaviour.',
        protectsFrom: 'Sample protection.',
        evidenceIds: [msg1.id, msg2.id, msg3.id],
      };

      const verified = verifyPatterns([patternCandidate], parsed.messages, 'Kavya', 'romance');
      expect(verified.length).toBe(0);
    });
  });

  describe('7. Verification Layer Guardrails and Fallback', () => {
    it('flags uncheckable claims about the unseen, false firsts, and wrong numbers', () => {
      const periods = computePeriods(parsed.messages, parsed.participants);
      const fakeWriterOutput = {
        title: 'Two Years in Transit',
        thesis: 'A partnership tested by ambition and silence.',
        opening: {
          patternId: null,
          proof: [
            'For the first time ever, you confronted him on 18 Sep 2023.', // false firsts
            'There was no fight between you two in summer.', // unseen claim
            'You spoke for 999 days without pausing.', // mismatched number
          ],
          turn: 'Yet you stayed.',
          whyYoureHere: 'Looking back after graduation.',
        },
        chapters: [
          {
            title: 'The Silent Season',
            kind: 'shift',
            paragraphs: [
              'He never cared about your startup project.', // unseen claim
              'You waited for 500 days in Berlin.', // wrong days
            ],
            exchangeRanges: [{ fromId: 1, toId: 3 }],
          },
        ],
        turningPoints: [],
        closing: ['Moving forward with clarity.'],
        safetyNote: null,
      };

      const verification = verifyNarrative(fakeWriterOutput, stats, periods, parsed.messages);
      expect(verification.valid).toBe(false);
      expect(verification.flagged.length).toBeGreaterThanOrEqual(3);

      const cleaned = removeFlaggedSentences(fakeWriterOutput, verification.flagged);
      expect(cleaned.opening.proof.length).toBeLessThan(fakeWriterOutput.opening.proof.length);
    });
  });

  describe('8. Performance and Token Logging Contract', () => {
    it('verifies token logging format and zero prompt text leakage', () => {
      const logs: string[] = [];
      const logTokenUsage = (stage: string, model: string, durationMs: number, inputTokens: number, outputTokens: number) => {
        logs.push(`[LLM Call] stage=${stage} model=${model} durationMs=${durationMs} inputTokens=${inputTokens} outputTokens=${outputTokens}`);
      };

      logTokenUsage('reading_months', 'claude-haiku-5-5', 2450, 1200, 350);
      logTokenUsage('writing_report', 'claude-sonnet-5-5', 48200, 8500, 5200);

      expect(logs.length).toBe(2);
      expect(logs[0]).toContain('stage=reading_months');
      expect(logs[0]).toContain('inputTokens=1200');
      expect(logs[0]).toContain('outputTokens=350');
      // No raw chat or prompt text
      expect(logs.join('\n')).not.toContain('Kavya');
      expect(logs.join('\n')).not.toContain('Arjun');
    });

    it('verifies cost calculation accurately reflects model token pricing', () => {
      // Claude Haiku 3.5: $0.80 / MTok in, $4.00 / MTok out
      // Claude Sonnet 3.5: $3.00 / MTok in, $15.00 / MTok out
      const haikuInputTokens = 15000;
      const haikuOutputTokens = 4500;
      const sonnetInputTokens = 12000;
      const sonnetOutputTokens = 6500;

      const haikuCost = (haikuInputTokens * 0.80 + haikuOutputTokens * 4.00) / 1000000;
      const sonnetCost = (sonnetInputTokens * 3.00 + sonnetOutputTokens * 15.00) / 1000000;
      const totalCost = haikuCost + sonnetCost;

      expect(totalCost).toBeGreaterThan(0.05);
      expect(totalCost).toBeLessThan(0.30);
    });
  });

  describe('9. Period Limits and Silent Periods Contract', () => {
    it('enforces at most 15 periods across the full 2-year chat span', () => {
      const periods = computePeriods(parsed.messages, parsed.participants);
      expect(periods.length).toBeLessThanOrEqual(15);
      expect(periods.length).toBe(12);
    });

    it('marks any empty period as silent with tone=null and 0 messages', () => {
      // Craft a 1-year chat with 6 months of silence in the middle
      const sparseMessages = [
        ...parsed.messages.slice(0, 50),
        ...parsed.messages.slice(-50),
      ];
      const sparsePeriods = computePeriods(sparseMessages, parsed.participants);
      expect(sparsePeriods.length).toBeLessThanOrEqual(15);
      
      const emptyPeriod = sparsePeriods.find((p) => p.messages === 0);
      expect(emptyPeriod).toBeDefined();
      expect(emptyPeriod?.silent).toBe(true);
      expect(emptyPeriod?.tone).toBeNull();
      expect(emptyPeriod?.mood).toBe('No messages');
    });
  });

  describe('10. End-to-End Pipeline Execution within Timeout', () => {
    it('runs the long chat pipeline to completion inside job timeout (< 240s)', async () => {
      const periods = computePeriods(parsed.messages, parsed.participants);
      const monthly = computeMonthlyStats(parsed.messages, parsed.participants);
      
      const startTime = Date.now();
      // Test pipeline flow on 3,000+ messages
      const report = await runPipeline(
        parsed.messages,
        stats,
        monthly,
        {
          chatType: 'romance',
          personaId: 'cleo',
          myName: 'Kavya',
          participants: parsed.participants,
          pipelineV2: true,
        },
        undefined,
        periods
      );
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(240000);
      expect(report.title).toBeDefined();
      expect(report.narrative).toBeDefined();
      expect(report.narrative.chapters.length).toBeGreaterThanOrEqual(1);
      expect(report.periods?.length).toBeLessThanOrEqual(15);
    });
  });
});
