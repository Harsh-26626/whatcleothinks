import { Router, Response, NextFunction } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { waitUntil } from '@vercel/functions';
import { prisma } from '../prisma.js';
import { requireAuth } from '../auth.js';
import { AuthenticatedRequest, ChatType } from '../types.js';
import { extractTextFromFileBuffer, parseChat } from '../parser.js';
import { runJob } from '../jobs.js';
import { logger } from '../logger.js';
import {
  buildWrappedSnapshot,
  generateWrappedToken,
  hashWrappedToken,
  type DisplayNameMode,
} from '../wrappedSnapshot.js';

export const reportsRouter = Router();

const maxUploadMb = parseInt(process.env.MAX_UPLOAD_MB || '20', 10);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxUploadMb * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    if (name.endsWith('.txt') || name.endsWith('.zip') || file.mimetype === 'text/plain' || file.mimetype.includes('zip')) {
      cb(null, true);
    } else {
      cb(new Error('unsupported_file'));
    }
  },
});

export function validateUserNote(userNote: unknown): { error?: string; value?: string } {
  if (userNote === undefined || userNote === null) {
    return { value: undefined };
  }
  if (typeof userNote !== 'string') {
    return { error: 'User note must be a string.' };
  }
  const trimmed = userNote.trim();
  if (trimmed.length > 500) {
    return { error: 'User note must be at most 500 characters.' };
  }
  return { value: trimmed.length > 0 ? trimmed : undefined };
}

