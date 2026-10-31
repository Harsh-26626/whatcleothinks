import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'motion/react';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_VIEWPORT } from './config';

/**
 * Returns true only on devices that support true pointer hover (`@media (hover: hover)`).
 * Prevents touch devices from getting stuck hover/tilt/spotlight states.
 */
export function useHoverCapable(): boolean {
  const [canHover, setCanHover] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(hover: hover)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(hover: hover)');
    const onChange = (e: MediaQueryListEvent) => setCanHover(e.matches);
    setCanHover(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return canHover;
}

export interface UseCountUpOptions {
  from?: number;
  duration?: number;
  delay?: number;
  active?: boolean;
  replayKey?: number;
}

/**
 * Counts a number up smoothly when the attached element enters the viewport
 * (or when `active` is true). Falls back immediately to `target` under reduced motion.
 */
export function useCountUp<T extends HTMLElement = HTMLDivElement>(
  target: number,
  options: UseCountUpOptions = {}
) {
  const {
    from = 0,
    duration = MOTION_DURATIONS.slow,
    delay = 0,
    active,
    replayKey = 0,
  } = options;

  const ref = useRef<T | null>(null);
  const inView = useInView(ref, { once: true, amount: MOTION_VIEWPORT.amount });
  const shouldReduceMotion = useReducedMotion();
  const isTriggered = active !== undefined ? active : inView;

  const [value, setValue] = useState<number>(() => (shouldReduceMotion ? target : from));

  useEffect(() => {
    if (shouldReduceMotion) {
      setValue(target);
      return;
    }
    if (!isTriggered) return;

    setValue(from);
    const controls = animate(from, target, {
      duration,
      delay,
      ease: MOTION_EASE,
      onUpdate: (latest) => setValue(Math.round(latest)),
    });

    return () => controls.stop();
  }, [from, target, duration, delay, isTriggered, replayKey, shouldReduceMotion]);

  return { ref, value, inView };
}

export interface UsePathDrawOptions {
  length: number;
  duration?: number;
  delay?: number;
  active?: boolean;
}

/**
 * Drives an SVG `stroke-dashoffset` draw-in animation when in view.
 * Falls back to fully drawn (opacity fade only) under `prefers-reduced-motion`.
 */
export function usePathDraw<T extends SVGElement = SVGPathElement>(
  options: UsePathDrawOptions
) {
  const {
    length,
    duration = MOTION_DURATIONS.draw,
    delay = 0,
    active,
  } = options;

  const ref = useRef<T | null>(null);
  const inView = useInView(ref, { once: true, amount: MOTION_VIEWPORT.amount });
  const shouldReduceMotion = useReducedMotion();
  const isTriggered = active !== undefined ? active : inView;

  const initial = shouldReduceMotion
    ? { opacity: 0, strokeDasharray: length, strokeDashoffset: 0 }
    : { opacity: 1, strokeDasharray: length, strokeDashoffset: length };

  const animateState = isTriggered
    ? { opacity: 1, strokeDasharray: length, strokeDashoffset: 0 }
    : initial;

  const transition = shouldReduceMotion
    ? { duration: MOTION_DURATIONS.base, ease: MOTION_EASE, delay }
    : { duration, ease: MOTION_EASE, delay };

  return {
    ref,
    inView,
    isTriggered,
    shouldReduceMotion,
    initial,
    animate: animateState,
    transition,
  };
}
