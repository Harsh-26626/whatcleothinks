import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { MOTION_DURATIONS, MOTION_EASE } from '../motion/config';

const SQUIGGLE_LENGTH = 290;

export const Squiggle: React.FC<{
  className?: string;
  animated?: boolean;
  delay?: number;
}> = ({ className = '', animated = true, delay = 0.45 }) => {
  const shouldReduceMotion = useReducedMotion();

  if (!animated) {
    return (
      <svg
        viewBox="0 0 280 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`w-full overflow-visible ${className}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M3 11C35 4 65 14 98 8C130 3 162 13 194 8C226 3 255 12 277 7"
          stroke="#CF3A26"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 280 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-full overflow-visible ${className}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <motion.path
        d="M3 11C35 4 65 14 98 8C130 3 162 13 194 8C226 3 255 12 277 7"
        stroke="#CF3A26"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={SQUIGGLE_LENGTH}
        initial={
          shouldReduceMotion
            ? { opacity: 0, strokeDashoffset: 0 }
            : { opacity: 1, strokeDashoffset: SQUIGGLE_LENGTH }
        }
        animate={
          shouldReduceMotion
            ? { opacity: 1, strokeDashoffset: 0 }
            : { opacity: 1, strokeDashoffset: 0 }
        }
        transition={{
          duration: shouldReduceMotion ? MOTION_DURATIONS.base : 0.55,
          ease: MOTION_EASE,
          delay: shouldReduceMotion ? 0.15 : delay,
        }}
      />
    </svg>
  );
};
