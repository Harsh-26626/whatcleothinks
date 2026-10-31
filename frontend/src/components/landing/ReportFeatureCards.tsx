import React, { useRef, useState } from 'react';
import {
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import {
  MOTION_DURATIONS,
  MOTION_EASE,
  MOTION_SPRING,
  MOTION_VIEWPORT,
  Reveal,
  useCountUp,
  useHoverCapable,
} from '../../motion';
import { GrainOverlay } from '../GrainOverlay';
import { Sticker } from '../Sticker';

interface CardContext {
  active: boolean;
  replayKey: number;
}

interface ReportCardShellProps {
  bgClass: string;
  row: number;
  col: number;
  children: (ctx: CardContext) => React.ReactNode;
}

const ReportCardShell: React.FC<ReportCardShellProps> = ({
  bgClass,
  row,
  col,
  children,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: MOTION_VIEWPORT.amount });
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const [replayKey, setReplayKey] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const mouseX = useMotionValue(-200);
  const mouseY = useMotionValue(-200);
  const spotlight = useMotionTemplate`radial-gradient(240px circle at ${mouseX}px ${mouseY}px, rgba(255, 255, 255, 0.5), transparent 72%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover || shouldReduceMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleMouseEnter = () => {
    if (!canHover) return;
    setIsHovered(true);
    setReplayKey((k) => k + 1);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  const handleClick = () => {
    if (!shouldReduceMotion) {
      setReplayKey((k) => k + 1);
    }
  };

  const staggerDelay = shouldReduceMotion ? 0 : row * 0.16 + col * 0.08;

  return (
    <motion.div
      ref={ref}
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={MOTION_VIEWPORT}
      whileHover={
        canHover && !shouldReduceMotion
          ? {
              y: -6,
              scale: 1.01,
              boxShadow: '0 20px 38px -16px rgba(28, 26, 51, 0.18)',
            }
          : undefined
      }
      transition={{
        opacity: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE, delay: staggerDelay },
        y: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE, delay: isHovered ? 0 : staggerDelay },
        scale: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE },
        boxShadow: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE },
      }}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className={`relative overflow-hidden p-5 sm:p-6 ${bgClass} rounded-[20px] flex flex-col justify-between gap-4 cursor-pointer`}
    >
      {/* Subtle cursor-following spotlight */}
      {canHover && !shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{ background: spotlight }}
          animate={{ opacity: isHovered ? 1 : 0 }}
          transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
        />
      )}

      <div className="relative z-10 flex flex-col justify-between gap-4 h-full">
        {children({ active: inView, replayKey })}
      </div>
    </motion.div>
  );
};

/* 1. Daily heatmap mini-visual */
const MiniHeatmap: React.FC<CardContext> = ({ active, replayKey }) => {
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const [hoveredCell, setHoveredCell] = useState<{ col: number; row: number } | null>(null);

  return (
    <div
      className="grid grid-rows-3 grid-flow-col gap-1"
      onMouseLeave={() => setHoveredCell(null)}
    >
      {Array.from({ length: 27 }).map((_, i) => {
        const col = Math.floor(i / 3);
        const row = i % 3;
        const baseColor =
          i % 5 === 0
            ? '#3B5BDB'
            : i % 3 === 0
            ? '#94A8FF'
            : i % 2 === 0
            ? '#C9D3FF'
            : '#EEF1FF';

        let distScale = 1;
        let highlightOpacity = 1;
        if (canHover && !shouldReduceMotion && hoveredCell) {
          const dist = Math.hypot(col - hoveredCell.col, row - hoveredCell.row);
          if (dist === 0) {
            distScale = 1.2;
          } else if (dist <= 1.5) {
            distScale = 1.12;
          } else if (dist <= 2.5) {
            distScale = 1.05;
          } else {
            highlightOpacity = 0.72;
          }
        }

        return (
          <motion.div
            key={`${replayKey}-${i}`}
            onMouseEnter={() => canHover && setHoveredCell({ col, row })}
            className="w-3 sm:w-3.5 h-3 sm:h-3.5 rounded-[3px]"
            style={{ backgroundColor: baseColor }}
            initial={{ opacity: 0 }}
            animate={
              active
                ? {
                    opacity: hoveredCell ? highlightOpacity : 1,
                    scale: distScale,
                  }
                : { opacity: 0 }
            }
            transition={{
              opacity: {
                duration: MOTION_DURATIONS.fast,
                delay: shouldReduceMotion ? 0 : hoveredCell ? 0 : (col + row) * 0.025,
                ease: MOTION_EASE,
              },
              scale: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE },
            }}
          />
        );
      })}
    </div>
  );
};

/* 2. Who starts & replies faster mini-donut */
const MiniDonut: React.FC<CardContext> = ({ active, replayKey }) => {
  const shouldReduceMotion = useReducedMotion();
  const { value: youPct } = useCountUp(56, {
    duration: 0.75,
    active,
    replayKey,
  });
  const { value: themPct } = useCountUp(44, {
    duration: 0.75,
    active,
    replayKey,
  });

  return (
    <div className="flex items-center gap-3">
      <svg width="48" height="48" viewBox="0 0 48 48" className="rotate-[-90deg]">
        <circle cx="24" cy="24" r="16" fill="transparent" stroke="#F28C28" strokeWidth="8" />
        <motion.circle
          key={replayKey}
          cx="24"
          cy="24"
          r="16"
          fill="transparent"
          stroke="#3B5BDB"
          strokeWidth="8"
          strokeDasharray="100.5"
          initial={
            shouldReduceMotion
              ? { opacity: 0, strokeDashoffset: 44 }
              : { opacity: 1, strokeDashoffset: 100.5 }
          }
          animate={
            active
              ? { opacity: 1, strokeDashoffset: 44 }
              : { opacity: shouldReduceMotion ? 0 : 1, strokeDashoffset: shouldReduceMotion ? 44 : 100.5 }
          }
          transition={{
            duration: shouldReduceMotion ? MOTION_DURATIONS.base : 0.75,
            ease: MOTION_EASE,
          }}
        />
      </svg>
      <div className="text-xs font-semibold text-[#1C1A33] tabular-nums">
        <span className="text-[#3B5BDB]">You: {youPct}%</span> /{' '}
        <span className="text-[#F28C28]">Them: {themPct}%</span>
      </div>
    </div>
  );
};

/* 3. Late-night patterns mini-bars */
const MiniHourlyBars: React.FC<CardContext> = ({ active, replayKey }) => {
  const shouldReduceMotion = useReducedMotion();
  const heights = [12, 18, 30, 24, 45, 60, 80, 75, 40, 20];

  return (
    <div className="h-16 flex items-end gap-1.5 pb-1">
      {heights.map((h, i) => {
        const isCoral = i >= 6;
        const barHeightPx = (h / 80) * 44;

        return (
          <motion.div
            key={`${replayKey}-${i}`}
            className="w-2.5 sm:w-3 rounded-t origin-bottom"
            style={{
              height: `${barHeightPx}px`,
              backgroundColor: isCoral ? '#CF3A26' : '#CFC3FF',
            }}
            initial={shouldReduceMotion ? { opacity: 0, scaleY: 1 } : { opacity: 0, scaleY: 0 }}
            animate={
              active
                ? isCoral && !shouldReduceMotion
                  ? {
                      opacity: [0, 1, 0.72, 1],
                      scaleY: [0, 1, 1.08, 1],
                    }
                  : { opacity: 1, scaleY: 1 }
                : { opacity: 0, scaleY: shouldReduceMotion ? 1 : 0 }
            }
            transition={{
              duration: isCoral && !shouldReduceMotion ? 0.58 : MOTION_DURATIONS.base,
              delay: shouldReduceMotion ? 0 : i * 0.035,
              ease: MOTION_EASE,
            }}
          />
        );
      })}
    </div>
  );
};

/* 4. Month-by-month closeness mini-curve */
const MiniClosenessCurve: React.FC<CardContext> = ({ active, replayKey }) => {
  const shouldReduceMotion = useReducedMotion();
  const pathLength = 155;

  return (
    <svg viewBox="0 0 140 40" className="w-32 sm:w-36 h-10 overflow-visible">
      <motion.path
        key={`curve-${replayKey}`}
        d="M 5,28 Q 35,5 70,22 T 135,8"
        fill="none"
        stroke="#CF3A26"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={pathLength}
        initial={
          shouldReduceMotion
            ? { opacity: 0, strokeDashoffset: 0 }
            : { opacity: 1, strokeDashoffset: pathLength }
        }
        animate={
          active
            ? { opacity: 1, strokeDashoffset: 0 }
            : { opacity: shouldReduceMotion ? 0 : 1, strokeDashoffset: shouldReduceMotion ? 0 : pathLength }
        }
        transition={{
          duration: shouldReduceMotion ? MOTION_DURATIONS.base : 0.8,
          ease: MOTION_EASE,
        }}
      />
      <motion.circle
        key={`mid-${replayKey}`}
        cx="70"
        cy="22"
        r="3.5"
        fill="#FFFFFF"
        stroke="#CF3A26"
        strokeWidth="2.5"
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0 }}
        animate={active ? { opacity: 1, scale: 1 } : { opacity: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: MOTION_DURATIONS.base }
            : { ...MOTION_SPRING, delay: 0.36 }
        }
      />
      <motion.circle
        key={`end-${replayKey}`}
        cx="135"
        cy="8"
        r="3.5"
        fill="#FFFFFF"
        stroke="#CF3A26"
        strokeWidth="2.5"
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0 }}
        animate={active ? { opacity: 1, scale: 1 } : { opacity: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: MOTION_DURATIONS.base }
            : { ...MOTION_SPRING, delay: 0.68 }
        }
      />
    </svg>
  );
};

/* 5. Turning points mini-badge */
const MiniTurningPoint: React.FC<CardContext> = ({ active, replayKey }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="h-16 flex items-center gap-3">
      <Sticker seed="#1">
        <motion.div
          key={`badge-${replayKey}`}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45 }}
          animate={active ? { opacity: 1, scale: 1 } : { opacity: 0 }}
          transition={shouldReduceMotion ? { duration: MOTION_DURATIONS.base } : MOTION_SPRING}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#CF3A26] text-white flex items-center justify-center font-bold text-sm shrink-0"
        >
          #1
        </motion.div>
      </Sticker>
      <motion.div
        key={`label-${replayKey}`}
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
        animate={active ? { opacity: 1, x: 0 } : { opacity: 0 }}
        transition={{
          duration: MOTION_DURATIONS.base,
          ease: MOTION_EASE,
          delay: shouldReduceMotion ? 0 : 0.16,
        }}
        className="text-xs font-semibold text-[#1C1A33]"
      >
        Late night shift · Aug
      </motion.div>
    </div>
  );
};

/* 6. Cleo's written read mini quote bubbles */
const MiniQuotePair: React.FC<CardContext> = ({ active, replayKey }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="h-16 flex flex-col justify-center gap-1.5">
      <motion.div
        key={`q1-${replayKey}`}
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.94 }}
        animate={active ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0 }}
        transition={{
          duration: MOTION_DURATIONS.base,
          ease: MOTION_EASE,
        }}
        className="self-start bg-[#F1EDFF] px-2.5 py-1 rounded-t-lg rounded-br-lg text-xs font-medium text-[#1C1A33]"
      >
        &ldquo;Kal milte hain canteen me&rdquo;
      </motion.div>
      <motion.div
        key={`q2-${replayKey}`}
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.94 }}
        animate={active ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0 }}
        transition={{
          duration: MOTION_DURATIONS.base,
          ease: MOTION_EASE,
          delay: shouldReduceMotion ? 0 : 0.18,
        }}
        className="self-end bg-[#D6E2FF] px-2.5 py-1 rounded-t-lg rounded-bl-lg text-xs font-medium text-[#1C1A33]"
      >
        &ldquo;Done deal!&rdquo;
      </motion.div>
    </div>
  );
};

export const ReportFeatureCards: React.FC = () => {
  return (
    <section className="relative overflow-hidden w-full bg-[#DCEBFF] py-14 sm:py-20 md:py-24">
      <GrainOverlay />
      <div className="relative z-10 max-w-[1100px] mx-auto px-4 sm:px-6">
        <Reveal distance={20}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-8 sm:mb-12">
            <h2 className="text-[26px] sm:text-[32px] md:text-[36px] font-heading font-bold text-[#1C1A33]">
              What is in your report
            </h2>
            <span className="text-xs font-semibold text-[#5A5873] bg-white/80 px-3 py-1 rounded-full border border-[#1C1A33]/10">
              Hover or tap any card to replay ✨
            </span>
          </div>
        </Reveal>

        {/* 2x3 Grid of Flat Tinted Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Tile 1: White with Mini Heatmap */}
          <ReportCardShell bgClass="bg-white" row={0} col={0}>
            {(ctx) => (
              <>
                <div className="h-16 flex items-center">
                  <MiniHeatmap {...ctx} />
                </div>
                <div>
                  <h3 className="text-[19px] sm:text-[20px] font-heading font-bold text-[#1C1A33] mb-1">
                    Daily heatmap
                  </h3>
                  <p className="text-sm text-[#5A5873]">
                    Every 3am spam streak and every quiet week, mapped out.
                  </p>
                </div>
              </>
            )}
          </ReportCardShell>

          {/* Tile 2: Peach with Mini Donut */}
          <ReportCardShell bgClass="bg-[#FFE5D6]" row={0} col={1}>
            {(ctx) => (
              <>
                <div className="h-16 flex items-center">
                  <MiniDonut {...ctx} />
                </div>
                <div>
                  <h3 className="text-[19px] sm:text-[20px] font-heading font-bold text-[#1C1A33] mb-1">
                    Who starts & who replies faster
                  </h3>
                  <p className="text-sm text-[#5A5873]">
                    See who texts first, who carries the banter, and who replies faster.
                  </p>
                </div>
              </>
            )}
          </ReportCardShell>

          {/* Tile 3: Butter with Mini Hourly Bars */}
          <ReportCardShell bgClass="bg-[#FFF3C9]" row={0} col={2}>
            {(ctx) => (
              <>
                <MiniHourlyBars {...ctx} />
                <div>
                  <h3 className="text-[19px] sm:text-[20px] font-heading font-bold text-[#1C1A33] mb-1">
                    Late-night patterns
                  </h3>
                  <p className="text-sm text-[#5A5873]">
                    All the 10pm–4am overthinking hours, highlighted in coral.
                  </p>
                </div>
              </>
            )}
          </ReportCardShell>

          {/* Tile 4: Lilac with Mini Closeness Line */}
          <ReportCardShell bgClass="bg-[#E9E3FF]" row={1} col={0}>
            {(ctx) => (
              <>
                <div className="h-16 flex items-center">
                  <MiniClosenessCurve {...ctx} />
                </div>
                <div>
                  <h3 className="text-[19px] sm:text-[20px] font-heading font-bold text-[#1C1A33] mb-1">
                    Month-by-month closeness
                  </h3>
                  <p className="text-sm text-[#5A5873]">
                    Watch the warmth rise, dip, or pause across months.
                  </p>
                </div>
              </>
            )}
          </ReportCardShell>

          {/* Tile 5: Blush with Turning Point Marker */}
          <ReportCardShell bgClass="bg-[#FFE0E8]" row={1} col={1}>
            {(ctx) => (
              <>
                <MiniTurningPoint {...ctx} />
                <div>
                  <h3 className="text-[19px] sm:text-[20px] font-heading font-bold text-[#1C1A33] mb-1">
                    Turning points
                  </h3>
                  <p className="text-sm text-[#5A5873]">
                    Pinpoint the exact months when the vibe shifted.
                  </p>
                </div>
              </>
            )}
          </ReportCardShell>

          {/* Tile 6: White with Mini Bubble Pair */}
          <ReportCardShell bgClass="bg-white" row={1} col={2}>
            {(ctx) => (
              <>
                <MiniQuotePair {...ctx} />
                <div>
                  <h3 className="text-[19px] sm:text-[20px] font-heading font-bold text-[#1C1A33] mb-1">
                    Cleo's written read with quotes
                  </h3>
                  <p className="text-sm text-[#5A5873]">
                    An honest-but-kind read backed by exact quotes from your chat.
                  </p>
                </div>
              </>
            )}
          </ReportCardShell>
        </div>
      </div>
    </section>
  );
};
