import fs from 'fs';
import { extractTextFromFileBuffer, parseChat } from './parser.js';
import { computeStats, computeMonthlyStats } from './stats.js';
import { logger } from './logger.js';

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    logger.error('Usage: npm run debug:stats -- <path/to/chat.txt|chat.zip>');
    process.exit(1);
  }

  if (!fs.existsSync(filePath)) {
    logger.error({ filePath }, 'File not found');
    process.exit(1);
  }

  const startTime = Date.now();
  const fileBuffer = fs.readFileSync(filePath);
  const text = extractTextFromFileBuffer(fileBuffer, filePath);
  const parsed = parseChat(text);
  const stats = computeStats(parsed.messages, parsed.participants);
  const monthly = computeMonthlyStats(parsed.messages, parsed.participants);
  const durationMs = Date.now() - startTime;

  const output = {
    messageCount: parsed.messages.length,
    participants: parsed.participants,
    dateRange: parsed.dateRange,
    isGroup: parsed.isGroup,
    durationMs,
    stats,
    monthly,
  };

  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}

main().catch((err) => {
  logger.error({ errMessage: err?.message || 'Failed to compute stats' }, 'Debug stats failed');
  process.exit(1);
});