reportsRouter.post(
  '/',
  requireAuth,
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    let rawText: string | null = null;
    let parsedMessages: any = null;
    let validatedUserNote: string | undefined = undefined;

    try {
      const userId = req.userId!;
      const { chatType, persona = 'cleo', myName, consent, userNote, participantAliases } = req.body;

      // 1. Consent check
      if (consent !== 'true') {
        return res.status(400).json({
          error: 'no_consent',
          message: 'Consent is required to generate a report.',
        });
      }

      // 1b. Validate optional userNote (max 500 characters, trimmed)
      const noteValidation = validateUserNote(userNote);
      if (noteValidation.error) {
        return res.status(400).json({
          error: 'invalid_user_note',
          message: noteValidation.error,
        });
      }
      validatedUserNote = noteValidation.value;

      // 2. Chat type validation
      const validTypes: ChatType[] = ['romance', 'friends', 'group'];
      if (!validTypes.includes(chatType)) {
        return res.status(400).json({
          error: 'invalid_chat_type',
          message: 'Chat type must be romance, friends, or group.',
        });
      }

      // 3. File existence check
      if (!req.file) {
        return res.status(400).json({
          error: 'unsupported_file',
          message: 'Please upload a valid .txt or .zip WhatsApp export file.',
        });
      }

      // 4. Extract and parse
      try {
        rawText = extractTextFromFileBuffer(req.file.buffer, req.file.originalname);
      } catch (_err) {
        return res.status(400).json({
          error: 'unsupported_file',
          message: 'Could not read archive file. Please upload a valid .txt or .zip file.',
        });
      }

      let parsed;
      try {
        parsed = parseChat(rawText);
      } catch (err: any) {
        if (err.message === 'too_short') {
          return res.status(400).json({
            error: 'too_short',
            message: 'Chat must contain at least 50 messages after cleaning.',
          });
        }
        return res.status(400).json({
          error: 'parse_failed',
          message: 'Failed to parse chat export. Ensure it is a valid WhatsApp chat.',
        });
      }

      const maxMessages = parseInt(process.env.MAX_MESSAGES || '150000', 10) || 150000;
      if (parsed.messages.length > maxMessages) {
        return res.status(400).json({
          error: 'chat_too_large',
          message: `This chat is too large to analyse (maximum ${maxMessages.toLocaleString()} messages).`,
        });
      }

      // 5. myName check
      if (!myName || !parsed.participants.includes(myName)) {
        return res.status(400).json({
          error: 'invalid_my_name',
          message: 'Please select a participant name that matches one in the chat.',
        });
      }

      // 5b. Optional participantAliases (e.g. renaming "You" -> "Ananya")
      let rawAliases: Record<string, unknown> = {};
      if (participantAliases !== undefined && participantAliases !== '') {
        try {
          const parsedJson =
            typeof participantAliases === 'string'
              ? JSON.parse(participantAliases)
              : participantAliases;
          if (!parsedJson || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
            return res.status(400).json({
              error: 'invalid_participant_aliases',
              message: 'Participant aliases must be a valid object.',
            });
          }
          rawAliases = parsedJson as Record<string, unknown>;
        } catch (_err) {
          return res.status(400).json({
            error: 'invalid_participant_aliases',
            message: 'Participant aliases must be valid JSON.',
          });
        }
      }

      const aliasMap = new Map<string, string>();
      const seenResolvedNames = new Set<string>();
      for (const originalName of parsed.participants) {
        const candidate = rawAliases[originalName];
        const cleaned =
          typeof candidate === 'string'
            ? candidate.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 50)
            : '';
        const resolved = cleaned || originalName;
        const lower = resolved.toLowerCase();
        if (seenResolvedNames.has(lower)) {
          return res.status(400).json({
            error: 'duplicate_participant_names',
            message: 'Two participants cannot have the same display name.',
          });
        }
        seenResolvedNames.add(lower);
        aliasMap.set(originalName, resolved);
      }

      const effectiveParticipants = parsed.participants.map((p) => aliasMap.get(p) ?? p);
      const effectiveMyName = aliasMap.get(myName) ?? myName;
      for (const msg of parsed.messages) {
        msg.sender = aliasMap.get(msg.sender) ?? msg.sender;
      }

      // 6. Create row in DB
      const report = await prisma.report.create({
        data: {
          userId,
          chatType: chatType as ChatType,
          persona,
          status: 'queued',
          stage: 'queued',
          participants: effectiveParticipants.map((name) => ({
            name,
            isMe: name === effectiveMyName,
          })),
          dateRange: parsed.dateRange,
        },
      });

      // 7. Start background job (with waitUntil from @vercel/functions so it persists after 202)
      parsedMessages = parsed.messages;
      const jobPromise = runJob(
        report.id,
        parsedMessages,
        {
          userId,
          chatType: chatType as ChatType,
          personaId: persona,
          myName: effectiveMyName,
          participants: effectiveParticipants,
          userNote: validatedUserNote,
        },
        validatedUserNote
      ).catch((err) => {
        logger.error(
          { reportId: report.id, errMessage: err?.message || 'Unknown error' },
          'Async report job unhandled rejection'
        );
      });

      try {
        waitUntil(jobPromise);
      } catch (_err) {
        // Safe no-op when running outside Vercel
      }

      // 8. Respond 202 immediately
      return res.status(202).json({ id: report.id });
    } catch (err: any) {
      if (err.message === 'unsupported_file') {
        return res.status(400).json({
          error: 'unsupported_file',
          message: 'Unsupported file type. Please upload a .txt or .zip file.',
        });
      }
      next(err);
    } finally {
      // Memory cleanup: Never retain raw chat text, buffer, or user note
      rawText = null;
      parsedMessages = null;
      validatedUserNote = undefined;
      if (req.file) {
        (req.file as any).buffer = null;
      }
    }
  }
);

reportsRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const reports = await prisma.report.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        chatType: true,
        persona: true,
        status: true,
        stage: true,
        participants: true,
        dateRange: true,
        periods: true,
        monthly: true,
        createdAt: true,
      },
    });

    const summaries = reports.map(({ periods, monthly, ...rest }) => {
      let toneSeries: (number | null)[] = [];
      if (Array.isArray(periods) && periods.length > 0) {
        toneSeries = (periods as any[]).map((p) => (typeof p?.tone === 'number' ? p.tone : null));
      } else if (Array.isArray(monthly) && monthly.length > 0) {
        toneSeries = (monthly as any[]).map((m) => (typeof m?.closeness === 'number' ? m.closeness : null));
      }
      return {
        ...rest,
        toneSeries,
      };
    });

    return res.status(200).json(summaries);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/:id', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;

    const report = await prisma.report.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!report) {
      return res.status(404).json({
        error: 'not_found',
        message: 'Report not found.',
      });
    }

    return res.status(200).json({
      id: report.id,
      title: report.title,
      chatType: report.chatType,
      persona: report.persona,
      status: report.status,
      stage: report.stage,
      errorCode: report.errorCode,
      createdAt: report.createdAt.toISOString(),
      completedAt: report.completedAt ? report.completedAt.toISOString() : null,
      participants: report.participants,
      dateRange: report.dateRange,
      stats: report.stats,
      monthly: report.monthly,
      periods: report.periods ?? null,
      narrative: report.narrative,
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;

    const existing = await prisma.report.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({
        error: 'not_found',
        message: 'Report not found.',
      });
    }

    await prisma.report.delete({
      where: { id },
    });

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

const wrappedShareSchema = z.object({
  nameMode: z.enum(['report', 'first', 'initials', 'generic']).default('report'),
  includeNamesInPreview: z.boolean().optional(),
  rotate: z.boolean().optional(),
});

reportsRouter.get(
  '/:id/wrapped-share',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const report = await prisma.report.findFirst({ where: { id, userId }, select: { id: true } });
      if (!report) {
        return res.status(404).json({ error: 'not_found', message: 'Report not found.' });
      }

      const wrappedShareModel = (prisma as any).wrappedShare;
      const share = await wrappedShareModel.findFirst({
        where: {
          reportId: id,
          ownerId: userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!share) {
        return res.status(200).json({ active: false });
      }

      return res.status(200).json({
        active: true,
        displayOptions: share.displayOptions,
        createdAt: share.createdAt,
        expiresAt: share.expiresAt,
        viewCount: share.viewCount,
      });
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.post(
  '/:id/wrapped-share',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const parsedBody = wrappedShareSchema.safeParse(req.body || {});
      if (!parsedBody.success) {
        return res.status(400).json({
          error: 'invalid_options',
          message: 'Invalid Wrapped display options.',
        });
      }

      const report = await prisma.report.findFirst({
        where: { id, userId },
      });
      if (!report) {
        return res.status(404).json({ error: 'not_found', message: 'Report not found.' });
      }
      if (report.status !== 'done') {
        return res.status(400).json({
          error: 'report_not_ready',
          message: 'Report is still processing.',
        });
      }

      const nameMode: DisplayNameMode = parsedBody.data.nameMode;
      const includeNamesInPreview =
        parsedBody.data.includeNamesInPreview ?? nameMode !== 'generic';
      const displayOptions = { nameMode, includeNamesInPreview };
      const snapshot = buildWrappedSnapshot(report, displayOptions);

      const wrappedShareModel = (prisma as any).wrappedShare;
      const existing = await wrappedShareModel.findFirst({
        where: {
          reportId: id,
          ownerId: userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        orderBy: { createdAt: 'desc' },
      });

      if (existing && !parsedBody.data.rotate) {
        const updated = await wrappedShareModel.update({
          where: { id: existing.id },
          data: { displayOptions, snapshot },
        });
        return res.status(200).json({
          active: true,
          displayOptions: updated.displayOptions,
          createdAt: updated.createdAt,
        });
      }

      await wrappedShareModel.updateMany({
        where: { reportId: id, ownerId: userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      const rawToken = generateWrappedToken();
      const tokenHash = hashWrappedToken(rawToken);
      const created = await wrappedShareModel.create({
        data: {
          reportId: id,
          ownerId: userId,
          tokenHash,
          displayOptions,
          snapshot,
        },
      });

      return res.status(201).json({
        active: true,
        token: rawToken,
        displayOptions: created.displayOptions,
        createdAt: created.createdAt,
      });
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.delete(
  '/:id/wrapped-share',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const report = await prisma.report.findFirst({ where: { id, userId }, select: { id: true } });
      if (!report) {
        return res.status(404).json({ error: 'not_found', message: 'Report not found.' });
      }

      const wrappedShareModel = (prisma as any).wrappedShare;
      await wrappedShareModel.updateMany({
        where: { reportId: id, ownerId: userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      return res.status(200).json({ active: false, message: 'Wrapped link turned off.' });
    } catch (err) {
      next(err);
    }
  }
);

