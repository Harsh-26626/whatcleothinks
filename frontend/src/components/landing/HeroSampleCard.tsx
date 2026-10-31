import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import {
  DEFAULT_HERO_MONTH,
  HERO_SAMPLE_MOMENTS,
  type HeroMonthKey,
} from '../../data/heroSampleMoments';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_SPRING } from '../../motion/config';
import { useHoverCapable } from '../../motion/hooks';
import { Sticker } from '../Sticker';
import { Burst, ToneIcon } from '../shared';

const LINE_PATH = 'M 30,42 L 90,18 L 150,56 L 210,32 L 270,24 L 330,12';
const LINE_LENGTH = 360;

type ChatStage = 'idle' | 'typing-in' | 'first-in' | 'typing-out' | 'both';

const TypingIndicator: React.FC<{ align: 'start' | 'end' }> = ({ align }) => (
  <motion.div
    initial={{ opacity: 0, y: 4, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, scale: 0.94 }}
    transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
    className={`${
      align === 'start'
        ? 'self-start bg-white border border-[#E7E5F0] bubble-in'
        : 'self-end bg-[#D6E2FF] bubble-out'
    } px-3.5 py-2.5 inline-flex items-center gap-1.5`}
    aria-label="Typing"
  >
    <span className="w-1.5 h-1.5 rounded-full bg-[#5A5873] typing-dot" />
    <span className="w-1.5 h-1.5 rounded-full bg-[#5A5873] typing-dot" />
    <span className="w-1.5 h-1.5 rounded-full bg-[#5A5873] typing-dot" />
  </motion.div>
);

