import { describe, it, expect } from 'vitest';
import { runJob } from '../src/jobs.js';
import { prisma } from '../src/prisma.js';

describe('Chunk 12 - PIPELINE_V2 flag toggle verification', () => {
  it('when PIPELINE_V2 is false, legacy pipeline processes report successfully without V2 errors', async () => {
    const prevFlag = process.env.PIPELINE_V2;
    process.env.PIPELINE_V2 = 'false';

    const user = await prisma.user.create({
      data: {
        email: `flag-off-${Date.now()}@example.com`,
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

    const dummyMessages = [
      {
        id: 1,
        sender: 'Aarav',
        text: 'Hey Meera',
        ts: new Date('2024-08-01T10:00:00Z'),
      },
      {
        id: 2,
        sender: 'Meera',
        text: 'Hey! How are you?',
        ts: new Date('2024-08-01T10:01:00Z'),
      },
      {
        id: 3,
        sender: 'Aarav',
        text: 'All good, kal milte hai?',
        ts: new Date('2024-08-01T10:02:00Z'),
      },
      {
        id: 4,
        sender: 'Meera',
        text: 'Haan sure! Canteen me.',
        ts: new Date('2024-08-01T10:03:00Z'),
      },
    ];

    try {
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

      expect(updated?.status).toBe('done');
      expect(updated?.stage).toBe('done');
      expect(updated?.narrative).toBeDefined();

      const narrative = updated?.narrative as any;
      expect(Array.isArray(narrative.intro)).toBe(true);
      expect(Array.isArray(narrative.sections)).toBe(true);
      expect(narrative.sections.length).toBeGreaterThan(0);
    } finally {
      process.env.PIPELINE_V2 = prevFlag;
      await prisma.report.delete({ where: { id: report.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
  }, 120000);
});
