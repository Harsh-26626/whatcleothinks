import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, ChevronDown, Moon } from 'lucide-react';
import {
  MonthlyItem,
  Narrative,
  Period,
  SilenceGap,
  TurningPoint,
} from '../../types';
import { getStepSubtitle, normalizePeriods } from '../../utils/formatters';
import {
  MOTION_DURATIONS,
  MOTION_EASE,
  MOTION_SPRING,
  MOTION_VIEWPORT,
  useHoverCapable,
} from '../../motion';
import { GrainOverlay } from '../GrainOverlay';
import { Sticker } from '../Sticker';
import { AmbientLayer, DomainMotif, ToneIcon, useDomainTheme } from '../shared';

function computePolylineLength(pts: { x: number; y: number }[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return Math.max(1, Math.ceil(len));
}

interface AxisTick {
  primary: string;
  year: string | null;
}

function splitPeriodLabel(label: string): AxisTick {
  const trimmed = label.trim();
  const crossYear = trimmed.match(/^([A-Za-z]+)\s+(\d{4})\s*[-–]\s*([A-Za-z]+)\s+(\d{4})$/);
  if (crossYear) {
    return {
      primary: `${crossYear[1]}–${crossYear[3]}`,
      year: `'${crossYear[2].slice(2)}–'${crossYear[4].slice(2)}`,
    };
  }
  const sameYear = trimmed.match(/^([A-Za-z]+)\s*[-–]\s*([A-Za-z]+)\s+(\d{4})$/);
  if (sameYear) {
    return { primary: `${sameYear[1]}–${sameYear[2]}`, year: sameYear[3] };
  }
  const singleMonth = trimmed.match(/^([A-Za-z]+),?\s+(\d{4})$/);
  if (singleMonth) {
    return { primary: singleMonth[1], year: singleMonth[2] };
  }
  return { primary: trimmed, year: null };
}

interface MonthlyEvolutionProps {
  periods?: Period[];
  monthly?: MonthlyItem[];
  silences?: SilenceGap[];
  turningPoints: TurningPoint[];
  narrative?: Narrative;
}

interface NormalizedPoint {
  index: number;
  label: string;
  start: string;
  end: string;
  messages: number;
  activityPerMonth: number;
  tone: number | null;
  toneReason: string | null;
  mood: string;
  keyEvents?: string[];
  intense: boolean;
  silent: boolean;
  months: number;
  x: number;
  yTone: number | null;
  yActivity: number;
  isTurningPoint: boolean;
  turningPointIndex?: number;
  turningPointTitle?: string;
  turningPointNote?: string;
}

export const MonthlyEvolution: React.FC<MonthlyEvolutionProps> = ({
  periods,
  monthly,
  silences = [],
  turningPoints = [],
  narrative,
}) => {
  const { theme, isCalm } = useDomainTheme();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const [scrubberPoint, setScrubberPoint] = useState<NormalizedPoint | null>(null);
  const [pinnedPointIdx, setPinnedPointIdx] = useState<number | null>(null);
  const [hoveredTpIndex, setHoveredTpIndex] = useState<number | null>(null);
  const [openTpIndex, setOpenTpIndex] = useState<number | null>(null);
  const [hoveredSilenceIdx, setHoveredSilenceIdx] = useState<number | null>(null);

  // Legend series toggles
  const [showTone, setShowTone] = useState(true);
  const [showActivity, setShowActivity] = useState(true);
  const [showSilences, setShowSilences] = useState(true);

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInView = useInView(chartContainerRef, { once: true, amount: 0.25 });
  const timelineRef = useRef<HTMLDivElement>(null);
  const tpCardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const { scrollYProgress: timelineProgress } = useScroll({
    target: timelineRef,
    offset: ['start 80%', 'end 65%'],
  });

  // 1. Normalize data from either V2 periods or V1 monthly items
  const rawPoints = useMemo(() => {
    return normalizePeriods(periods, monthly);
  }, [periods, monthly]);

  if (rawPoints.length === 0) return null;

  const stepMonths = rawPoints[0]?.months || 1;
  const stepSubtitle = getStepSubtitle(stepMonths);

  // Compact SVG geometry — eliminates dead space above legend
  const paddingLeft = 48;
  const paddingRight = 48;
  const paddingTop = 36;
  const paddingBottom = 38;
  const minPointGap = 86;
  const plotWidth = Math.max(696, Math.min(1680, Math.max(0, rawPoints.length - 1) * minPointGap));
  const width = paddingLeft + paddingRight + plotWidth;
  const height = 236;
  const plotHeight = height - paddingTop - paddingBottom;
  const minRenderWidth = Math.max(540, Math.min(1560, rawPoints.length * 76));
  const labelStep = rawPoints.length > 18 ? Math.ceil(rawPoints.length / 15) : 1;

  const maxActivity = Math.max(10, ...rawPoints.map((p) => p.activityPerMonth));

  const points: NormalizedPoint[] = rawPoints.map((item, idx) => {
    const x =
      rawPoints.length === 1
        ? paddingLeft + plotWidth / 2
        : paddingLeft + (idx / (rawPoints.length - 1)) * plotWidth;

    const yActivity = paddingTop + (1 - item.activityPerMonth / maxActivity) * plotHeight;
    const yTone =
      item.tone !== null ? paddingTop + (1 - item.tone / 100) * plotHeight : null;

    const tpIndex = turningPoints.findIndex((tp) => {
      const tpDate = tp.date || tp.month;
      if (!tpDate) return false;
      return tpDate.startsWith(item.start.slice(0, 7)) || item.label.includes(tpDate);
    });

    const isTurningPoint = tpIndex !== -1;
    const tp = isTurningPoint ? turningPoints[tpIndex] : undefined;
    const matchedPeriod = periods?.[idx];

    return {
      ...item,
      keyEvents: matchedPeriod?.keyEvents,
      x,
      yTone,
      yActivity,
      isTurningPoint,
      turningPointIndex: isTurningPoint ? tpIndex + 1 : undefined,
      turningPointTitle: tp?.title,
      turningPointNote: tp?.note,
    };
  });

  // Tone disjoint segments
  const toneSegments: { x: number; y: number; point: NormalizedPoint }[][] = [];
  let currentToneSeg: { x: number; y: number; point: NormalizedPoint }[] = [];

  points.forEach((p) => {
    if (p.tone !== null && p.yTone !== null) {
      currentToneSeg.push({ x: p.x, y: p.yTone, point: p });
    } else {
      if (currentToneSeg.length > 0) {
        toneSegments.push(currentToneSeg);
        currentToneSeg = [];
      }
    }
  });
  if (currentToneSeg.length > 0) {
    toneSegments.push(currentToneSeg);
  }

  const activityPath = points.reduce((acc, p, i) => {
    return i === 0 ? `M ${p.x},${p.yActivity}` : `${acc} L ${p.x},${p.yActivity}`;
  }, '');

  const activityAreaPath = `${activityPath} L ${points[points.length - 1].x},${
    height - paddingBottom
  } L ${points[0].x},${height - paddingBottom} Z`;

  // Silence markers
  const timelineStart = new Date(points[0].start).getTime();
  const timelineEnd = new Date(points[points.length - 1].end).getTime();
  const totalDuration = Math.max(1, timelineEnd - timelineStart);

  const silenceMarkers = silences
    .map((s) => {
      const sStart = new Date(s.start).getTime();
      const sEnd = new Date(s.end).getTime();
      const sMid = (sStart + sEnd) / 2;
      const frac = Math.max(0, Math.min(1, (sMid - timelineStart) / totalDuration));
      const x = paddingLeft + frac * plotWidth;
      return { ...s, x };
    })
    .filter((s) => s.days >= 7);

  const activeScrubber =
    pinnedPointIdx !== null
      ? points[pinnedPointIdx] || null
      : scrubberPoint;

  const handleSvgPointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!canHover || pinnedPointIdx !== null) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * width;

    let nearest = points[0];
    let minDist = Infinity;
    for (const pt of points) {
      const d = Math.abs(pt.x - svgX);
      if (d < minDist) {
        minDist = d;
        nearest = pt;
      }
    }
    setScrubberPoint(nearest);
  };

  const scrollToTurningPoint = (tpNum: number) => {
    setOpenTpIndex(tpNum);
    setHoveredTpIndex(tpNum);
    const el = tpCardRefs.current[tpNum];
    if (el) {
      el.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  };

  // Match stored report quote/context for a turning point (strictly from existing stored report data)
  const getTurningPointDetails = (tp: TurningPoint) => {
    const tpDate = tp.date || tp.month || '';
    const tpMonth = tpDate.slice(0, 7);
    const matchedPoint = points.find(
      (pt) => pt.start.slice(0, 7) === tpMonth || (tp.label && pt.label === tp.label)
    );

    let storedQuote = null;
    if (narrative?.chapters) {
      for (const ch of narrative.chapters) {
        for (const ex of ch.exchanges || []) {
          if (ex.date?.slice(0, 7) === tpMonth && ex.messages?.length > 0) {
            storedQuote = ex.messages[0];
            break;
          }
        }
        if (storedQuote) break;
      }
    }
    if (!storedQuote && narrative?.patterns) {
      for (const pat of narrative.patterns) {
        const hit = pat.evidence?.find((q) => q.ts?.slice(0, 7) === tpMonth);
        if (hit) {
          storedQuote = hit;
          break;
        }
      }
    }

    return { matchedPoint, storedQuote };
  };

  // Vibe journey summary across scored periods
  const scoredTones = points.filter((p) => typeof p.tone === 'number') as (NormalizedPoint & { tone: number })[];
  const startTone = scoredTones[0]?.tone ?? null;
  const endTone = scoredTones[scoredTones.length - 1]?.tone ?? null;
  const peakPoint =
    scoredTones.length > 0
      ? scoredTones.reduce((best, cur) => (cur.tone > best.tone ? cur : best), scoredTones[0])
      : null;

  return (
    <section
      id="over-time"
      style={{ scrollMarginTop: 'calc(var(--header-height) + 4rem)' }}
      className="p-5 sm:p-8 bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] flex flex-col gap-4 sm:gap-5"
    >
      {/* Domain-Tinted Over Time Header */}
      <div
        style={{ backgroundColor: theme.accentSoft, borderColor: theme.tintBorder }}
        className="relative overflow-hidden rounded-[18px] sm:rounded-[20px] border p-4 sm:p-5"
      >
        <GrainOverlay />
        <AmbientLayer variant="subtle" calm={isCalm} />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              style={{ backgroundColor: theme.tint }}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 border border-[#1C1A33]/10"
            >
              <DomainMotif calm={isCalm} size={15} />
            </span>
            <h2 className="font-heading font-bold text-[22px] sm:text-[30px] text-[#1C1A33] tracking-tight leading-tight">
              Activity and tone over time
            </h2>
          </div>
          <span
            style={{ backgroundColor: theme.tint, borderColor: theme.tintBorder }}
            className="text-xs font-semibold px-3 py-1 text-[#1C1A33] rounded-full border"
          >
            {stepSubtitle}
          </span>
        </div>
        <p className="relative z-10 text-xs sm:text-base text-[#5A5873] mt-1.5 sm:pl-[42px]">
          {theme.microcopy.overTimeIntro}
        </p>

        {/* Vibe Journey Summary Pills */}
        {startTone !== null && peakPoint && endTone !== null && (
          <div className="relative z-10 flex flex-wrap items-center gap-2 mt-3 sm:pl-[42px]">
            <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#E7E5F0] text-[11px] font-semibold text-[#1C1A33]">
              Start: Tone {startTone}
            </span>
            <span className="text-xs text-[#5A5873]" aria-hidden="true">→</span>
            <span
              style={{ backgroundColor: theme.tint, borderColor: theme.tintBorder }}
              className="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold text-[#1C1A33] inline-flex items-center gap-1"
            >
              <ToneIcon tone={peakPoint.tone} size={11} />
              Peak: {peakPoint.tone} ({peakPoint.label})
            </span>
            <span className="text-xs text-[#5A5873]" aria-hidden="true">→</span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#E7E5F0] text-[11px] font-semibold text-[#1C1A33]">
              Latest: Tone {endTone}
            </span>
          </div>
        )}
      </div>

      {/* Scroll Hint */}
      {(points.length > 5 || minRenderWidth > 940) && (
        <div
          className={`${
            minRenderWidth > 940 ? 'flex' : 'flex sm:hidden'
          } items-center justify-between text-[11px] font-semibold text-[#5A5873] -mb-1`}
        >
          <span>Timeline ({points.length} periods)</span>
          <span className="text-[#CF3A26]">Swipe across timeline →</span>
        </div>
      )}

      {/* SVG Chart Panel with Hover Scrubber & Touch Pinning */}
      <div
        ref={chartContainerRef}
        className="w-full relative overflow-x-auto touch-scroll pt-2 pb-1"
      >
        {/* Floating Scrubber Tooltip */}
        <AnimatePresence>
          {activeScrubber && (
            <motion.div
              key={activeScrubber.index}
              initial={{ opacity: 0, y: 4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 2, scale: 0.96 }}
              transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
              style={{
                left: `clamp(72px, ${(activeScrubber.x / width) * 100}%, calc(100% - 72px))`,
                top: 2,
              }}
              className="pointer-events-none absolute -translate-x-1/2 z-20 px-3 py-1.5 rounded-xl bg-[#1C1A33] text-white text-[11px] font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap"
            >
              <ToneIcon
                tone={activeScrubber.tone}
                intense={activeScrubber.intense}
                silent={activeScrubber.silent}
                size={12}
              />
              <span>{activeScrubber.label}</span>
              <span className="text-white/50">·</span>
              <span className="text-[#FFE0E8]">
                Tone {activeScrubber.tone !== null ? `${activeScrubber.tone}/100` : 'Gap'}
              </span>
              <span className="text-white/50">·</span>
              <span className="text-[#DCEBFF]">
                {activeScrubber.activityPerMonth.toLocaleString()} msgs/mo
              </span>
              {activeScrubber.mood && (
                <>
                  <span className="text-white/50 hidden sm:inline">·</span>
                  <span className="text-white/80 hidden sm:inline">{activeScrubber.mood}</span>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <svg
          viewBox={`0 0 ${width} ${height + 14}`}
          style={{ minWidth: `${minRenderWidth}px` }}
          onMouseMove={handleSvgPointerMove}
          onMouseLeave={() => {
            if (pinnedPointIdx === null) setScrubberPoint(null);
            setHoveredSilenceIdx(null);
          }}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Baseline horizontal grid lines */}
          <line
            x1={paddingLeft}
            y1={height - paddingBottom}
            x2={width - paddingRight}
            y2={height - paddingBottom}
            stroke="#E7E5F0"
            strokeWidth="1.5"
          />
          <line
            x1={paddingLeft}
            y1={paddingTop + plotHeight * 0.5}
            x2={width - paddingRight}
            y2={paddingTop + plotHeight * 0.5}
            stroke="#F1EDFF"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <line
            x1={paddingLeft}
            y1={paddingTop}
            x2={width - paddingRight}
            y2={paddingTop}
            stroke="#F1EDFF"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* Vertical Hover/Pinned Scrubber Guide Line */}
          {activeScrubber && (
            <line
              x1={activeScrubber.x}
              y1={paddingTop - 6}
              x2={activeScrubber.x}
              y2={height - paddingBottom}
              stroke="#1C1A33"
              strokeOpacity="0.28"
              strokeWidth="1.25"
              strokeDasharray="3 3"
            />
          )}

          {/* 1. Subtle shaded bands for INTENSE periods */}
          {showTone &&
            points
              .filter((p) => p.intense)
              .map((p) => {
                const bandWidth = Math.min(56, plotWidth / Math.max(1, points.length));
                return (
                  <g key={`intense-${p.index}`}>
                    <rect
                      x={p.x - bandWidth / 2}
                      y={paddingTop}
                      width={bandWidth}
                      height={plotHeight}
                      fill="#CF3A26"
                      fillOpacity="0.08"
                      rx={6}
                    />
                    <rect
                      x={p.x - 24}
                      y={paddingTop - 18}
                      width={48}
                      height={15}
                      rx={7.5}
                      fill="#FFE0E8"
                      stroke="#CF3A26"
                      strokeWidth="1"
                    />
                    <text
                      x={p.x}
                      y={paddingTop - 7.5}
                      textAnchor="middle"
                      fill="#CF3A26"
                      fontSize="8.5"
                      fontWeight="bold"
                      letterSpacing="0.5"
                    >
                      INTENSE
                    </text>
                  </g>
                );
              })}

          {/* 2. Silence Markers (calm styling + moon tooltip) */}
          {showSilences &&
            silenceMarkers.map((s, idx) => {
              const isSilenceHovered = hoveredSilenceIdx === idx;
              return (
                <g
                  key={`silence-${idx}`}
                  className="cursor-pointer"
                  onMouseEnter={() => canHover && setHoveredSilenceIdx(idx)}
                  onMouseLeave={() => setHoveredSilenceIdx((prev) => (prev === idx ? null : prev))}
                  onClick={() => setHoveredSilenceIdx((prev) => (prev === idx ? null : idx))}
                >
                  <line
                    x1={s.x}
                    y1={paddingTop + 4}
                    x2={s.x}
                    y2={height - paddingBottom}
                    stroke="#8B7FD7"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                    opacity="0.75"
                  />
                  <rect
                    x={s.x - 22}
                    y={paddingTop + 10}
                    width={44}
                    height={17}
                    rx={8.5}
                    fill="#F1EDFF"
                    stroke="#8B7FD7"
                    strokeWidth="1"
                  />
                  <text
                    x={s.x}
                    y={paddingTop + 21.5}
                    textAnchor="middle"
                    fill="#5A5873"
                    fontSize="8.5"
                    fontWeight="bold"
                  >
                    ☾ {s.days}d
                  </text>

                  {isSilenceHovered && (
                    <g>
                      <rect
                        x={s.x - 54}
                        y={paddingTop + 31}
                        width={108}
                        height={22}
                        rx={8}
                        fill="#1C1A33"
                      />
                      <text
                        x={s.x}
                        y={paddingTop + 45}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="9.5"
                        fontWeight="600"
                      >
                        ☾ {s.days} days quiet
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

          {/* 3. Activity Series (Toggleable) */}
          <motion.g
            animate={{ opacity: showActivity ? 1 : 0 }}
            transition={{ duration: MOTION_DURATIONS.fast }}
            style={{ pointerEvents: showActivity ? 'auto' : 'none' }}
          >
            <motion.path
              d={activityAreaPath}
              fill="#3B5BDB"
              fillOpacity="0.05"
              initial={{ opacity: 0 }}
              animate={chartInView ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: MOTION_DURATIONS.base, delay: shouldReduceMotion ? 0 : 0.3 }}
            />
            <motion.path
              d={activityPath}
              fill="none"
              stroke="#3B5BDB"
              strokeWidth="2"
              strokeDasharray="3 3"
              strokeLinecap="round"
              initial={{ opacity: 0 }}
              animate={chartInView ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: MOTION_DURATIONS.slow, ease: MOTION_EASE }}
            />
          </motion.g>

          {/* 4. Tone Series (Toggleable, draws in on first view) */}
          <motion.g
            animate={{ opacity: showTone ? 1 : 0 }}
            transition={{ duration: MOTION_DURATIONS.fast }}
            style={{ pointerEvents: showTone ? 'auto' : 'none' }}
          >
            {toneSegments.map((seg, sIdx) => {
              if (seg.length === 1) return null;
              const segPath = seg.reduce((acc, p, i) => {
                return i === 0 ? `M ${p.x},${p.y}` : `${acc} L ${p.x},${p.y}`;
              }, '');
              const segLen = computePolylineLength(seg);
              return (
                <motion.path
                  key={`tone-seg-${sIdx}`}
                  d={segPath}
                  fill="none"
                  stroke="#CF3A26"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={segLen}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 0, strokeDashoffset: 0 }
                      : { opacity: 1, strokeDashoffset: segLen }
                  }
                  animate={
                    chartInView
                      ? { opacity: 1, strokeDashoffset: 0 }
                      : shouldReduceMotion
                      ? { opacity: 0, strokeDashoffset: 0 }
                      : { opacity: 1, strokeDashoffset: segLen }
                  }
                  transition={{
                    duration: shouldReduceMotion ? MOTION_DURATIONS.base : MOTION_DURATIONS.draw,
                    delay: shouldReduceMotion ? 0 : sIdx * 0.12,
                    ease: MOTION_EASE,
                  }}
                />
              );
            })}
          </motion.g>

          {/* 5. Points, #1-#4 Turning Point Pins & X-Axis Labels */}
          {points.map((p) => {
            const hasToneGap = p.tone === null;
            const isTpHighlighted =
              p.isTurningPoint && p.turningPointIndex !== undefined && hoveredTpIndex === p.turningPointIndex;
            const isPinned = pinnedPointIdx === p.index;

            return (
              <g
                key={`pt-${p.index}`}
                className="cursor-pointer group"
                onClick={() => {
                  if (p.isTurningPoint && p.turningPointIndex !== undefined) {
                    scrollToTurningPoint(p.turningPointIndex);
                  } else {
                    setPinnedPointIdx((prev) => (prev === p.index ? null : p.index));
                  }
                }}
                onMouseEnter={() => {
                  if (canHover) {
                    setScrubberPoint(p);
                    if (p.isTurningPoint && p.turningPointIndex !== undefined) {
                      setHoveredTpIndex(p.turningPointIndex);
                    }
                  }
                }}
                onMouseLeave={() => {
                  if (p.isTurningPoint && hoveredTpIndex === p.turningPointIndex) {
                    setHoveredTpIndex(null);
                  }
                }}
              >
                {/* Invisible hit column for reliable tap/hover */}
                <rect x={p.x - 18} y={paddingTop} width="36" height={plotHeight} fill="transparent" />

                {/* Activity point dot */}
                {showActivity && (
                  <circle
                    cx={p.x}
                    cy={p.yActivity}
                    r={isPinned || activeScrubber?.index === p.index ? 4.5 : 3}
                    fill="#3B5BDB"
                  />
                )}

                {/* Tone Point or Gap Indicator */}
                {showTone &&
                  (!hasToneGap && p.yTone !== null ? (
                    p.isTurningPoint ? (
                      <motion.g
                        animate={
                          isTpHighlighted && !shouldReduceMotion
                            ? { scale: 1.18 }
                            : { scale: 1 }
                        }
                        style={{ transformOrigin: `${p.x}px ${p.yTone}px` }}
                        transition={MOTION_SPRING}
                      >
                        {isTpHighlighted && (
                          <circle cx={p.x} cy={p.yTone} r={18} fill="#CF3A26" fillOpacity={0.18} />
                        )}
                        <circle
                          cx={p.x}
                          cy={p.yTone}
                          r={13}
                          fill="#CF3A26"
                          stroke="#FFFFFF"
                          strokeWidth={2.5}
                        />
                        <text
                          x={p.x}
                          y={p.yTone + 4.5}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="11"
                          fontWeight="bold"
                          className="font-sans select-none"
                        >
                          #{p.turningPointIndex}
                        </text>
                      </motion.g>
                    ) : (
                      <circle
                        cx={p.x}
                        cy={p.yTone}
                        r={isPinned || activeScrubber?.index === p.index ? 5.5 : 4.5}
                        fill="#FFFFFF"
                        stroke="#CF3A26"
                        strokeWidth={2.5}
                      />
                    )
                  ) : (
                    <circle
                      cx={p.x}
                      cy={height - paddingBottom}
                      r={3.5}
                      fill="#F6F6F4"
                      stroke="#A5A3B8"
                      strokeWidth={1.5}
                      strokeDasharray="2 2"
                    />
                  ))}

                {/* Compact two-line X-axis Tick Label */}
                {(() => {
                  const total = points.length;
                  const isTickVisible =
                    labelStep === 1 ||
                    p.index === 0 ||
                    p.index === total - 1 ||
                    (p.index % labelStep === 0 && total - 1 - p.index >= Math.ceil(labelStep / 2));

                  if (!isTickVisible) return null;

                  const { primary, year } = splitPeriodLabel(p.label);
                  const prevVisibleIdx =
                    p.index === 0
                      ? -1
                      : p.index === total - 1 && labelStep > 1
                      ? Math.floor((total - 2) / labelStep) * labelStep
                      : p.index - labelStep;
                  const prevYear =
                    prevVisibleIdx >= 0 ? splitPeriodLabel(points[prevVisibleIdx].label).year : null;
                  const showYear = Boolean(year && (p.index === 0 || year !== prevYear));

                  return (
                    <g>
                      <text
                        x={p.x}
                        y={height - paddingBottom + 17}
                        textAnchor="middle"
                        className={`text-[11px] font-semibold ${
                          activeScrubber?.index === p.index ? 'fill-[#1C1A33]' : 'fill-[#5A5873]'
                        }`}
                      >
                        {primary}
                      </text>
                      {showYear && (
                        <text
                          x={p.x}
                          y={height - paddingBottom + 30}
                          textAnchor="middle"
                          className="text-[10px] font-medium fill-[#8A88A0]"
                        >
                          {year}
                        </text>
                      )}
                    </g>
                  );
                })()}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Toggle Legend (No dead space above) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs font-semibold text-[#5A5873] pt-3 border-t border-[#E7E5F0]">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-pressed={showTone}
            onClick={() => setShowTone((v) => !v)}
            style={showTone ? { backgroundColor: theme.accentSoft, borderColor: theme.tintBorder } : undefined}
            className={`px-3 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
              showTone
                ? 'text-[#1C1A33]'
                : 'bg-[#F6F6F4] border-transparent text-[#5A5873] opacity-55'
            }`}
          >
            <span className="w-3.5 h-1 bg-[#CF3A26] rounded-full" />
            <span>Tone (0–100)</span>
          </button>

          <button
            type="button"
            aria-pressed={showActivity}
            onClick={() => setShowActivity((v) => !v)}
            style={showActivity ? { backgroundColor: theme.accentSoft, borderColor: theme.tintBorder } : undefined}
            className={`px-3 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
              showActivity
                ? 'text-[#1C1A33]'
                : 'bg-[#F6F6F4] border-transparent text-[#5A5873] opacity-55'
            }`}
          >
            <span className="w-3.5 h-0.5 border-t-2 border-dashed border-[#3B5BDB]" />
            <span>Activity (msgs/mo)</span>
          </button>

          {silenceMarkers.length > 0 && (
            <button
              type="button"
              aria-pressed={showSilences}
              onClick={() => setShowSilences((v) => !v)}
              style={showSilences ? { backgroundColor: theme.accentSoft, borderColor: theme.tintBorder } : undefined}
              className={`px-3 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
                showSilences
                  ? 'text-[#1C1A33]'
                  : 'bg-[#F6F6F4] border-transparent text-[#5A5873] opacity-55'
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-[#6D63B5]" aria-hidden="true" />
              <span>Silence gaps</span>
            </button>
          )}
        </div>

        <div className="text-[#5A5873] font-normal text-[11px] sm:text-xs">
          Hover or tap any point · Click a #pin to jump straight to that moment
        </div>
      </div>

      {/* Silences Summary Bar */}
      {silenceMarkers.length > 0 && (
        <div className="pt-1">
          <h4 className="text-xs font-bold text-[#1C1A33] uppercase tracking-wider mb-2">
            Key Silences
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {silenceMarkers.slice(0, 3).map((s, idx) => {
              const isSelectedSilence = hoveredSilenceIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setHoveredSilenceIdx((prev) => (prev === idx ? null : idx))}
                  onMouseEnter={() => canHover && setHoveredSilenceIdx(idx)}
                  onMouseLeave={() => setHoveredSilenceIdx((prev) => (prev === idx ? null : prev))}
                  className={`p-3 rounded-xl border text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    isSelectedSilence
                      ? 'bg-[#F1EDFF] border-[#8B7FD7]'
                      : 'bg-[#F6F6F4] border-[#E7E5F0]'
                  }`}
                >
                  <div>
                    <span className="font-bold text-[#1C1A33] inline-flex items-center gap-1.5">
                      <Moon className="w-3.5 h-3.5 text-[#6D63B5]" aria-hidden="true" />
                      {s.days} days quiet
                    </span>
                    <div className="text-[11px] text-[#5A5873] mt-0.5">
                      {s.start} to {s.end}
                    </div>
                  </div>
                  <div className="text-[11px] font-semibold text-[#3B5BDB] bg-white px-2 py-1 rounded-lg border border-[#E7E5F0]">
                    Restarted by {s.restartedBy}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Turning Points Vertical Timeline (Single Domain Surface Color + Accordion) */}
      {turningPoints && turningPoints.length > 0 && (
        <div className="mt-2 pt-5 sm:pt-6 border-t border-[#E7E5F0]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 sm:mb-7">
            <h3 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
              Turning points
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {turningPoints.map((tpItem, idx) => {
                const n = idx + 1;
                const active = openTpIndex === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => scrollToTurningPoint(n)}
                    style={
                      active
                        ? { backgroundColor: theme.tint, borderColor: theme.tintBorder }
                        : undefined
                    }
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'text-[#1C1A33]'
                        : 'bg-[#F6F6F4] border-[#E7E5F0] text-[#5A5873] hover:text-[#1C1A33]'
                    }`}
                  >
                    #{n} {tpItem.label || tpItem.month || ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div ref={timelineRef} className="relative flex flex-col gap-5 sm:gap-6">
            {/* Vertical Connecting Line (scroll-drawn) */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute left-[124px] top-3 bottom-3 w-[2px] bg-[#E7E5F0] rounded-full overflow-hidden"
            >
              <motion.div
                className="w-full h-full bg-[#CF3A26] origin-top"
                style={{ scaleY: shouldReduceMotion ? 1 : timelineProgress }}
              />
            </div>

            {turningPoints.map((tp, index) => {
              const tpNumber = index + 1;
              const dateLabel = tp.label || tp.date || tp.month;
              const isHighlighted = hoveredTpIndex === tpNumber;
              const isExpanded = openTpIndex === tpNumber;
              const { matchedPoint, storedQuote } = getTurningPointDetails(tp);

              const prevDetails =
                index > 0 ? getTurningPointDetails(turningPoints[index - 1]) : null;
              const curTone = matchedPoint?.tone ?? null;
              const prevTone = prevDetails?.matchedPoint?.tone ?? null;
              const toneDelta =
                curTone !== null && prevTone !== null ? curTone - prevTone : null;

              return (
                <div
                  key={index}
                  ref={(el) => {
                    tpCardRefs.current[tpNumber] = el;
                  }}
                  className="relative flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-6"
                >
                  {/* Left Date Column (desktop) */}
                  <div className="sm:w-[104px] shrink-0 sm:pt-4 sm:text-right">
                    <span className="text-xs font-bold text-[#5A5873]">{dateLabel}</span>
                  </div>

                  {/* Timeline Node Dot */}
                  <motion.div
                    aria-hidden="true"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
                    whileInView={{ opacity: 1, scale: isHighlighted ? 1.25 : 1 }}
                    viewport={MOTION_VIEWPORT}
                    transition={MOTION_SPRING}
                    className={`hidden sm:flex w-4 h-4 rounded-full border-[3px] border-white shrink-0 mt-4 z-10 shadow-xs ${
                      isHighlighted || isExpanded ? 'bg-[#CF3A26]' : 'bg-[#1C1A33]'
                    }`}
                  />

                  {/* Single-color Turning Point Card (Accordion, domain tint) */}
                  <motion.div
                    layout={!shouldReduceMotion}
                    onMouseEnter={() => canHover && setHoveredTpIndex(tpNumber)}
                    onMouseLeave={() => setHoveredTpIndex((prev) => (prev === tpNumber ? null : prev))}
                    whileHover={
                      canHover && !shouldReduceMotion
                        ? { y: -3 }
                        : undefined
                    }
                    transition={MOTION_SPRING}
                    style={{ backgroundColor: theme.tint }}
                    className={`relative overflow-hidden flex-1 rounded-[18px] sm:rounded-[20px] border transition-shadow duration-200 ${
                      isHighlighted || isExpanded
                        ? 'border-[#CF3A26] ring-2 ring-[#CF3A26]/30 shadow-[0_12px_28px_-14px_rgba(207,58,38,0.3)]'
                        : 'border-[#1C1A33]/[0.08]'
                    }`}
                  >
                    <GrainOverlay />
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setOpenTpIndex((prev) => (prev === tpNumber ? null : tpNumber))}
                      className="relative z-10 w-full text-left p-4 sm:p-5 flex items-start justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] rounded-[inherit]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <Sticker seed={`#${tpNumber}`}>
                            <span className="w-7 h-7 rounded-full bg-[#CF3A26] text-white inline-flex items-center justify-center font-bold text-xs shadow-xs">
                              #{tpNumber}
                            </span>
                          </Sticker>

                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/85 border border-[#1C1A33]/[0.08] text-[11px] font-semibold text-[#1C1A33]">
                            <ToneIcon
                              tone={matchedPoint?.tone}
                              intense={matchedPoint?.intense}
                              silent={matchedPoint?.silent}
                              size={13}
                            />
                            {matchedPoint?.tone !== null && matchedPoint?.tone !== undefined
                              ? `Tone ${matchedPoint.tone}`
                              : matchedPoint?.mood || 'Shift'}
                          </span>

                          {toneDelta !== null && Math.abs(toneDelta) >= 3 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#5A5873]">
                              {toneDelta > 0 ? (
                                <>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[#1F7A4D]" aria-hidden="true" />
                                  Warmer
                                </>
                              ) : (
                                <>
                                  <ArrowDownRight className="w-3.5 h-3.5 text-[#CF3A26]" aria-hidden="true" />
                                  Cooler
                                </>
                              )}
                            </span>
                          )}
                        </div>

                        <div className="font-heading font-bold text-base sm:text-lg text-[#1C1A33] leading-snug">
                          {tp.title}
                        </div>
                        {!isExpanded && (
                          <p className="text-xs sm:text-sm text-[#1C1A33]/80 mt-1 line-clamp-2 leading-relaxed">
                            {tp.note}
                          </p>
                        )}
                      </div>

                      <motion.span
                        animate={{ rotate: isExpanded ? 180 : 0 }}
                        transition={{ duration: MOTION_DURATIONS.fast }}
                        className="mt-1 text-[#5A5873] shrink-0"
                      >
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      </motion.span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                          className="relative z-10 px-4 sm:px-5 pb-4 sm:pb-5 pt-0 flex flex-col gap-3 border-t border-[#1C1A33]/[0.08]"
                        >
                          <p className="text-xs sm:text-sm text-[#1C1A33] leading-relaxed pt-3">
                            {tp.note}
                          </p>

                          {matchedPoint?.toneReason && (
                            <div className="text-xs text-[#5A5873] italic">
                              Period read: {matchedPoint.toneReason}
                            </div>
                          )}

                          {matchedPoint?.keyEvents && matchedPoint.keyEvents.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {matchedPoint.keyEvents.map((ev, eIdx) => (
                                <span
                                  key={eIdx}
                                  className="px-2.5 py-0.5 bg-white/80 rounded-full text-[11px] font-semibold text-[#1C1A33] border border-[#1C1A33]/[0.08]"
                                >
                                  {ev}
                                </span>
                              ))}
                            </div>
                          )}

                          {storedQuote && (
                            <div className="p-3 bg-white/90 border border-[#E7E5F0] rounded-xl text-xs text-[#1C1A33]">
                              <span className="font-bold text-[#5A5873] block mb-0.5">
                                {storedQuote.sender}:
                              </span>
                              &ldquo;{storedQuote.text}&rdquo;
                            </div>
                          )}

                          {turningPoints.length > 1 && (
                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                disabled={tpNumber <= 1}
                                onClick={() => scrollToTurningPoint(tpNumber - 1)}
                                className="px-2.5 py-1 rounded-full bg-white/90 border border-[#E7E5F0] text-[11px] font-semibold text-[#1C1A33] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                ← Previous (#{Math.max(1, tpNumber - 1)})
                              </button>
                              <button
                                type="button"
                                disabled={tpNumber >= turningPoints.length}
                                onClick={() => scrollToTurningPoint(tpNumber + 1)}
                                className="px-2.5 py-1 rounded-full bg-white/90 border border-[#E7E5F0] text-[11px] font-semibold text-[#1C1A33] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                Next (#{Math.min(turningPoints.length, tpNumber + 1)}) →
                              </button>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
