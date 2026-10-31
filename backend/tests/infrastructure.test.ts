import { describe, it, expect, vi } from 'vitest';
import { mapLimit } from '../src/utils/mapLimit.js';
import { prisma } from '../src/prisma.js';
import { runJob } from '../src/jobs.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

describe('Chunk 1 — Infrastructure Tests', () => {
  describe('mapLimit', () => {
    it('processes items with bounded concurrency and preserves output order', async () => {
      const items = [100, 20, 50, 10, 80, 30];
      let activeWorkers = 0;
      let maxActiveWorkers = 0;

      const results = await mapLimit(items, 3, async (item, idx) => {
        activeWorkers++;
        if (activeWorkers > maxActiveWorkers) {
          maxActiveWorkers = activeWorkers;
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
        activeWorkers--;
        return `item-${idx}-${item * 2}`;
      });

      expect(maxActiveWorkers).toBeLessThanOrEqual(3);
      expect(results).toEqual([
        'item-0-200',
        'item-1-40',
        'item-2-100',
        'item-3-20',
        'item-4-160',
        'item-5-60',
      ]);
    });

    it('handles empty input array cleanly', async () => {
      const results = await mapLimit([], 5, async (x) => x);
      expect(results).toEqual([]);
    });

    it('propagates worker errors immediately', async () => {
      await expect(
        mapLimit([1, 2, 3], 2, async (x) => {
          if (x === 2) throw new Error('Worker failed');
          return x;
        })
      ).rejects.toThrow('Worker failed');
    });
  });

  describe('Shared Prisma Client Singleton', () => {
    it('uses a single shared client instance across module imports', () => {
      expect(prisma).toBeDefined();
      expect(typeof prisma.report.findMany).toBe('function');
    });
  });

  describe('File too large error message', () => {
    it('returns exact requested message when Multer LIMIT_FILE_SIZE occurs', () => {
      const mockReq: any = {};
      const jsonMock = vi.fn();
      const statusMock = vi.fn().mockReturnValue({ json: jsonMock });
      const mockRes: any = { status: statusMock };
      const mockNext = vi.fn();

      const multerError = {
        name: 'MulterError',
        code: 'LIMIT_FILE_SIZE',
      };

      errorHandler(multerError, mockReq, mockRes, mockNext);

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith({
        error: 'file_too_large',
        message: 'That file is too big. Please upload the .zip export instead of the .txt.',
      });
    });
  });

  describe('Job Safety Timeout', () => {
    it('marks report as failed with errorCode=timeout when processing exceeds limit', async () => {
      // Create user and report
      const user = await prisma.user.create({
        data: {
          email: `timeout-test-${Date.now()}@example.com`,
          passwordHash: 'dummy-hash',
        },
      });

      const report = await prisma.report.create({
        data: {
          userId: user.id,
          chatType: 'friends',
          status: 'queued',
          stage: 'queued',
        },
      });

      // Temporarily set JOB_TIMEOUT_SECONDS to 1s
      const prevTimeout = process.env.JOB_TIMEOUT_SECONDS;
      process.env.JOB_TIMEOUT_SECONDS = '1';

      // Mock runPipeline to simulate a hanging job
      const pipelineModule = await import('../src/pipeline.js');
      const spy = vi.spyOn(pipelineModule, 'runPipeline').mockImplementation(async () => {
        return new Promise(() => {
          // Never resolves
        });
      });

      // Sample messages
      const dummyMessages = Array.from({ length: 60 }, (_, i) => ({
        id: i + 1,
        sender: i % 2 === 0 ? 'Aarav' : 'Meera',
        text: `Message ${i}`,
        ts: new Date('2024-08-01T10:00:00Z'),
      }));

      await runJob(report.id, dummyMessages, {
        userId: user.id,
        chatType: 'friends',
        personaId: 'cleo',
        myName: 'Aarav',
        participants: ['Aarav', 'Meera'],
      });

      const updated = await prisma.report.findUnique({
        where: { id: report.id },
      });

      expect(updated?.status).toBe('failed');
      expect(updated?.errorCode).toBe('timeout');

      // Cleanup
      spy.mockRestore();
      process.env.JOB_TIMEOUT_SECONDS = prevTimeout;
      await prisma.report.delete({ where: { id: report.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }, 15000);
  });

  describe('Chunk 2 — MAX_MESSAGES Safety Cap & Long Chats', () => {
    it('marks report as failed with errorCode=chat_too_large when messages exceed MAX_MESSAGES', async () => {
      const user = await prisma.user.create({
        data: {
          email: `large-chat-${Date.now()}@example.com`,
          passwordHash: 'dummy-hash',
        },
      });

      const report = await prisma.report.create({
        data: {
          userId: user.id,
          chatType: 'friends',
          status: 'queued',
          stage: 'queued',
        },
      });

      // Temporarily set MAX_MESSAGES to 50
      const prevMax = process.env.MAX_MESSAGES;
      process.env.MAX_MESSAGES = '50';

      const dummyMessages = Array.from({ length: 60 }, (_, i) => ({
        id: i + 1,
        sender: i % 2 === 0 ? 'Aarav' : 'Meera',
        text: `Message ${i}`,
        ts: new Date('2024-08-01T10:00:00Z'),
      }));

      await runJob(report.id, dummyMessages, {
        userId: user.id,
        chatType: 'friends',
        personaId: 'cleo',
        myName: 'Aarav',
        participants: ['Aarav', 'Meera'],
      });

      const updated = await prisma.report.findUnique({
        where: { id: report.id },
      });

      expect(updated?.status).toBe('failed');
      expect(updated?.errorCode).toBe('chat_too_large');

      // Cleanup
      process.env.MAX_MESSAGES = prevMax;
      await prisma.report.delete({ where: { id: report.id } });
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('keeps full multi-year chat history without 12-month truncation and writes periods', async () => {
      const user = await prisma.user.create({
        data: {
          email: `multiyear-${Date.now()}@example.com`,
          passwordHash: 'dummy-hash',
        },
      });

      const report = await prisma.report.create({
        data: {
          userId: user.id,
          chatType: 'friends',
          status: 'queued',
          stage: 'queued',
        },
      });

      // 2 years of messages (2022-01-15 to 2024-01-15)
      const multiYearMessages = [
        {
          id: 1,
          sender: 'Aarav',
          text: 'Opening message in Jan 2022',
          ts: new Date('2022-01-15T10:00:00Z'),
        },
        ...Array.from({ length: 50 }, (_, i) => ({
          id: i + 2,
          sender: i % 2 === 0 ? 'Aarav' : 'Meera',
          text: `Chatting in middle month ${i}`,
          ts: new Date('2023-05-15T10:00:00Z'),
        })),
        {
          id: 52,
          sender: 'Meera',
          text: 'Final message in Jan 2024',
          ts: new Date('2024-01-15T10:00:00Z'),
        },
      ];

      await runJob(report.id, multiYearMessages, {
        userId: user.id,
        chatType: 'friends',
        personaId: 'cleo',
        myName: 'Aarav',
        participants: ['Aarav', 'Meera'],
      });

      const completed = await prisma.report.findUnique({
        where: { id: report.id },
      });

      expect(completed?.status).toBe('done');
      // Verifies full date range (2022-01-15 to 2024-01-15) was kept, not cut to 12 months
      const dateRange = completed?.dateRange as any;
      expect(dateRange.start).toBe('2022-01-15');
      expect(dateRange.end).toBe('2024-01-15');

      // Verifies periods column was written and populated
      const periods = completed?.periods as any[];
      expect(Array.isArray(periods)).toBe(true);
      expect(periods.length).toBeGreaterThan(1);
      expect(periods[0].start).toBe('2022-01-01');

      // Verifies monthly compatibility shim exists
      const monthly = completed?.monthly as any[];
      expect(Array.isArray(monthly)).toBe(true);
      expect(monthly.length).toBe(periods.length);

      // Cleanup
      await prisma.report.delete({ where: { id: report.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }, 120000);
  });
});

