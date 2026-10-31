import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Check, Copy, Heart, Moon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LANDING_ROMANCE_SHOWCASE } from '../../data/landingShowcaseReport';
import { DOMAIN_THEMES } from '../../theme/domainThemes';
import { ChatBubble } from '../report/ChatBubble';
import { CleoAvatar } from '../CleoAvatar';
import { GrainOverlay } from '../GrainOverlay';
import { Sticker } from '../Sticker';
import {
  AmbientLayer,
  Burst,
  CountUp,
  DomainMotif,
  DomainTheme,
  ReactionBar,
  ToneIcon,
} from '../shared';
import {
  MOTION_DURATIONS,
  MOTION_EASE,
  MOTION_SPRING,
  MOTION_VIEWPORT,
  Reveal,
  useHoverCapable,
} from '../../motion';

const MINI_TILES = [
  {
    bg: 'bg-[#FFE5D6]',
    tilt: -0.9,
    label: 'Total messages',
    value: 3518,
    suffix: '',
    supporting: 'Meera (1,794) · Aarav (1,724)',
    insight: 'Roughly 21 texts a day across 166 days.',
  },
  {
    bg: 'bg-[#DCEBFF]',
    tilt: 0.75,
    label: 'Share of messages',
    value: 51,
    secondaryValue: 49,
    supporting: 'Meera / Aarav',
    insight: 'Pretty much a 50-50 tug of war across the whole chat.',
  },
  {
    bg: 'bg-[#FFF3C9]',
    tilt: -0.65,
    label: 'Median reply time',
    displayText: '~2m / ~3m',
    supporting: 'Meera: ~2m · Aarav: ~3m',
    insight: 'Matched energy — you both reply fast on turn changes.',
  },
  {
    bg: 'bg-[#FFE0E8]',
    tilt: 0.85,
    label: 'Messages 10pm to 4am',
    value: 41,
    suffix: '%',
    supporting: 'Late-night share',
    insight: '41% of this chat happened after 10pm — serious night-owl energy.',
  },
];

