import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import {
  buildWrappedSnapshot,
  generateWrappedToken,
  hashWrappedToken,
} from '../src/wrappedSnapshot.js';

const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();

vi.mock('../src/prisma.js', () => ({
  prisma: {
    wrappedShare: {
      findUnique: (...args: any[]) => mockFindUnique(...args),
      update: (...args: any[]) => mockUpdate(...args),
    },
  },
}));

import { app } from '../src/app.js';

const SAMPLE_REPORT = {
  id: 'rep-123',
  userId: 'user-secret-id',
  email: 'private@example.com',
  chatType: 'romance',
  title: 'Chai, Silence, and Saying It Out Loud',
  participants: [
    { name: 'Kabir', isMe: true },
    { name: 'Ananya', isMe: false },
  ],
  dateRange: { start: '2026-02-14', end: '2026-10-05' },
  stats: {
    totalMessages: 581,
    shareOfVoice: { Kabir: 49, Ananya: 51 },
    initiationPct: { Kabir: 53, Ananya: 47 },
    lateNightPct: 49,
    hourly: Array.from({ length: 24 }, (_, i) => i + 1),
    recordDay: { date: '2026-07-16', count: 25 },
    longestStreakDays: 10,
    longestSilenceDays: 26,
    silences: [{ start: '2026-04-01', end: '2026-04-27', days: 26 }],
  },
  periods: [
    {
      label: 'May 2026',
      start: '2026-05-01',
      messages: 120,
      activityPerMonth: 120,
      tone: 55,
      silent: false,
      intense: false,
    },
    {
      label: 'Jul 2026',
      start: '2026-07-01',
      messages: 210,
      activityPerMonth: 210,
      tone: 84,
      silent: false,
      intense: false,
    },
    {
      label: 'Aug 2026',
      start: '2026-08-01',
      messages: 90,
      activityPerMonth: 90,
      tone: 40,
      silent: false,
      intense: true,
    },
  ],
  narrative: {
    thesis: 'Private central thesis that must never appear in Wrapped.',
    opening: { proof: 'Private opening', turn: 'Private turn', whyYoureHere: 'Private' },
    chapters: [{ title: 'Secret Chapter', paragraphs: ['Raw quote: "I was scared"'] }],
    turningPoints: [
      {
        date: '2026-08-12',
        label: 'Aug 2026',
        title: 'Negative Argument',
        note: 'This was a hard dip and must be excluded.',
      },
      {
        date: '2026-07-16',
        label: 'Jul 2026',
        title: 'Late-night honesty',
        note: 'Warm shift where you both opened up.',
      },
    ],
  },
};

describe('buildWrappedSnapshot strict whitelist', () => {
  it('includes only whitelisted fields and excludes thesis, quotes, silences, negative turning points, and account info', () => {
    const snap = buildWrappedSnapshot(SAMPLE_REPORT, {
      nameMode: 'report',
      includeNamesInPreview: true,
    });

    const allowedKeys = new Set([
      'id',
      'domain',
      'title',
      'dateRangeLabel',
      'participants',
      'totalMessages',
      'hourly',
      'lateNightPct',
      'recordDay',
      'longestStreakDays',
      'peakMonth',
      'bestMoment',
      'displayOptions',
    ]);

    for (const key of Object.keys(snap)) {
      expect(allowedKeys.has(key)).toBe(true);
    }

    const serialized = JSON.stringify(snap);
    expect(serialized).not.toContain('user-secret-id');
    expect(serialized).not.toContain('private@example.com');
    expect(serialized).not.toContain('Private central thesis');
    expect(serialized).not.toContain('Secret Chapter');
    expect(serialized).not.toContain('I was scared');
    expect(serialized).not.toContain('longestSilenceDays');
    expect(serialized).not.toContain('Negative Argument');

    expect(snap.peakMonth?.label).toBe('Jul 2026');
    expect(snap.bestMoment?.title).toBe('Late-night honesty');
  });

  it('masks participant names in generic mode', () => {
    const snap = buildWrappedSnapshot(SAMPLE_REPORT, {
      nameMode: 'generic',
      includeNamesInPreview: false,
    });
    expect(snap.title).toBe('Romance Wrapped');
    expect(snap.participants.map((p) => p.displayName)).toEqual(['Person A', 'Person B']);
  });
});

describe('GET /api/public/wrapped/:token security', () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
    mockUpdate.mockReset();
    mockUpdate.mockResolvedValue({});
  });

  it('returns identical 404 for invalid, revoked, and expired tokens with noindex/no-store/no-referrer headers', async () => {
    const rawToken = generateWrappedToken();
    const tokenHash = hashWrappedToken(rawToken);

    // 1. Unknown token
    mockFindUnique.mockResolvedValueOnce(null);
    const resUnknown = await request(app).get(`/api/public/wrapped/${rawToken}`);
    expect(resUnknown.status).toBe(404);
    expect(resUnknown.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(resUnknown.headers['cache-control']).toBe('no-store');
    expect(resUnknown.headers['referrer-policy']).toBe('no-referrer');

    // 2. Revoked token
    mockFindUnique.mockResolvedValueOnce({
      id: 'share-1',
      tokenHash,
      revokedAt: new Date('2026-12-01T00:00:00Z'),
      expiresAt: null,
      snapshot: {},
    });
    const resRevoked = await request(app).get(`/api/public/wrapped/${rawToken}`);
    expect(resRevoked.status).toBe(404);
    expect(resRevoked.body).toEqual(resUnknown.body);

    // 3. Expired token
    mockFindUnique.mockResolvedValueOnce({
      id: 'share-2',
      tokenHash,
      revokedAt: null,
      expiresAt: new Date('2020-01-01T00:00:00Z'),
      snapshot: {},
    });
    const resExpired = await request(app).get(`/api/public/wrapped/${rawToken}`);
    expect(resExpired.status).toBe(404);
    expect(resExpired.body).toEqual(resUnknown.body);
  });

  it('returns 200 with snapshot for an active share and increments viewCount', async () => {
    const rawToken = generateWrappedToken();
    const snap = buildWrappedSnapshot(SAMPLE_REPORT, {
      nameMode: 'first',
      includeNamesInPreview: true,
    });
    mockFindUnique.mockResolvedValueOnce({
      id: 'share-active',
      tokenHash: hashWrappedToken(rawToken),
      revokedAt: null,
      expiresAt: null,
      snapshot: snap,
    });

    const res = await request(app).get(`/api/public/wrapped/${rawToken}`);
    expect(res.status).toBe(200);
    expect(res.body.snapshot).toEqual(snap);
    expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });
});
