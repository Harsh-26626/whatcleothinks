import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MOTION_EASE } from '../motion';

interface Particle {
  id: number;
  x: number;
  y: number;
  rotate: number;
  scale: number;
  delay: number;
  emoji?: string;
  color?: string;
}

const PARTICLES: Particle[] = [
  { id: 1, x: -92, y: -54, rotate: -22, scale: 1.05, delay: 0.0, emoji: '✨' },
  { id: 2, x: -58, y: -78, rotate: 16, scale: 0.95, delay: 0.04, color: '#CF3A26' },
  { id: 3, x: -24, y: -88, rotate: -12, scale: 1.0, delay: 0.02, emoji: '💬' },
  { id: 4, x: 18, y: -92, rotate: 20, scale: 0.9, delay: 0.05, color: '#3B5BDB' },
  { id: 5, x: 56, y: -76, rotate: 24, scale: 1.05, delay: 0.03, emoji: '💛' },
  { id: 6, x: 96, y: -50, rotate: -18, scale: 0.95, delay: 0.06, color: '#F28C28' },
  { id: 7, x: -115, y: -18, rotate: -30, scale: 0.85, delay: 0.05, color: '#8B7FD7' },
  { id: 8, x: 118, y: -20, rotate: 28, scale: 0.9, delay: 0.04, emoji: '🎉' },
  { id: 9, x: -72, y: -32, rotate: 12, scale: 0.8, delay: 0.07, color: '#CF3A26' },
  { id: 10, x: 74, y: -30, rotate: -14, scale: 0.85, delay: 0.06, color: '#1F7A4D' },
  { id: 11, x: 0, y: -102, rotate: 8, scale: 1.0, delay: 0.02, emoji: '✨' },
  { id: 12, x: -38, y: -62, rotate: -25, scale: 0.85, delay: 0.08, color: '#F28C28' },
];

/**
 * Small, <1.2s celebratory confetti & emoji burst shown once when a report finishes generating.
 * Respects `prefers-reduced-motion` and never blocks pointer events.
 */
export const CelebrationBurst: React.FC<{ active: boolean; onComplete?: () => void }> = ({
  active,
  onComplete,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(active);

  useEffect(() => {
    if (!active || shouldReduceMotion) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [active, shouldReduceMotion, onComplete]);

  if (shouldReduceMotion) return null;

  return (
    <AnimatePresence>
      {visible && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-28 z-50 flex justify-center overflow-visible"
        >
          <div className="relative w-0 h-0">
            {PARTICLES.map((p) => (
              <motion.span
                key={p.id}
                initial={{ opacity: 0, x: 0, y: 10, scale: 0.4, rotate: 0 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  x: p.x,
                  y: [10, p.y, p.y + 24],
                  scale: [0.4, p.scale, 0.75],
                  rotate: p.rotate,
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.95,
                  delay: p.delay,
                  ease: MOTION_EASE,
                }}
                className="absolute left-0 top-0 select-none"
              >
                {p.emoji ? (
                  <span className="text-lg sm:text-xl leading-none block">{p.emoji}</span>
                ) : (
                  <span
                    className="block w-2.5 h-2.5 rounded-[3px]"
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
