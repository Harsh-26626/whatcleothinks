import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { parseChat } from '../src/parser.js';
import { computeStats, computeMonthlyStats } from '../src/stats.js';
import { computePeriods } from '../src/periods.js';
import { runPipeline } from '../src/pipeline.js';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

describe('Chunk 13 — Live Pipeline Acceptance Test', () => {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  const fixturePath = path.resolve(__dirname, '../../fixtures/long-chat.txt');

  it('runs the full V2 pipeline on live Anthropic Claude models and measures token usage & cost', async () => {
    if (!apiKey) {
      console.warn('Skipping live test: ANTHROPIC_API_KEY is not set.');
      return;
    }

    const rawContent = fs.readFileSync(fixturePath, 'utf8');
    const parsed = parseChat(rawContent);
    const stats = computeStats(parsed.messages, parsed.participants);
    const periods = computePeriods(parsed.messages, parsed.participants);
    const monthly = computeMonthlyStats(parsed.messages, parsed.participants);

    // Track LLM call token usage
    const tokenLogs: {
      stage: string;
      model: string;
      durationMs: number;
      inputTokens: number;
      outputTokens: number;
    }[] = [];

    const originalLog = console.log;
    console.log = (...args: any[]) => {
      const line = args.join(' ');
      const match = line.match(
        /\[LLM Call\] stage=(\w+) model=([\w\-.]+) durationMs=(\d+) inputTokens=(\d+) outputTokens=(\d+)/
      );
      if (match) {
        tokenLogs.push({
          stage: match[1],
          model: match[2],
          durationMs: parseInt(match[3], 10),
          inputTokens: parseInt(match[4], 10),
          outputTokens: parseInt(match[5], 10),
        });
      }
      originalLog(...args);
    };

    const startTime = Date.now();
    let report: any;
    try {
      report = await runPipeline(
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
        async (stage) => {
          originalLog(`[Pipeline Stage] ${stage}`);
        },
        periods
      );
    } finally {
      console.log = originalLog;
    }

    const totalDurationMs = Date.now() - startTime;

    expect(report).toBeDefined();
    expect(report.title).toBeDefined();
    expect(report.narrative).toBeDefined();
    expect(report.narrative.chapters.length).toBeGreaterThanOrEqual(1);

    // Token accounting
    let haikuInputTokens = 0;
    let haikuOutputTokens = 0;
    let sonnetInputTokens = 0;
    let sonnetOutputTokens = 0;

    for (const log of tokenLogs) {
      if (log.model.includes('haiku')) {
        haikuInputTokens += log.inputTokens;
        haikuOutputTokens += log.outputTokens;
      } else {
        sonnetInputTokens += log.inputTokens;
        sonnetOutputTokens += log.outputTokens;
      }
    }

    // Pricing:
    // Claude Haiku (3.5 / 5.5): $0.80 / MTok in, $4.00 / MTok out
    // Claude Sonnet (3.5 / 5.5): $3.00 / MTok in, $15.00 / MTok out
    const haikuCost = (haikuInputTokens * 0.80 + haikuOutputTokens * 4.00) / 1_000_000;
    const sonnetCost = (sonnetInputTokens * 3.00 + sonnetOutputTokens * 15.00) / 1_000_000;
    const totalCost = haikuCost + sonnetCost;

    console.log('\n======================================================');
    console.log(' LIVE PIPELINE METRICS ON 3,163-MESSAGE CHAT:');
    console.log(` Duration: ${(totalDurationMs / 1000).toFixed(1)}s (timeout: 240s)`);
    console.log(` LLM Calls: ${tokenLogs.length}`);
    console.log(` Haiku:  ${haikuInputTokens.toLocaleString()} in / ${haikuOutputTokens.toLocaleString()} out ($${haikuCost.toFixed(4)})`);
    console.log(` Sonnet: ${sonnetInputTokens.toLocaleString()} in / ${sonnetOutputTokens.toLocaleString()} out ($${sonnetCost.toFixed(4)})`);
    console.log(` Total Tokens: ${(haikuInputTokens + haikuOutputTokens + sonnetInputTokens + sonnetOutputTokens).toLocaleString()}`);
    console.log(` Total Cost: $${totalCost.toFixed(4)}`);
    console.log('======================================================\n');

    expect(totalDurationMs).toBeLessThan(240000);
    expect(tokenLogs.length).toBeGreaterThan(0);
    expect(totalCost).toBeGreaterThan(0);
    expect(totalCost).toBeLessThan(1.00);
  }, 240000);
});

