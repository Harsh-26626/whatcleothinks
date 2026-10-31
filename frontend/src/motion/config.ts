import type { Transition } from 'motion/react';

/**
 * Shared motion design tokens for Cleo.
 * All UI animations stay <= 600ms (with chart path draws as the only exception).
 */
export const MOTION_DURATIONS = {
  fast: 0.15,
  base: 0.3,
  slow: 0.6,
  draw: 0.9,
} as const;

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const MOTION_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 28,
  mass: 0.85,
};

export const MOTION_VIEWPORT = {
  once: true,
  amount: 0.25,
} as const;

export const MOTION_TRANSITIONS: Record<'fast' | 'base' | 'slow', Transition> = {
  fast: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE },
  base: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE },
  slow: { duration: MOTION_DURATIONS.slow, ease: MOTION_EASE },
};
