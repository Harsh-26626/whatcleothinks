import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BurstKind } from '../../theme/domainThemes';
import { useDomainTheme } from '../../theme/DomainThemeProvider';
import { MOTION_EASE } from '../../motion';

interface BurstParticle {
  id: number;
  x: number;
  y: number;
  rotate: number;
  scale: number;
  delay: number;
  emoji?: string;
  color?: string;
}

const BURST_PRESETS: Record<BurstKind, BurstParticle[]> = {
  hearts: [
    { id: 1, x: -48, y: -38, rotate: -18, scale: 1.0, delay: 0, emoji: '💗' },
    { id: 2, x: -24, y: -56, rotate: 12, scale: 0.9, delay: 0.03, emoji: '✨' },
    { id: 3, x: 0, y: -62, rotate: -8, scale: 1.05, delay: 0.02, emoji: '💖' },
    { id: 4, x: 26, y: -54, rotate: 16, scale: 0.95, delay: 0.04, emoji: '✨' },
    { id: 5, x: 48, y: -36, rotate: 22, scale: 0.9, delay: 0.05, emoji: '💛' },
    { id: 6, x: -34, y: -22, rotate: -14, scale: 0.8, delay: 0.06, color: '#CF3A26' },
    { id: 7, x: 36, y: -20, rotate: 18, scale: 0.8, delay: 0.06, color: '#F28C28' },
  ],
  stars: [
    { id: 1, x: -46, y: -36, rotate: -20, scale: 1.0, delay: 0, emoji: '⭐' },
    { id: 2, x: -20, y: -56, rotate: 14, scale: 0.95, delay: 0.03, emoji: '✨' },
    { id: 3, x: 6, y: -62, rotate: -10, scale: 1.0, delay: 0.02, emoji: '🔥' },
    { id: 4, x: 30, y: -52, rotate: 18, scale: 0.9, delay: 0.04, emoji: '✨' },
    { id: 5, x: 48, y: -32, rotate: 24, scale: 0.95, delay: 0.05, emoji: '💛' },
    { id: 6, x: -32, y: -20, rotate: -12, scale: 0.8, delay: 0.05, color: '#3B5BDB' },
    { id: 7, x: 34, y: -18, rotate: 14, scale: 0.8, delay: 0.06, color: '#F28C28' },
  ],
  confetti: [
    { id: 1, x: -50, y: -38, rotate: -22, scale: 1.0, delay: 0, color: '#CF3A26' },
    { id: 2, x: -26, y: -56, rotate: 16, scale: 0.95, delay: 0.03, emoji: '🎉' },
    { id: 3, x: 0, y: -64, rotate: -10, scale: 0.95, delay: 0.02, color: '#3B5BDB' },
    { id: 4, x: 26, y: -54, rotate: 20, scale: 0.9, delay: 0.04, emoji: '✨' },
    { id: 5, x: 50, y: -36, rotate: 26, scale: 0.95, delay: 0.05, color: '#F28C28' },
    { id: 6, x: -36, y: -22, rotate: -16, scale: 0.85, delay: 0.06, color: '#8B7FD7' },
    { id: 7, x: 36, y: -20, rotate: 18, scale: 0.85, delay: 0.06, color: '#1F7A4D' },
  ],
  calm: [
    { id: 1, x: -24, y: -32, rotate: -8, scale: 0.9, delay: 0, emoji: '🌙' },
    { id: 2, x: 22, y: -34, rotate: 8, scale: 0.85, delay: 0.04, emoji: '✨' },
  ],
};

export interface BurstProps {
  /** Increment to trigger a new burst, or pass `active` boolean. */
  triggerKey?: number;
  active?: boolean;
  kind?: BurstKind;
  /** Calm mode forces subtle moon/sparkle (never hearts or confetti). */
  calm?: boolean;
  className?: string;
}

/**
 * Reusable domain-aware mini burst (< 1s).
 * Respects `prefers-reduced-motion`, is strictly `aria-hidden`, and never blocks clicks.
 */
export const Burst: React.FC<BurstProps> = ({
  triggerKey = 0,
  active,
  kind,
  calm = false,
  className = '',
}) => {
  const { theme, isCalm } = useDomainTheme();
  const shouldReduceMotion = useReducedMotion();
  const [burstId, setBurstId] = useState<number>(0);

  useEffect(() => {
    if (shouldReduceMotion) return;
    if (triggerKey > 0) {
      setBurstId(triggerKey);
      const t = window.setTimeout(() => setBurstId(0), 950);
      return () => window.clearTimeout(t);
    }
  }, [triggerKey, shouldReduceMotion]);

  useEffect(() => {
    if (shouldReduceMotion || active === undefined) return;
    if (active) {
      setBurstId((id) => id + 1);
      const t = window.setTimeout(() => setBurstId(0), 950);
      return () => window.clearTimeout(t);
    }
  }, [active, shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  const resolvedKind: BurstKind =
    calm || isCalm ? 'calm' : kind || theme.burstKind;
  const particles = BURST_PRESETS[resolvedKind] || BURST_PRESETS.stars;

  return (
    <AnimatePresence>
      {burstId > 0 && (
        <div
          key={burstId}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 flex justify-center overflow-visible z-40 no-print ${className}`}
        >
          <div className="relative w-0 h-0">
            {particles.map((p) => (
              <motion.span
                key={p.id}
                initial={{ opacity: 0, x: 0, y: 6, scale: 0.4, rotate: 0 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  x: p.x,
                  y: [6, p.y, p.y + 14],
                  scale: [0.4, p.scale, 0.75],
                  rotate: p.rotate,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.85, delay: p.delay, ease: MOTION_EASE }}
                className="absolute left-0 top-0 select-none"
              >
                {p.emoji ? (
                  <span className="text-base sm:text-lg leading-none block">{p.emoji}</span>
                ) : (
                  <span
                    className="block w-2 h-2 rounded-[2.5px]"
                    style={{ backgroundColor: p.color }}
                  />
                )}
              </motion.span>
            ))}
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};
