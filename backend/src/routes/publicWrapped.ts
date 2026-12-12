import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../prisma.js';
import { hashWrappedToken } from '../wrappedSnapshot.js';

export const publicWrappedRouter = Router();

export const publicWrappedLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'rate_limited',
    message: 'Too many requests. Please wait a moment and try again.',
  },
});

const GENERIC_404 = {
  error: 'not_found',
  message: 'This Wrapped link is not available.',
};

publicWrappedRouter.get(
  '/wrapped/:token',
  publicWrappedLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');

      const rawToken = typeof req.params.token === 'string' ? req.params.token.trim() : '';
      if (!rawToken || rawToken.length < 16 || rawToken.length > 128) {
        return res.status(404).json(GENERIC_404);
      }

      const tokenHash = hashWrappedToken(rawToken);
      const wrappedShareModel = (prisma as any).wrappedShare;
      const share = await wrappedShareModel.findUnique({
        where: { tokenHash },
      });

      if (!share || share.revokedAt) {
        return res.status(404).json(GENERIC_404);
      }

      if (share.expiresAt && new Date(share.expiresAt).getTime() <= Date.now()) {
        return res.status(404).json(GENERIC_404);
      }

      // Increment aggregate view count only; never log token or viewer identity
      await wrappedShareModel
        .update({
          where: { id: share.id },
          data: { viewCount: { increment: 1 } },
        })
        .catch(() => {});

      return res.status(200).json({ snapshot: share.snapshot });
    } catch (err) {
      next(err);
    }
  }
);