export const LiveReportShowcase: React.FC = () => {
  const { user } = useAuth();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const romance = DOMAIN_THEMES.romance;
  const report = LANDING_ROMANCE_SHOWCASE;
  const stats = report.stats!;
  const narrative = report.narrative!;
  const chapter = narrative.chapters![0];
  const exchange = chapter.exchanges![0];

  // Chunk 1 interactions (Cleo's read)
  const [quipIdx, setQuipIdx] = useState<number>(0);
  const [cleoBurstKey, setCleoBurstKey] = useState(0);
  const [copiedThesis, setCopiedThesis] = useState(false);
  const [thesisResonated, setThesisResonated] = useState(false);
  const [thesisBurstKey, setThesisBurstKey] = useState(0);
  const [exchangeMarked, setExchangeMarked] = useState(true);
  const [reactions, setReactions] = useState<string[]>(['😍', '✨']);

  // Chunk 2 interactions (Stats)
  const [expandedTiles, setExpandedTiles] = useState<number[]>([3]);
  const [tileBurstKey, setTileBurstKey] = useState(0);
  const [selectedEmoji, setSelectedEmoji] = useState<string>('✨');
  const [emojiBurstKey, setEmojiBurstKey] = useState(0);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const hoursRef = useRef<HTMLDivElement>(null);
  const hoursInView = useInView(hoursRef, { once: true, amount: 0.3 });

  // Chunk 3 interactions (Over time + Turning points)
  const periods = report.periods!;
  const turningPoints = narrative.turningPoints!;
  const [hoveredPeriodIdx, setHoveredPeriodIdx] = useState<number | null>(null);
  const [selectedTpIdx, setSelectedTpIdx] = useState<number>(0);
  const chartRef = useRef<SVGSVGElement>(null);
  const chartInView = useInView(chartRef, { once: true, amount: 0.3 });

  const handleCopyThesis = async () => {
    if (!narrative.thesis) return;
    try {
      await navigator.clipboard.writeText(`"${narrative.thesis}"`);
      setCopiedThesis(true);
      window.setTimeout(() => setCopiedThesis(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const toggleTile = (idx: number) => {
    setExpandedTiles((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  // Compact Over-Time Chart geometry (6 periods: Jul–Dec 2024)
  const svgW = 460;
  const svgH = 156;
  const padX = 36;
  const padT = 26;
  const padB = 30;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padT - padB;
  const maxAct = Math.max(...periods.map((p) => p.activityPerMonth));

  const chartPts = periods.map((p, i) => {
    const x = padX + (i / (periods.length - 1)) * plotW;
    const yTone = padT + (1 - (p.tone ?? 50) / 100) * plotH;
    const yAct = padT + (1 - p.activityPerMonth / maxAct) * plotH;
    const tpMatch = turningPoints.findIndex((tp) => tp.date?.startsWith(p.start.slice(0, 7)));
    return { ...p, idx: i, x, yTone, yAct, tpIdx: tpMatch };
  });

  const tonePath = chartPts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)},${pt.yTone.toFixed(1)}`)
    .join(' ');
  const actPath = chartPts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)},${pt.yAct.toFixed(1)}`)
    .join(' ');

  const activePoint =
    hoveredPeriodIdx !== null
      ? chartPts[hoveredPeriodIdx]
      : chartPts.find((p) => p.tpIdx === selectedTpIdx) || chartPts[1];
  const activeTp = turningPoints[selectedTpIdx] || turningPoints[0];
  const activeTpPeriod = periods.find((p) =>
    activeTp.date ? p.start.slice(0, 7) === activeTp.date.slice(0, 7) : false
  );

  // Sample 10 representative hours from hourly array (showing 2pm -> 3am arc cleanly)
  const hourSlices = [
    { label: '2p', h: 14, count: stats.hourly[14], late: false },
    { label: '4p', h: 16, count: stats.hourly[16], late: false },
    { label: '6p', h: 18, count: stats.hourly[18], late: false },
    { label: '8p', h: 20, count: stats.hourly[20], late: false },
    { label: '10p', h: 22, count: stats.hourly[22], late: true },
    { label: '11p', h: 23, count: stats.hourly[23], late: true },
    { label: '12a', h: 0, count: stats.hourly[0], late: true },
    { label: '1a', h: 1, count: stats.hourly[1], late: true },
    { label: '2a', h: 2, count: stats.hourly[2], late: true },
    { label: '3a', h: 3, count: stats.hourly[3], late: true },
  ];
  const maxSlice = Math.max(1, ...hourSlices.map((s) => s.count));

  return (
    <DomainTheme domain="romance">
      <section className="w-full bg-white py-14 sm:py-20 md:py-24 border-b border-[#E7E5F0]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 flex flex-col gap-14 sm:gap-20">
          {/* Intro Header */}
          <Reveal distance={18}>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="mb-2.5">
                  <Sticker seed="inside-report">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFE0E8] border border-[#F5B8C8] text-[#1C1A33]">
                      <DomainMotif domain="romance" size={12} />
                      <span>Inside a Romance report</span>
                    </span>
                  </Sticker>
                </div>
                <h2 className="text-[26px] sm:text-[34px] md:text-[40px] font-heading font-bold text-[#1C1A33] tracking-tight leading-tight">
                  Everything Cleo notices, as you scroll
                </h2>
                <p className="text-sm sm:text-base text-[#5A5873] mt-2 max-w-[580px]">
                  Three real pieces from Meera &amp; Aarav&apos;s report — tap a tile, react to a quote, or scrub the timeline without digging through tabs.
                </p>
              </div>

              <Link
                to={user ? '/new' : '/signup'}
                className="self-start md:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFF0F4] border border-[#F5B8C8] text-xs sm:text-sm font-semibold text-[#CF3A26] hover:bg-[#FFE0E8] transition-colors shrink-0"
              >
                <span>Generate yours</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Reveal>

          {/* ============================================================== */}
          {/* CHUNK 1: CLEO'S READ + QUOTES + REACTIONS                      */}
          {/* ============================================================== */}
          <Reveal distance={22}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left Narrative Story */}
              <div className="lg:col-span-5 flex flex-col items-start gap-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#FFE0E8] text-[#CF3A26] border border-[#F5B8C8]">
                  01 · Cleo&apos;s read
                </span>
                <h3 className="font-heading font-bold text-2xl sm:text-[30px] text-[#1C1A33] leading-tight">
                  An honest take, backed by real receipts
                </h3>
                <p className="text-sm sm:text-base text-[#5A5873] leading-relaxed">
                  Cleo reads your chat&apos;s actual shifts and writes directly to you — fair to both sides, grounded in exact WhatsApp quotes, and never fabricated.
                </p>

                {/* Interactive Tap-Cleo Avatar Card */}
                <div className="relative w-full mt-1 p-4 rounded-[18px] bg-[#FFF4F7] border border-[#F5B8C8]/80 flex items-start gap-3">
                  <Burst triggerKey={cleoBurstKey} kind="hearts" />
                  <motion.button
                    type="button"
                    onClick={() => {
                      setQuipIdx((i) => (i + 1) % romance.cleoQuips.length);
                      if (!shouldReduceMotion) setCleoBurstKey((k) => k + 1);
                    }}
                    whileHover={canHover && !shouldReduceMotion ? { scale: 1.08, rotate: -4 } : undefined}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                    transition={MOTION_SPRING}
                    aria-label="Tap Cleo for another quick thought"
                    className="shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33]"
                  >
                    <CleoAvatar size={40} />
                  </motion.button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-[#1C1A33]">Cleo says</span>
                      <span className="text-[10px] font-semibold text-[#CF3A26]">Tap icon ↻</span>
                    </div>
                    <AnimatePresence mode="wait">
                      <motion.p
                        key={quipIdx}
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: MOTION_DURATIONS.fast }}
                        className="text-xs sm:text-sm font-medium text-[#1C1A33] leading-snug"
                      >
                        &ldquo;{romance.cleoQuips[quipIdx]}&rdquo;
                      </motion.p>
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Right Live Chunk Card */}
              <div className="lg:col-span-7">
                <div className="relative overflow-hidden rounded-[24px] border border-[#F5B8C8] bg-white shadow-[0_18px_46px_-26px_rgba(207,58,38,0.25)]">
                  {/* Mini Romance Header */}
                  <div className="relative overflow-hidden bg-[#FFE0E8] border-b border-[#F5B8C8]/70 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                    <GrainOverlay />
                    <AmbientLayer domain="romance" variant="subtle" />
                    <div className="relative z-10">
                      <div className="font-heading font-bold text-base sm:text-lg text-[#1C1A33]">
                        {report.title}
                      </div>
                      <div className="text-xs text-[#5A5873] font-medium">
                        Meera and Aarav · 13 Jul to 25 Dec 2024
                      </div>
                    </div>
                    <Sticker seed="chunk1-romance">
                      <span className="relative z-10 px-2.5 py-0.5 rounded-full bg-white/90 border border-[#F5B8C8] text-[11px] font-semibold text-[#1C1A33]">
                        Romance
                      </span>
                    </Sticker>
                  </div>

                  <div className="p-5 sm:p-6 flex flex-col gap-4">
                    {/* Central Thesis Card */}
                    <div className="relative overflow-hidden p-4 rounded-[18px] bg-[#FFF4F7] border border-[#F5B8C8] border-l-4 border-l-[#CF3A26]">
                      <Burst triggerKey={thesisBurstKey} kind="hearts" />
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#CF3A26]">
                          <DomainMotif domain="romance" size={11} />
                          Central thesis
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const next = !thesisResonated;
                              setThesisResonated(next);
                              if (next && !shouldReduceMotion) setThesisBurstKey((k) => k + 1);
                            }}
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                              thesisResonated
                                ? 'bg-[#FFE0E8] border-[#F5B8C8] text-[#1C1A33]'
                                : 'bg-white border-[#E7E5F0] text-[#5A5873] hover:text-[#1C1A33]'
                            }`}
                          >
                            😍 {thesisResonated ? 'Felt this' : 'Resonates'}
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyThesis}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#E7E5F0] bg-white text-[#5A5873] hover:text-[#1C1A33] cursor-pointer"
                          >
                            {copiedThesis ? (
                              <>
                                <Check className="w-3 h-3 text-[#1F7A4D]" aria-hidden="true" />
                                <span className="text-[#1F7A4D]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                      <p className="font-heading font-bold text-sm sm:text-base text-[#1C1A33] leading-snug">
                        &ldquo;{narrative.thesis}&rdquo;
                      </p>
                    </div>

                    {/* Verbatim Quote Exchange Card */}
                    <div className="p-4 rounded-[20px] bg-[#FFEFF4] border border-[#E7E5F0]/80 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#1C1A33]">{chapter.title}</span>
                        <button
                          type="button"
                          onClick={() => setExchangeMarked((v) => !v)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            exchangeMarked
                              ? 'bg-white border-[#CF3A26]/40 text-[#CF3A26]'
                              : 'bg-white/80 border-[#E7E5F0] text-[#5A5873]'
                          }`}
                        >
                          <Heart
                            className={`w-3 h-3 ${exchangeMarked ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{exchangeMarked ? 'Saved' : 'Save'}</span>
                        </button>
                      </div>
                      {exchange.messages.map((q, idx) => (
                        <ChatBubble key={q.id} quote={q} isMe={q.sender === 'Meera'} delay={idx * 0.05} />
                      ))}
                    </div>

                    {/* Real ReactionBar */}
                    <ReactionBar
                      sectionKey="landing-chunk1"
                      selectedEmojis={reactions}
                      onToggle={(_, emoji) =>
                        setReactions((prev) =>
                          prev.includes(emoji) ? prev.filter((e) => e !== emoji) : [...prev, emoji]
                        )
                      }
                      isWarm={true}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Reveal>

          {/* ============================================================== */}
          {/* CHUNK 2: STATS TILES + LATE-NIGHT HOURS + SIGNATURE EMOJIS     */}
          {/* ============================================================== */}
          <Reveal distance={22}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left Interactive Stats Chunk (Order 2 on mobile, 1 on desktop) */}
              <div className="lg:col-span-7 order-2 lg:order-1 flex flex-col gap-4">
                <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
                  <Burst triggerKey={tileBurstKey} kind="hearts" />
                  {MINI_TILES.map((tile, idx) => {
                    const isOpen = expandedTiles.includes(idx);
                    return (
                      <motion.button
                        key={tile.label}
                        type="button"
                        onClick={() => toggleTile(idx)}
                        onDoubleClick={() => {
                          if (!shouldReduceMotion) setTileBurstKey((k) => k + 1);
                        }}
                        initial={
                          shouldReduceMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 12, rotate: tile.tilt }
                        }
                        whileInView={{ opacity: 1, y: 0, rotate: tile.tilt }}
                        viewport={MOTION_VIEWPORT}
                        whileHover={canHover && !shouldReduceMotion ? { rotate: 0, y: -3 } : undefined}
                        transition={MOTION_SPRING}
                        className={`relative overflow-hidden text-left p-4 sm:p-5 ${tile.bg} rounded-[18px] flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33]`}
                      >
                        <GrainOverlay />
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#5A5873]">{tile.label}</span>
                          <span className="text-[10px] font-semibold text-[#5A5873]/75">
                            {isOpen ? 'Hide' : 'Tap'}
                          </span>
                        </div>
                        <div className="relative z-10 font-heading font-bold text-2xl sm:text-[28px] text-[#1C1A33] tabular-nums leading-none">
                          {tile.displayText ? (
                            tile.displayText
                          ) : tile.secondaryValue !== undefined ? (
                            <>
                              <CountUp value={tile.value!} />%{' '}
                              <span className="text-base sm:text-lg font-normal text-[#5A5873]">
                                / <CountUp value={tile.secondaryValue} />%
                              </span>
                            </>
                          ) : (
                            <>
                              <CountUp value={tile.value!} format />
                              {tile.suffix}
                            </>
                          )}
                        </div>
                        <div className="relative z-10 text-[11px] font-medium text-[#5A5873]/90 truncate">
                          {tile.supporting}
                        </div>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: MOTION_DURATIONS.fast }}
                              className="relative z-10 pt-2 border-t border-[#1C1A33]/10 text-[11px] font-medium text-[#1C1A33] leading-snug"
                            >
                              {tile.insight}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Compact Late-Night Rhythm + Top Emojis Strip */}
                <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <Burst triggerKey={emojiBurstKey} kind="hearts" />

                  <div className="p-4 rounded-[18px] bg-white border border-[#E7E5F0] flex flex-col justify-between gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1C1A33]">2pm → 3am rhythm</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#CF3A26]">
                        <Moon className="w-3 h-3" aria-hidden="true" />
                        Late night
                      </span>
                    </div>
                    <div
                      ref={hoursRef}
                      onMouseLeave={() => setHoveredHour(null)}
                      className="h-16 flex items-end gap-1.5 pt-4 border-b border-[#E7E5F0] pb-1"
                    >
                      {hourSlices.map((s, i) => {
                        const pct = Math.max(12, (s.count / maxSlice) * 100);
                        const active = hoveredHour === s.h;
                        return (
                          <button
                            key={s.label}
                            type="button"
                            onMouseEnter={() => canHover && setHoveredHour(s.h)}
                            onClick={() => setHoveredHour((prev) => (prev === s.h ? null : s.h))}
                            aria-label={`${s.label}: ${s.count} messages`}
                            className="flex-1 h-full flex flex-col items-center justify-end relative cursor-pointer focus:outline-none"
                          >
                            {active && (
                              <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#1C1A33] text-white text-[9px] font-semibold whitespace-nowrap z-20">
                                {s.label} · {s.count}
                              </span>
                            )}
                            <motion.span
                              className="w-full rounded-t origin-bottom block"
                              style={{
                                height: `${pct}%`,
                                backgroundColor: s.late ? '#CF3A26' : '#CFC3FF',
                              }}
                              initial={shouldReduceMotion ? { opacity: 0 } : { scaleY: 0 }}
                              animate={hoursInView ? { scaleY: 1, opacity: 1 } : { scaleY: 0 }}
                              transition={{
                                duration: MOTION_DURATIONS.base,
                                delay: shouldReduceMotion ? 0 : i * 0.03,
                                ease: MOTION_EASE,
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-[10px] font-semibold text-[#5A5873]">
                      <span>2pm</span>
                      <span>10pm</span>
                      <span>3am</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-[18px] bg-white border border-[#E7E5F0] flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1C1A33]">Signature emojis</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#FFE0E8] text-[10px] font-semibold text-[#1C1A33]">
                        Tap to pop
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 py-1">
                      {['✨', '❤️', '🥹', '☕', '😭'].map((em) => {
                        const chosen = selectedEmoji === em;
                        return (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              setSelectedEmoji(em);
                              if (!shouldReduceMotion) setEmojiBurstKey((k) => k + 1);
                            }}
                            className={`text-xl sm:text-2xl p-1.5 rounded-xl transition-transform cursor-pointer ${
                              chosen ? 'bg-[#FFE0E8] scale-110' : 'hover:scale-110'
                            }`}
                          >
                            {em}
                          </button>
                        );
                      })}
                    </div>
                    <div className="text-[11px] font-medium text-[#5A5873]">
                      Top words: <strong className="text-[#1C1A33]">chai</strong> ·{' '}
                      <strong className="text-[#1C1A33]">pohoch</strong> ·{' '}
                      <strong className="text-[#1C1A33]">soyi</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Narrative Story */}
              <div className="lg:col-span-5 order-1 lg:order-2 flex flex-col items-start gap-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#DCEBFF] text-[#1C1A33]">
                  02 · Real effort stats
                </span>
                <h3 className="font-heading font-bold text-2xl sm:text-[30px] text-[#1C1A33] leading-tight">
                  Numbers that settle the &ldquo;who cares more&rdquo; spiral
                </h3>
                <p className="text-sm sm:text-base text-[#5A5873] leading-relaxed">
                  See share of voice, conversation starters, median reply speed, streaks, and late-night hours — all computed in code, then explained in one line when you tap a card.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedTiles((prev) =>
                      prev.length === MINI_TILES.length ? [] : [0, 1, 2, 3]
                    )
                  }
                  className="px-4 py-2 rounded-full border border-[#1C1A33]/20 bg-[#FFF4F7] text-xs font-semibold text-[#1C1A33] hover:bg-[#FFE0E8] transition-colors cursor-pointer"
                >
                  {expandedTiles.length === MINI_TILES.length
                    ? 'Collapse tile insights'
                    : 'Reveal all tile insights'}
                </button>
              </div>
            </div>
          </Reveal>

          {/* ============================================================== */}
          {/* CHUNK 3: OVER TIME SCRUBBER + ROMANCE TURNING POINT TIMELINE   */}
          {/* ============================================================== */}
          <Reveal distance={22}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left Narrative Story + Quick Turning-Point Jump */}
              <div className="lg:col-span-5 flex flex-col items-start gap-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#E9E3FF] text-[#1C1A33]">
                  03 · Over time &amp; turning points
                </span>
                <h3 className="font-heading font-bold text-2xl sm:text-[30px] text-[#1C1A33] leading-tight">
                  Watch the closeness curve rise, pause, and peak
                </h3>
                <p className="text-sm sm:text-base text-[#5A5873] leading-relaxed">
                  Scrub across months to see emotional tone alongside message volume. Click any numbered pin to read what shifted in that exact stretch.
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {turningPoints.map((tp, idx) => {
                    const active = selectedTpIdx === idx;
                    return (
                      <button
                        key={tp.title}
                        type="button"
                        onClick={() => {
                          setSelectedTpIdx(idx);
                          setHoveredPeriodIdx(null);
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FFE0E8] border-[#F5B8C8] text-[#1C1A33]'
                            : 'bg-[#F6F6F4] border-[#E7E5F0] text-[#5A5873] hover:text-[#1C1A33]'
                        }`}
                      >
                        #{idx + 1} {tp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Live Over-Time + Turning Point Card */}
              <div className="lg:col-span-7">
                <div className="rounded-[24px] border border-[#E7E5F0] bg-white p-5 sm:p-6 shadow-[0_18px_46px_-28px_rgba(28,26,51,0.18)] flex flex-col gap-4">
                  {/* Live Scrubber Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ToneIcon tone={activePoint.tone} size={15} />
                      <span className="font-heading font-bold text-sm sm:text-base text-[#1C1A33]">
                        {activePoint.label} · Tone {activePoint.tone}/100
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#5A5873]">
                      {activePoint.mood} · {activePoint.activityPerMonth} msgs
                    </span>
                  </div>

                  {/* Interactive Mini SVG Chart */}
                  <div className="relative">
                    <svg
                      ref={chartRef}
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      onMouseLeave={() => setHoveredPeriodIdx(null)}
                      className="w-full h-auto overflow-visible select-none"
                    >
                      <line
                        x1={padX}
                        y1={svgH - padB}
                        x2={svgW - padX}
                        y2={svgH - padB}
                        stroke="#E7E5F0"
                        strokeWidth="1.5"
                      />
                      <line
                        x1={padX}
                        y1={padT + plotH * 0.5}
                        x2={svgW - padX}
                        y2={padT + plotH * 0.5}
                        stroke="#F1EDFF"
                        strokeDasharray="4 4"
                      />

                      {/* Calm 11d Silence Marker */}
                      <g>
                        <line
                          x1={chartPts[2].x + 14}
                          y1={padT + 4}
                          x2={chartPts[2].x + 14}
                          y2={svgH - padB}
                          stroke="#8B7FD7"
                          strokeWidth="1.25"
                          strokeDasharray="3 3"
                          opacity="0.7"
                        />
                        <rect
                          x={chartPts[2].x - 3}
                          y={padT + 4}
                          width={34}
                          height={15}
                          rx={7.5}
                          fill="#F1EDFF"
                          stroke="#8B7FD7"
                        />
                        <text
                          x={chartPts[2].x + 14}
                          y={padT + 14.5}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="bold"
                          fill="#5A5873"
                        >
                          ☾ 11d
                        </text>
                      </g>

                      {/* Scrubber Guide */}
                      <line
                        x1={activePoint.x}
                        y1={padT}
                        x2={activePoint.x}
                        y2={svgH - padB}
                        stroke="#1C1A33"
                        strokeOpacity="0.22"
                        strokeDasharray="3 3"
                      />

                      {/* Activity Dashed Line */}
                      <path
                        d={actPath}
                        fill="none"
                        stroke="#3B5BDB"
                        strokeWidth="1.75"
                        strokeDasharray="3 3"
                        opacity="0.75"
                      />

                      {/* Tone Coral Line */}
                      <motion.path
                        d={tonePath}
                        fill="none"
                        stroke="#CF3A26"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={600}
                        initial={
                          shouldReduceMotion
                            ? { opacity: 0, strokeDashoffset: 0 }
                            : { opacity: 1, strokeDashoffset: 600 }
                        }
                        animate={chartInView ? { opacity: 1, strokeDashoffset: 0 } : undefined}
                        transition={{ duration: MOTION_DURATIONS.draw, ease: MOTION_EASE }}
                      />

                      {chartPts.map((pt) => {
                        const isPin = pt.tpIdx !== -1;
                        const isChosenPin = isPin && pt.tpIdx === selectedTpIdx;
                        return (
                          <g
                            key={pt.label}
                            className="cursor-pointer"
                            onMouseEnter={() => canHover && setHoveredPeriodIdx(pt.idx)}
                            onClick={() => {
                              setHoveredPeriodIdx(pt.idx);
                              if (isPin) setSelectedTpIdx(pt.tpIdx);
                            }}
                          >
                            <rect x={pt.x - 18} y={padT} width={36} height={plotH} fill="transparent" />
                            {isPin ? (
                              <g>
                                {isChosenPin && (
                                  <circle cx={pt.x} cy={pt.yTone} r={14} fill="#CF3A26" fillOpacity="0.16" />
                                )}
                                <circle
                                  cx={pt.x}
                                  cy={pt.yTone}
                                  r={10}
                                  fill="#CF3A26"
                                  stroke="#FFFFFF"
                                  strokeWidth="2"
                                />
                                <text
                                  x={pt.x}
                                  y={pt.yTone + 3.5}
                                  textAnchor="middle"
                                  fontSize="9.5"
                                  fontWeight="bold"
                                  fill="#FFFFFF"
                                >
                                  #{pt.tpIdx + 1}
                                </text>
                              </g>
                            ) : (
                              <circle
                                cx={pt.x}
                                cy={pt.yTone}
                                r={activePoint.idx === pt.idx ? 5 : 4}
                                fill="#FFFFFF"
                                stroke="#CF3A26"
                                strokeWidth="2.2"
                              />
                            )}
                            <text
                              x={pt.x}
                              y={svgH - 8}
                              textAnchor="middle"
                              fontSize="10"
                              fontWeight={activePoint.idx === pt.idx ? 'bold' : '600'}
                              fill={activePoint.idx === pt.idx ? '#1C1A33' : '#5A5873'}
                            >
                              {pt.label.split(' ')[0]}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Active Romance Turning Point Card */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={selectedTpIdx}
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                      className="relative overflow-hidden rounded-[18px] bg-[#FFE0E8] border border-[#F5B8C8] p-4 flex flex-col gap-2"
                    >
                      <GrainOverlay />
                      <div className="relative z-10 flex flex-wrap items-center gap-2">
                        <Sticker seed={`tp-${selectedTpIdx}`}>
                          <span className="w-6 h-6 rounded-full bg-[#CF3A26] text-white inline-flex items-center justify-center text-[11px] font-bold">
                            #{selectedTpIdx + 1}
                          </span>
                        </Sticker>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/90 text-[11px] font-semibold text-[#1C1A33]">
                          <ToneIcon tone={activeTpPeriod?.tone} size={12} />
                          Tone {activeTpPeriod?.tone ?? '—'}
                        </span>
                        {selectedTpIdx !== 1 && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#1F7A4D]">
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            Warmer
                          </span>
                        )}
                      </div>
                      <div className="relative z-10 font-heading font-bold text-base text-[#1C1A33]">
                        {activeTp.title}
                      </div>
                      <p className="relative z-10 text-xs sm:text-sm text-[#1C1A33]/85 leading-relaxed">
                        {activeTp.note}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </DomainTheme>
  );
};