export const HeroSampleCard: React.FC = () => {
  const cardRef = useRef<HTMLDivElement>(null);
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const [selectedMonth, setSelectedMonth] = useState<HeroMonthKey>(DEFAULT_HERO_MONTH);
  const [hoveredMonth, setHoveredMonth] = useState<HeroMonthKey | null>(null);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [monthBurstKey, setMonthBurstKey] = useState(0);
  const [chatStage, setChatStage] = useState<ChatStage>(() =>
    shouldReduceMotion ? 'both' : 'idle'
  );

  // Subtle 3D tilt following cursor on hover-capable desktops
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover || shouldReduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rotateY.set(nx * 7);
    rotateX.set(-ny * 6);
  };

  const handleMouseLeave = () => {
    setIsCardHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  // Initial choreographed bubble sequence (after card + chart enter), and replay on month click
  const isFirstMountRef = useRef(true);
  useEffect(() => {
    if (shouldReduceMotion) {
      setChatStage('both');
      return;
    }

    const baseOffset = isFirstMountRef.current ? 920 : 40;
    isFirstMountRef.current = false;

    setChatStage('idle');
    const t1 = window.setTimeout(() => setChatStage('typing-in'), baseOffset);
    const t2 = window.setTimeout(() => setChatStage('first-in'), baseOffset + 320);
    const t3 = window.setTimeout(() => setChatStage('typing-out'), baseOffset + 460);
    const t4 = window.setTimeout(() => setChatStage('both'), baseOffset + 780);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [selectedMonth, shouldReduceMotion]);

  const handleSelectMonth = (month: HeroMonthKey) => {
    setSelectedMonth(month);
    if (!shouldReduceMotion) {
      setMonthBurstKey((k) => k + 1);
    }
  };

  const activeMoment =
    HERO_SAMPLE_MOMENTS.find((m) => m.month === selectedMonth) || HERO_SAMPLE_MOMENTS[1];
  const tooltipMoment = hoveredMonth
    ? HERO_SAMPLE_MOMENTS.find((m) => m.month === hoveredMonth)
    : null;
  const isCalmMonth = activeMoment.score < 50;

  const showFirstBubble = chatStage === 'first-in' || chatStage === 'typing-out' || chatStage === 'both';
  const showSecondBubble = chatStage === 'both';

  return (
    <motion.div
      className="lg:col-span-5 w-full"
      initial={
        shouldReduceMotion
          ? { opacity: 0 }
          : { opacity: 0, x: 28, scale: 0.97 }
      }
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{
        duration: shouldReduceMotion ? MOTION_DURATIONS.base : MOTION_DURATIONS.slow,
        ease: MOTION_EASE,
        delay: 0.22,
      }}
      style={{ perspective: 1000 }}
    >
      {/* Slow ambient float (max ~6px, paused on hover or reduced motion) */}
      <motion.div
        animate={
          shouldReduceMotion || isCardHovered
            ? { y: 0 }
            : { y: [0, -5, 0] }
        }
        transition={
          shouldReduceMotion || isCardHovered
            ? { duration: MOTION_DURATIONS.base, ease: MOTION_EASE }
            : { duration: 5.5, repeat: Infinity, ease: 'easeInOut' }
        }
      >
        <motion.div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseEnter={() => canHover && setIsCardHovered(true)}
          onMouseLeave={handleMouseLeave}
          style={
            canHover && !shouldReduceMotion
              ? { rotateX, rotateY, transformStyle: 'preserve-3d' }
              : undefined
          }
          className="relative w-full bg-white border border-[#F5B8C8]/90 rounded-[22px] sm:rounded-[28px] p-4 sm:p-7 flex flex-col gap-4 sm:gap-5 shadow-[0_20px_48px_-24px_rgba(207,58,38,0.22)]"
        >
          <Burst triggerKey={monthBurstKey} kind="hearts" calm={isCalmMonth} />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#5A5873]">
              Sample report · Aarav & Meera
            </span>
            <Sticker seed="Romance">
              <span className="text-[11px] sm:text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FFE0E8] border border-[#F5B8C8] text-[#1C1A33]">
                Romance
              </span>
            </Sticker>
          </div>

          {/* Real Closeness Chart (Coral line, blush/lilac bars, Jul to Dec) */}
          <div className="w-full">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-[#1C1A33]">Closeness over time</div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF0F4] text-[#CF3A26] border border-[#F5B8C8]/70">
                Click a month ✨
              </span>
            </div>
            <div className="text-xs text-[#5A5873] mt-0.5">
              Scale from 0 to 100 based on replies and volume
            </div>

            <div className="w-full h-28 pt-2 relative">
              {/* Point hover tooltip */}
              <AnimatePresence>
                {tooltipMoment && canHover && (
                  <motion.div
                    key={tooltipMoment.month}
                    initial={{ opacity: 0, y: 4, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 2, scale: 0.95 }}
                    transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                    style={{
                      left: `${(tooltipMoment.x / 360) * 100}%`,
                      top: `${Math.max(0, ((tooltipMoment.y - 16) / 90) * 100)}%`,
                    }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-20 px-2.5 py-1 rounded-lg bg-[#1C1A33] text-white text-[11px] font-semibold whitespace-nowrap shadow-md"
                  >
                    {tooltipMoment.month} · {tooltipMoment.score}/100
                  </motion.div>
                )}
              </AnimatePresence>

              <svg viewBox="0 0 360 90" className="w-full h-full overflow-visible">
                {/* Baseline */}
                <line x1="10" y1="80" x2="350" y2="80" stroke="#E7E5F0" strokeWidth="1" />

                {/* Lilac volume bars growing sequentially */}
                {HERO_SAMPLE_MOMENTS.map((m, i) => {
                  const isSelected = m.month === selectedMonth;
                  return (
                    <motion.rect
                      key={`bar-${m.month}`}
                      x={m.x - 10}
                      y={80 - m.barHeight}
                      width={20}
                      height={m.barHeight}
                      rx={3}
                      fill={isSelected ? '#B8A6FF' : '#CFC3FF'}
                      style={{ transformOrigin: `${m.x}px 80px` }}
                      initial={shouldReduceMotion ? { opacity: 0, scaleY: 1 } : { opacity: 0, scaleY: 0 }}
                      animate={{ opacity: 1, scaleY: 1 }}
                      transition={{
                        duration: shouldReduceMotion ? MOTION_DURATIONS.base : 0.4,
                        ease: MOTION_EASE,
                        delay: shouldReduceMotion ? 0.2 : 0.42 + i * 0.055,
                      }}
                    />
                  );
                })}

                {/* Coral closeness line drawing left-to-right */}
                <motion.path
                  d={LINE_PATH}
                  fill="none"
                  stroke="#CF3A26"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={LINE_LENGTH}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 0, strokeDashoffset: 0 }
                      : { opacity: 1, strokeDashoffset: LINE_LENGTH }
                  }
                  animate={{ opacity: 1, strokeDashoffset: 0 }}
                  transition={{
                    duration: shouldReduceMotion ? MOTION_DURATIONS.base : 0.85,
                    ease: MOTION_EASE,
                    delay: shouldReduceMotion ? 0.2 : 0.52,
                  }}
                />

                {/* Interactive Points & Clickable Months */}
                {HERO_SAMPLE_MOMENTS.map((m, i) => {
                  const isSelected = m.month === selectedMonth;
                  const isHovered = m.month === hoveredMonth;
                  return (
                    <g
                      key={m.month}
                      role="button"
                      tabIndex={0}
                      aria-label={`Show sample chat from ${m.month} (score ${m.score} of 100)`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectMonth(m.month)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectMonth(m.month);
                        }
                      }}
                      onMouseEnter={() => canHover && setHoveredMonth(m.month)}
                      onMouseLeave={() => setHoveredMonth((prev) => (prev === m.month ? null : prev))}
                      className="cursor-pointer focus:outline-none"
                    >
                      {/* Generous invisible hit area for effortless click/hover */}
                      <circle cx={m.x} cy={m.y} r="16" fill="transparent" />
                      <rect x={m.x - 18} y="74" width="36" height="20" fill="transparent" />

                      {/* Active selection halo */}
                      {isSelected && (
                        <motion.circle
                          cx={m.x}
                          cy={m.y}
                          r={8}
                          fill="#CF3A26"
                          fillOpacity={0.14}
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={MOTION_SPRING}
                        />
                      )}

                      <motion.circle
                        cx={m.x}
                        cy={m.y}
                        r={isSelected || isHovered ? 4.5 : 3.5}
                        fill={isSelected ? '#CF3A26' : '#FFFFFF'}
                        stroke="#CF3A26"
                        strokeWidth="2.5"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          duration: MOTION_DURATIONS.fast,
                          delay: shouldReduceMotion ? 0.2 : 0.56 + i * 0.09,
                          ease: MOTION_EASE,
                        }}
                      />

                      <text
                        x={m.x}
                        y="89"
                        textAnchor="middle"
                        className={`text-[10px] transition-colors duration-150 ${
                          isSelected
                            ? 'fill-[#CF3A26] font-bold'
                            : isHovered
                            ? 'fill-[#1C1A33] font-semibold'
                            : 'fill-[#5A5873]'
                        }`}
                      >
                        {m.month}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Blush-Lilac Chat Panel with Date Chip, Cleo Take & 2 Interactive Bubbles */}
          <div className="bg-[#FFF2F6] border border-[#F5B8C8]/60 p-3.5 sm:p-4 rounded-[18px] sm:rounded-[20px] flex flex-col gap-2.5 min-h-[196px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMoment.month}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="bg-white px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[#5A5873] border border-[#E7E5F0]">
                  {activeMoment.dateChip}
                </span>
                <span className="inline-flex items-center gap-1 bg-white/90 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[#1C1A33] border border-[#F5B8C8]/70">
                  <ToneIcon tone={activeMoment.score} size={11} />
                  <span>{activeMoment.cleoNote}</span>
                </span>
              </motion.div>
            </AnimatePresence>

            <AnimatePresence mode="popLayout">
              {chatStage === 'typing-in' && <TypingIndicator key="typing-in" align="start" />}

              {showFirstBubble && (
                <motion.div
                  key={`in-${activeMoment.month}`}
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASE }}
                  className="self-start max-w-[90%] sm:max-w-[85%] bg-white border border-[#E7E5F0] bubble-in p-3 text-xs sm:text-sm text-[#1C1A33]"
                >
                  <span className="block text-[11px] font-bold text-[#F28C28] mb-0.5">
                    {activeMoment.incoming.sender}
                  </span>
                  {activeMoment.incoming.text}
                  <span className="block text-[10px] text-right text-[#5A5873] mt-1">
                    {activeMoment.incoming.time}
                  </span>
                </motion.div>
              )}

              {chatStage === 'typing-out' && <TypingIndicator key="typing-out" align="end" />}

              {showSecondBubble && (
                <motion.div
                  key={`out-${activeMoment.month}`}
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASE }}
                  className="self-end max-w-[90%] sm:max-w-[85%] bg-[#D6E2FF] bubble-out p-3 text-xs sm:text-sm text-[#1C1A33]"
                >
                  <span className="block text-[11px] font-bold text-[#3B5BDB] mb-0.5">
                    {activeMoment.outgoing.sender}
                  </span>
                  {activeMoment.outgoing.text}
                  <span className="block text-[10px] text-right text-[#5A5873] mt-1">
                    {activeMoment.outgoing.time}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};
