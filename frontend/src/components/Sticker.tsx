import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { MOTION_SPRING, useHoverCapable } from '../motion';

/**
 * Computes a deterministic, stable tilt angle in [-3, 3] degrees (avoiding 0)
 * from a string seed so badges always keep their signature sticker tilt.
 */
function getStableTilt(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const choices = [-3, -2.4, -1.8, -1.2, 1.2, 1.8, 2.4, 3];
  return choices[Math.abs(hash) % choices.length];
}

interface StickerProps {
  seed: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Playful badge wrapper: gives badges/chips a random-but-stable -3° to 3° tilt
 * that straightens and scales slightly on pointer hover.
 */
export const Sticker: React.FC<StickerProps> = ({ seed, children, className = '' }) => {
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const angle = shouldReduceMotion ? 0 : getStableTilt(seed);

  return (
    <motion.span
      initial={false}
      animate={{ rotate: angle, scale: 1 }}
      whileHover={
        canHover && !shouldReduceMotion
          ? { rotate: 0, scale: 1.06 }
          : undefined
      }
      transition={MOTION_SPRING}
      className={`inline-flex items-center shrink-0 ${className}`}
    >
      {children}
    </motion.span>
  );
};
