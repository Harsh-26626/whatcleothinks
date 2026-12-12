import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Burst } from '../components/shared';
import { MOTION_SPRING } from '../motion';
import { stopsFor } from './stops';
import type { CountPhase } from './WrappedBackdrop';
import {
  accentForStage,
  landWord,
  stopWord,
  type WrappedDomain,
} from './wrappedCopy';

const IN_FORMAT = new Intl.NumberFormat('en-IN');

export interface MilestoneCountProps {
  final: number;
  domain: WrappedDomain;
  active: boolean;
  settled?: boolean;
  caption: string;
  /** Optional custom stops (e.g. shorter climbs for streak / busiest day / late-night %). */
  stopsOverride?: number[];
  /** Optional static lead word (used when reusing MilestoneCount for secondary stats). */
  leadOverride?: string;
  /** Optional unit suffix rendered next to the number (e.g. "%" or " days"). */
  suffix?: string;
  /** Whether to trigger celebratory burst on final landing. */
  withBurst?: boolean;
  /** Whether to render the backlit illuminated aura & text glow behind the number. */
  illuminated?: boolean;
  /** Optional callback when count sequence completes. */
  onComplete?: () => void;
  /** Optional callback reporting climb/hold/landed phase for scene-aware backdrop. */
  onPhaseChange?: (phase: CountPhase) => void;
}

