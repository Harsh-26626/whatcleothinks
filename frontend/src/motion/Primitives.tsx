import React from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_VIEWPORT } from './config';

export interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  /** Vertical rise in px (16–24px recommended). Ignored under reduced motion. */
  distance?: number;
  /** Animate immediately on mount (useful for above-the-fold hero elements). */
  immediate?: boolean;
}

/**
 * Scroll-reveal wrapper: fades in and rises 16-24px once when ~25% in view.
 * Falls back to a simple opacity fade when `prefers-reduced-motion` is active.
 */
export const Reveal: React.FC<RevealProps> = ({
  children,
  className,
  delay = 0,
  duration = MOTION_DURATIONS.base,
  distance = 20,
  immediate = false,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const yOffset = shouldReduceMotion ? 0 : distance;

  const initial = { opacity: 0, y: yOffset };
  const target = { opacity: 1, y: 0 };
  const transition = {
    duration: shouldReduceMotion ? MOTION_DURATIONS.base : duration,
    ease: MOTION_EASE,
    delay,
  };

  if (immediate) {
    return (
      <motion.div
        initial={initial}
        animate={target}
        transition={transition}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={initial}
      whileInView={target}
      viewport={MOTION_VIEWPORT}
      transition={transition}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export interface StaggerProps {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
  immediate?: boolean;
}

/**
 * Stagger container that coordinates child `<StaggerItem>` entrances
 * once when ~25% of the container enters the viewport.
 */
export const Stagger: React.FC<StaggerProps> = ({
  children,
  className,
  stagger = 0.08,
  delayChildren = 0,
  immediate = false,
}) => {
  const shouldReduceMotion = useReducedMotion();

  const variants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: shouldReduceMotion ? 0 : stagger,
        delayChildren: shouldReduceMotion ? 0 : delayChildren,
      },
    },
  };

  if (immediate) {
    return (
      <motion.div
        variants={variants}
        initial="hidden"
        animate="visible"
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={MOTION_VIEWPORT}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
  distance?: number;
  duration?: number;
}

export const StaggerItem: React.FC<StaggerItemProps> = ({
  children,
  className,
  distance = 20,
  duration = MOTION_DURATIONS.base,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const yOffset = shouldReduceMotion ? 0 : distance;

  const variants: Variants = {
    hidden: { opacity: 0, y: yOffset },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: shouldReduceMotion ? MOTION_DURATIONS.base : duration,
        ease: MOTION_EASE,
      },
    },
  };

  return (
    <motion.div variants={variants} className={className}>
      {children}
    </motion.div>
  );
};
