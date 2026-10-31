import { prisma } from './prisma.js';
import { Message, ChatType } from './types.js';
import { computeStats } from './stats.js';
import { computePeriods, periodsToMonthlyShim } from './periods.js';
import { runPipeline } from './pipeline.js';
import { logger } from './logger.js';

export interface JobMeta {
  userId: string;
  chatType: ChatType;
  personaId: string;
  myName: string;
  participants: string[];
  userNote?: string;
  pipelineV2?: boolean;
}

export async function cleanupInterruptedJobs(): Promise<void> {
  try {
    // Only mark as failed jobs older than 6 minutes (never newer ones)
    const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000);
    const result = await prisma.report.updateMany({
      where: {
        status: { in: ['queued', 'processing'] },
        createdAt: { lt: sixMinutesAgo },
      },
      data: {
        status: 'failed',
        errorCode: 'interrupted',
        stage: 'failed',
      },
    });
    if (result.count > 0) {
      logger.warn({ count: result.count }, 'Marked interrupted report(s) as failed on startup');
    }
  } catch (err: any) {
    logger.error({ errMessage: err?.message || 'DB error' }, 'Failed to clean up interrupted jobs on startup');
  }
}

export async function runJob(
  reportId: string,
  rawMessages: Message[] | null,
  meta: JobMeta,
  userNote?: string
): Promise<void> {
  let messages: Message[] | null = rawMessages;
  let activeUserNote: string | undefined = meta.userNote || userNote;
  const timeoutSeconds = parseInt(process.env.JOB_TIMEOUT_SECONDS || '240', 10) || 240;
  let timeoutTimer: NodeJS.Timeout | null = null;

  try {
    const jobExecution = async () => {
      // 1. Set status = processing, stage = computing_stats
      await prisma.report.update({
        where: { id: reportId },
        data: {
          status: 'processing',
          stage: 'computing_stats',
        },
      });

      if (!messages || messages.length === 0) {
        throw new Error('too_short');
      }

      // Safety cap: default 150,000 messages (env MAX_MESSAGES)
      const maxMessages = parseInt(process.env.MAX_MESSAGES || '150000', 10) || 150000;
      if (messages.length > maxMessages) {
        throw new Error('chat_too_large');
      }

      // Real analysed range: exact first and last message dates (no 12-month cap)
      const firstMsg = messages[0];
      const lastMsg = messages[messages.length - 1];
      const actualDateRange = {
        start: `${firstMsg.ts.getUTCFullYear()}-${String(firstMsg.ts.getUTCMonth() + 1).padStart(2, '0')}-${String(firstMsg.ts.getUTCDate()).padStart(2, '0')}`,
        end: `${lastMsg.ts.getUTCFullYear()}-${String(lastMsg.ts.getUTCMonth() + 1).padStart(2, '0')}-${String(lastMsg.ts.getUTCDate()).padStart(2, '0')}`,
      };

      // 2. Compute stats and adaptive periods across the entire chat
      const stats = computeStats(messages, meta.participants);
      const periods = computePeriods(messages, meta.participants);
      const monthly = periodsToMonthlyShim(periods);

      // 3. Run Pipeline (Map -> Patterns -> Reduce/Writer -> Quote/Exchange resolution)
      const pipelineResult = await runPipeline(
        messages,
        stats,
        monthly,
        {
          chatType: meta.chatType,
          personaId: meta.personaId,
          myName: meta.myName,
          participants: meta.participants,
          userNote: activeUserNote,
          pipelineV2: meta.pipelineV2,
        },
        async (newStage: string) => {
          await prisma.report.update({
            where: { id: reportId },
            data: { stage: newStage },
          });
        },
        periods
      );

      const finalPeriods = pipelineResult.periods || periods;

      // 4. Mark done
      const participantObjects = meta.participants.map((name) => ({
        name,
        isMe: name === meta.myName,
      }));

      await prisma.report.update({
        where: { id: reportId },
        data: {
          status: 'done',
          stage: 'done',
          title: pipelineResult.title,
          participants: participantObjects,
          dateRange: actualDateRange,
          stats: stats as any,
          monthly: pipelineResult.monthly as any,
          periods: finalPeriods as any,
          narrative: pipelineResult.narrative as any,
          completedAt: new Date(),
        },
      });
    };

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutTimer = setTimeout(() => {
        reject(new Error('timeout'));
      }, timeoutSeconds * 1000);
    });

    await Promise.race([jobExecution(), timeoutPromise]);
  } catch (err: any) {
    const errorCode =
      err?.message === 'too_short'
        ? 'too_short'
        : err?.message === 'chat_too_large'
        ? 'chat_too_large'
        : err?.message === 'timeout'
        ? 'timeout'
        : err?.message === 'llm_failed'
        ? 'llm_failed'
        : 'processing_failed';
    // Strictly never log messages or prompt in error log
    logger.error({ reportId, errorCode }, 'Report job failed');

    try {
      await prisma.report.update({
        where: { id: reportId },
        data: {
          status: 'failed',
          stage: 'failed',
          errorCode,
        },
      });
    } catch (_dbErr) {
      // Ignore secondary DB error
    }
  } finally {
    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
    }
    // Explicitly dereference messages array and userNote to allow immediate garbage collection
    messages = null;
    rawMessages = null;
    activeUserNote = undefined;
    if (meta) {
      meta.userNote = undefined;
    }
  }
}