export const MilestoneCount: React.FC<MilestoneCountProps> = ({
  final,
  domain,
  active,
  caption,
  stopsOverride,
  leadOverride,
  suffix = '',
  withBurst = true,
  illuminated = true,
  onComplete,
  onPhaseChange,
}) => {
  const shouldReduceMotion = useReducedMotion();

  const stops = useMemo(
    () => (stopsOverride !== undefined ? stopsOverride : stopsFor(final)),
    [final, stopsOverride]
  );

  const stageTargets = useMemo(() => [...stops, final], [stops, final]);
  const totalStages = stageTargets.length;

  const words = useMemo(() => {
    if (leadOverride) {
      return stageTargets.map(() => leadOverride);
    }
    return [...stops.map((s) => stopWord(domain, s)), landWord(domain, final)];
  }, [leadOverride, stageTargets, stops, domain, final]);

  const [displayValue, setDisplayValue] = useState<number>(() =>
    shouldReduceMotion ? final : 0
  );
  const [stageIdx, setStageIdx] = useState<number>(() =>
    shouldReduceMotion ? Math.max(0, totalStages - 1) : 0
  );
  const [landed, setLanded] = useState<boolean>(() => Boolean(shouldReduceMotion));
  const [burstKey, setBurstKey] = useState<number>(0);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayValue(final);
      setStageIdx(Math.max(0, totalStages - 1));
      setLanded(true);
      onPhaseChangeRef.current?.('landed');
      return;
    }

    if (!active) {
      setDisplayValue(0);
      setStageIdx(0);
      setLanded(false);
      onPhaseChangeRef.current?.('idle');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let timerId = 0;

    setDisplayValue(0);
    setStageIdx(0);
    setLanded(false);

    // Scale climb durations to stay under ~5s total while keeping holds >= 350ms
    const numHolds = Math.max(0, totalStages - 1);
    const holdMs = numHolds >= 4 ? 360 : 400;
    const rawClimbMs = numHolds >= 4 ? 500 : 600;
    const finalClimbMs = numHolds >= 4 ? 850 : 1000;

    const runStage = (idx: number, fromVal: number) => {
      if (cancelled) return;
      setStageIdx(idx);
      onPhaseChangeRef.current?.('climbing');
      const toVal = stageTargets[idx];
      const isLast = idx === totalStages - 1;
      const durationMs = isLast ? finalClimbMs : rawClimbMs;
      const start = performance.now();

      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = now - start;
        const t = Math.min(1, elapsed / durationMs);
        // Ease-out cubic for snappy Spotify-like rush into the round stop
        const eased = 1 - Math.pow(1 - t, 3);
        const cur = Math.round(fromVal + (toVal - fromVal) * eased);
        setDisplayValue(cur);

        if (t < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          setDisplayValue(toVal);
          if (!isLast) {
            onPhaseChangeRef.current?.('hold');
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              try {
                navigator.vibrate(10);
              } catch {
                // Ignore vibration restrictions
              }
            }
            timerId = window.setTimeout(() => {
              runStage(idx + 1, toVal);
            }, holdMs);
          } else {
            onPhaseChangeRef.current?.('landed');
            setLanded(true);
            if (withBurst) setBurstKey((k) => k + 1);
            onCompleteRef.current?.();
          }
        }
      };

      rafId = window.requestAnimationFrame(tick);
    };

    runStage(0, 0);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [active, shouldReduceMotion, final, stageTargets, totalStages, withBurst]);

  const currentAccent = accentForStage(domain, stageIdx, totalStages);
  const currentWord = words[Math.min(stageIdx, words.length - 1)] || '';
  const glowColor =
    domain === 'romance'
      ? 'rgba(255, 145, 130, 0.72)'
      : domain === 'friendship'
      ? 'rgba(255, 224, 115, 0.72)'
      : 'rgba(205, 192, 255, 0.72)';
  const softGlow =
    domain === 'romance'
      ? 'rgba(255, 195, 210, 0.42)'
      : domain === 'friendship'
      ? 'rgba(255, 243, 201, 0.42)'
      : 'rgba(220, 235, 255, 0.42)';

  return (
    <div className="relative flex flex-col items-center text-center px-4 max-w-[680px] mx-auto select-none">
      {withBurst && <Burst triggerKey={burstKey} className="-top-6" />}

      {/* Warm Backlit Diya Aura Behind Number */}
      {illuminated && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[440px] h-[180px] sm:h-[240px] rounded-full blur-2xl will-change-transform"
          style={{
            background: `radial-gradient(circle, ${glowColor} 0%, ${softGlow} 45%, transparent 75%)`,
          }}
          animate={
            shouldReduceMotion
              ? { opacity: 0.45, scale: 1 }
              : landed
              ? { opacity: [0.55, 0.85, 0.65], scale: [1, 1.08, 1.02] }
              : { opacity: 0.35 + (stageIdx / Math.max(1, totalStages)) * 0.3, scale: 0.96 }
          }
          transition={
            landed && !shouldReduceMotion
              ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
          }
        />
      )}

      {/* Lead Word */}
      <div className="relative z-10 h-9 sm:h-11 flex items-center justify-center mb-3 sm:mb-4">
        <AnimatePresence mode="wait">
          <motion.span
            key={currentWord}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{
              color: currentAccent,
              ...(illuminated ? { textShadow: `0 0 18px ${softGlow}` } : {}),
            }}
            className="font-heading font-bold text-xl sm:text-3xl tracking-tight"
          >
            {currentWord}
          </motion.span>
        </AnimatePresence>
      </div>

      {/* Giant Backlit Display Number */}
      <motion.div
        animate={
          landed && !shouldReduceMotion
            ? { scale: [1, 1.07, 1] }
            : { scale: 1 }
        }
        transition={MOTION_SPRING}
        style={{
          color: currentAccent,
          ...(illuminated
            ? {
                textShadow: landed
                  ? `0 0 22px ${glowColor}, 0 0 54px ${softGlow}, 0 0 90px ${softGlow}`
                  : `0 0 16px ${softGlow}, 0 0 36px ${softGlow}`,
              }
            : {}),
        }}
        className="relative z-10 font-heading font-bold text-[64px] xs:text-[76px] sm:text-[108px] md:text-[128px] leading-none tracking-tight tabular-nums"
      >
        {IN_FORMAT.format(displayValue)}
        {suffix}
      </motion.div>

      {/* Final Caption */}
      <motion.p
        initial={false}
        animate={{ opacity: landed ? 1 : 0.2, y: landed ? 0 : 6 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mt-5 sm:mt-7 text-base sm:text-xl font-medium text-white/95 max-w-[460px] leading-relaxed"
      >
        {caption}
      </motion.p>
    </div>
  );
};
