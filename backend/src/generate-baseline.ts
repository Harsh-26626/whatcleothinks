import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { extractTextFromFileBuffer, parseChat } from './parser.js';
import { computeStats } from './stats.js';
import { computePeriods, periodsToMonthlyShim } from './periods.js';
import { runPipeline } from './pipeline.js';
import { logger } from './logger.js';

dotenv.config({ path: path.join(__dirname, '../.env') });
process.env.PIPELINE_V2 = 'true';

interface ChatJob {
  filename: string;
  outputName: string;
  chatType: 'romance' | 'friends' | 'group';
  myName: string;
}

const JOBS: ChatJob[] = [
  {
    filename: 'sample_chat_aarav_meera.txt',
    outputName: 'aarav-meera-v2.json',
    chatType: 'romance',
    myName: 'Aarav',
  },
  {
    filename: 'sample_chat_hostel_gang.txt',
    outputName: 'hostel-gang-v2.json',
    chatType: 'group',
    myName: 'Kabir',
  },
];

async function processChat(job: ChatJob) {
  const chatPath = path.resolve(__dirname, '../../', job.filename);
  if (!fs.existsSync(chatPath)) {
    logger.warn({ chatPath }, 'Sample chat file not found; skipping');
    return;
  }

  logger.info({ filename: job.filename }, 'Processing baseline chat with Pipeline V2');

  const rawBuffer = fs.readFileSync(chatPath);
  const text = extractTextFromFileBuffer(rawBuffer, job.filename);
  const parsed = parseChat(text);
  const messages = parsed.messages;

  if (messages.length === 0) {
    logger.error({ filename: job.filename }, 'No messages parsed from baseline file');
    return;
  }

  const firstMsg = messages[0];
  const lastMsg = messages[messages.length - 1];
  const actualDateRange = {
    start: `${firstMsg.ts.getUTCFullYear()}-${String(firstMsg.ts.getUTCMonth() + 1).padStart(2, '0')}-${String(firstMsg.ts.getUTCDate()).padStart(2, '0')}`,
    end: `${lastMsg.ts.getUTCFullYear()}-${String(lastMsg.ts.getUTCMonth() + 1).padStart(2, '0')}-${String(lastMsg.ts.getUTCDate()).padStart(2, '0')}`,
  };

  const participants = parsed.participants;
  const myName = job.myName;
  const stats = computeStats(messages, participants);
  const periods = computePeriods(messages, participants);
  const monthly = periodsToMonthlyShim(periods);

  logger.info(
    { filename: job.filename, messageCount: messages.length, participantCount: participants.length },
    'Parsed baseline chat'
  );
  logger.info({ periodCount: periods.length }, 'Adaptive periods generated');
  logger.info({ filename: job.filename }, 'Running V2 Map -> Patterns -> Writer -> Verification');

  const pipelineResult = await runPipeline(
    messages,
    stats,
    monthly,
    {
      chatType: job.chatType,
      personaId: 'cleo',
      myName,
      participants,
      pipelineV2: true,
    },
    async (stage) => {
      logger.debug({ filename: job.filename, stage }, 'Pipeline stage updated');
    },
    periods
  );

  const finalPeriods = pipelineResult.periods || periods;

  const reportJson = {
    id: `baseline-${job.outputName.replace('.json', '')}`,
    title: pipelineResult.title,
    chatType: job.chatType,
    persona: 'cleo',
    status: 'done',
    stage: 'done',
    errorCode: null,
    createdAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    participants: participants.map((name) => ({
      name,
      isMe: name === myName,
    })),
    dateRange: actualDateRange,
    stats,
    monthly: pipelineResult.monthly,
    periods: finalPeriods,
    narrative: pipelineResult.narrative,
  };

  const outputPath = path.resolve(__dirname, '../../docs/baseline/', job.outputName);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(reportJson, null, 2), 'utf-8');

  logger.info({ outputPath }, 'Saved V2 baseline report');
}

async function main() {
  for (const job of JOBS) {
    await processChat(job);
  }
}

main().catch((err) => {
  logger.fatal({ errMessage: err?.message || 'Unknown error' }, 'Failed to generate baseline reports');
  process.exit(1);
});
