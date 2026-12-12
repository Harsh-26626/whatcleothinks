import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowLeft, Flame, Moon, Share2, Sparkles } from 'lucide-react';
import { Burst, DomainTheme, ToneIcon } from '../components/shared';
import { MOTION_EASE, MOTION_SPRING } from '../motion';
import { formatShortDate } from '../utils/formatters';
import { MilestoneCount } from './MilestoneCount';
import { stopsFor } from './stops';
import { WrappedBackdrop, type CountPhase } from './WrappedBackdrop';
import { sceneForSlideId } from './backgroundThemes';
import {
  WRAPPED_FINAL_CAPTIONS,
  WRAPPED_SHARE_COPY,
  balanceCopy,
  busiestDayCopy,
  introHook,
  lateNightCopy,
  peakMonthCopy,
  streakCopy,
  type WrappedPerspective,
} from './wrappedCopy';
import { formatParticipantsLine, type WrappedSnapshot } from './wrappedSnapshot';

interface WrappedSlideDef {
  id: string;
  durationMs: number;
  render: (ctx: { active: boolean; settled: boolean; onCountDone: () => void }) => React.ReactNode;
}

export interface WrappedPlayerProps {
  snapshot: WrappedSnapshot;
  perspective: WrappedPerspective;
  backTo: string;
  onOpenShare?: () => void;
  onFinishToReport?: () => void;
}

export const WrappedPlayer: React.FC<WrappedPlayerProps> = ({
  snapshot,
  perspective,
  backTo,
  onOpenShare,
  onFinishToReport,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const domain = snapshot.domain;
  const scrollRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);

  const [activeIndex, setActiveIndex] = useState<number>(0);

  const [visitedSlides, setVisitedSlides] = useState<Set<number>>(() => new Set([0]));
  const [slideDone, setSlideDone] = useState<boolean>(() => Boolean(shouldReduceMotion));
  const [countPhase, setCountPhase] = useState<CountPhase>('idle');
  const [progressKey, setProgressKey] = useState<number>(0);
  const [tabVisible, setTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  // Build up to 9 positive-only slides; skip any whose stored data is missing
  const slides: WrappedSlideDef[] = useMemo(() => {
    const list: WrappedSlideDef[] = [];
    const namesLine = formatParticipantsLine(
      snapshot.participants,
      snapshot.displayOptions.nameMode,
      domain
    );

    // 1. Intro
    list.push({
      id: 'intro',
      durationMs: 5200,
      render: ({ active, settled }) => (
        <motion.div
          initial={shouldReduceMotion || settled ? { opacity: 1 } : { opacity: 0, y: 18 }}
          animate={active || settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.45, ease: MOTION_EASE }}
          className="flex flex-col items-center text-center px-6 max-w-[680px] mx-auto gap-5"
        >
          <h1 className="font-heading font-bold text-[38px] xs:text-[44px] sm:text-[64px] leading-[1.06] tracking-tight text-white">
            {namesLine}
          </h1>
          {snapshot.dateRangeLabel && (
            <div className="text-sm sm:text-base font-semibold text-[#FFF3C9]">
              {snapshot.dateRangeLabel}
            </div>
          )}
          <p className="text-base sm:text-xl text-white/85 max-w-[460px] leading-relaxed">
            {introHook(domain, perspective, snapshot.id, namesLine)}
          </p>
        </motion.div>
      ),
    });

    // 2. Total messages (MilestoneCount showpiece)
    if (snapshot.totalMessages > 0) {
      const stops = stopsFor(snapshot.totalMessages);
      const countDuration = Math.min(6800, Math.max(5200, (stops.length + 1) * 1150));
      list.push({
        id: 'total-messages',
        durationMs: countDuration,
        render: ({ active, settled, onCountDone }) => (
          <MilestoneCount
            final={snapshot.totalMessages}
            domain={domain}
            active={active}
            settled={settled}
            caption={WRAPPED_FINAL_CAPTIONS[domain]}
            withBurst
            onPhaseChange={setCountPhase}
            onComplete={onCountDone}
          />
        ),
      });
    }

    // 3. The balance (Share of voice + initiation if available)
    if (snapshot.participants.length >= 2) {
      const sorted = [...snapshot.participants].sort((a, b) => b.sharePct - a.sharePct);
      const leader = sorted[0];
      const runnerUp = sorted[1];
      const copy = balanceCopy({
        domain,
        perspective,
        reportId: snapshot.id,
        leaderName: leader.displayName,
        leaderPct: leader.sharePct,
        otherName: runnerUp.displayName,
        otherPct: runnerUp.sharePct,
        isLeaderMe: leader.isMe,
      });

      const hasInitiation = snapshot.participants.every(
        (p) => typeof p.initiationPct === 'number'
      );

      list.push({
        id: 'balance',
        durationMs: 5200,
        render: ({ active, settled }) => (
          <motion.div
            initial={shouldReduceMotion || settled ? { opacity: 1 } : { opacity: 0, y: 18 }}
            animate={active || settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.45, ease: MOTION_EASE }}
            className="flex flex-col items-center text-center px-6 max-w-[640px] w-full mx-auto gap-5"
          >
            <span className="font-heading font-bold text-xl sm:text-2xl text-[#E8F1FF]">
              The balance
            </span>
            <div
              style={{ color: '#FFF9DE' }}
              className="font-heading font-bold text-[52px] sm:text-[84px] leading-none tracking-tight tabular-nums"
            >
              {copy.headline}
            </div>

            {/* Dual Split Bar */}
            <div className="w-full max-w-[420px] flex flex-col gap-2">
              <div className="w-full h-4 rounded-full bg-white/10 overflow-hidden flex">
                <motion.div
                  className="h-full bg-[#FF7A66] origin-left"
                  initial={shouldReduceMotion || settled ? { scaleX: 1 } : { scaleX: 0 }}
                  animate={active || settled ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 0.7, ease: MOTION_EASE }}
                  style={{ width: `${leader.sharePct}%` }}
                />
                <motion.div
                  className="h-full bg-[#FFF3C9] origin-right"
                  initial={shouldReduceMotion || settled ? { scaleX: 1 } : { scaleX: 0 }}
                  animate={active || settled ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 0.7, delay: 0.1, ease: MOTION_EASE }}
                  style={{ width: `${runnerUp.sharePct}%` }}
                />
              </div>
              <div className="flex justify-between text-xs sm:text-sm font-semibold text-white/85">
                <span>
                  {leader.displayName} ({leader.sharePct}%)
                </span>
                <span>
                  {runnerUp.displayName} ({runnerUp.sharePct}%)
                </span>
              </div>
            </div>

            <p className="text-base sm:text-xl text-white/90 max-w-[460px] leading-relaxed">
              {copy.caption}
            </p>

            {hasInitiation && (
              <div className="px-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs sm:text-sm font-semibold text-[#FFF3C9]">
                Conversation starts: {leader.displayName} {leader.initiationPct}% ·{' '}
                {runnerUp.displayName} {runnerUp.initiationPct}%
              </div>
            )}
          </motion.div>
        ),
      });
    }

    // 4. Late-night energy
    if (typeof snapshot.lateNightPct === 'number') {
      const ln = lateNightCopy(domain, perspective, snapshot.lateNightPct, snapshot.id);
      const hourly = snapshot.hourly || [];
      const maxH = Math.max(1, ...hourly);
      const lateStops = snapshot.lateNightPct >= 30 ? [25] : [];

      list.push({
        id: 'late-night',
        durationMs: 5200,
        render: ({ active, settled }) => (
          <div className="flex flex-col items-center text-center px-6 max-w-[660px] w-full mx-auto gap-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-[#FFE0E8]">
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>10pm to 4am</span>
            </span>

            <MilestoneCount
              final={snapshot.lateNightPct!}
              domain={domain}
              active={active}
              settled={settled}
              stopsOverride={lateStops}
              leadOverride={ln.lead}
              suffix="%"
              caption={ln.caption}
              withBurst={false}
            />

            {hourly.length === 24 && (
              <div className="w-full max-w-[440px] h-16 flex items-end gap-1 pt-2 border-b border-white/15 pb-1">
                {hourly.map((c, h) => {
                  const pct = Math.max(10, (c / maxH) * 100);
                  const isLate = h >= 22 || h <= 4;
                  return (
                    <motion.span
                      key={h}
                      className="flex-1 rounded-t origin-bottom block"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: isLate ? '#FF7A66' : 'rgba(233,227,255,0.35)',
                      }}
                      initial={shouldReduceMotion || settled ? { scaleY: 1 } : { scaleY: 0 }}
                      animate={active || settled ? { scaleY: 1 } : { scaleY: 0 }}
                      transition={{
                        duration: 0.4,
                        delay: shouldReduceMotion ? 0 : h * 0.015,
                        ease: MOTION_EASE,
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ),
      });
    }

    // 5. Busiest day
    if (snapshot.recordDay && snapshot.recordDay.count > 0) {
      const formattedDate = formatShortDate(snapshot.recordDay.date);
      const bd = busiestDayCopy(perspective, formattedDate, snapshot.recordDay.count);
      const bdStops = snapshot.recordDay.count >= 120 ? [50, 100] : snapshot.recordDay.count >= 30 ? [25] : [];
      const dayNum = parseInt(snapshot.recordDay.date.slice(8, 10), 10) || 15;

      list.push({
        id: 'busiest-day',
        durationMs: 5200,
        render: ({ active, settled }) => (
          <div className="flex flex-col items-center text-center px-6 max-w-[660px] w-full mx-auto gap-5">
            <MilestoneCount
              final={snapshot.recordDay!.count}
              domain={domain}
              active={active}
              settled={settled}
              stopsOverride={bdStops}
              leadOverride={bd.lead}
              caption={bd.caption}
              withBurst={false}
              illuminated={false}
            />

            {/* Mini 7-day calendar row highlighting peak day */}
            <div className="flex items-center gap-2 pt-1" aria-hidden="true">
              {[-3, -2, -1, 0, 1, 2, 3].map((offset) => {
                const d = Math.max(1, Math.min(31, dayNum + offset));
                const isPeak = offset === 0;
                return (
                  <motion.span
                    key={offset}
                    initial={shouldReduceMotion || settled ? { scale: 1 } : { scale: 0.7, opacity: 0 }}
                    animate={active || settled ? { scale: isPeak ? 1.15 : 1, opacity: 1 } : undefined}
                    transition={{ ...MOTION_SPRING, delay: shouldReduceMotion ? 0 : (offset + 3) * 0.04 }}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${isPeak
                        ? 'bg-[#FF7A66] text-white ring-2 ring-[#FFF3C9]'
                        : 'bg-white/10 text-white/60'
                      }`}
                  >
                    {d}
                  </motion.span>
                );
              })}
            </div>
          </div>
        ),
      });
    }

    // 6. Longest streak
    if (typeof snapshot.longestStreakDays === 'number' && snapshot.longestStreakDays > 0) {
      const sc = streakCopy(domain, snapshot.longestStreakDays);
      const streakStops = snapshot.longestStreakDays >= 15 ? [10] : [];

      list.push({
        id: 'streak',
        durationMs: 5200,
        render: ({ active, settled }) => (
          <div className="flex flex-col items-center text-center px-6 max-w-[640px] mx-auto gap-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-[#FFF3C9]">
              <Flame className="w-3.5 h-3.5 text-[#FF7A66]" aria-hidden="true" />
              <span>Daily streak</span>
            </span>
            <MilestoneCount
              final={snapshot.longestStreakDays!}
              domain={domain}
              active={active}
              settled={settled}
              stopsOverride={streakStops}
              leadOverride={sc.lead}
              suffix={snapshot.longestStreakDays === 1 ? ' day' : ' days'}
              caption={sc.caption}
              withBurst
              illuminated={false}
            />
          </div>
        ),
      });
    }

    // 7. Peak month (warmest/highest tone - never shows dips)
    if (snapshot.peakMonth) {
      const pm = peakMonthCopy(domain, snapshot.peakMonth.label);
      list.push({
        id: 'peak-month',
        durationMs: 5200,
        render: ({ active, settled }) => (
          <motion.div
            initial={shouldReduceMotion || settled ? { opacity: 1 } : { opacity: 0, y: 18 }}
            animate={active || settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.45, ease: MOTION_EASE }}
            className="flex flex-col items-center text-center px-6 max-w-[660px] mx-auto gap-5"
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-[#FFF3C9]">
              <ToneIcon tone={snapshot.peakMonth!.tone} size={13} />
              <span>{pm.lead}</span>
            </span>
            <div
              style={{ color: '#FFF2F6' }}
              className="font-heading font-bold text-[44px] xs:text-[52px] sm:text-[78px] leading-none tracking-tight"
            >
              {snapshot.peakMonth!.label}
            </div>
            <p className="text-base sm:text-xl text-white/90 max-w-[460px] leading-relaxed">
              {pm.caption}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-semibold">
              {snapshot.peakMonth!.tone !== null && (
                <span className="px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#FFF3C9]">
                  Tone {snapshot.peakMonth!.tone}/100
                </span>
              )}
              <span className="px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-white/90">
                {snapshot.peakMonth!.messages.toLocaleString('en-IN')} messages
              </span>
            </div>
          </motion.div>
        ),
      });
    }

    // 8. One best moment (strictly warm/positive turning point; skipped if none)
    if (snapshot.bestMoment) {
      const bm = snapshot.bestMoment;
      list.push({
        id: 'best-moment',
        durationMs: 5200,
        render: ({ active, settled }) => (
          <motion.div
            initial={shouldReduceMotion || settled ? { opacity: 1 } : { opacity: 0, y: 18 }}
            animate={active || settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.45, ease: MOTION_EASE }}
            className="flex flex-col items-center text-center px-6 max-w-[660px] mx-auto gap-5"
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-[#FFE0E8]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>One warm turning point · {bm.label}</span>
            </span>
            <h2
              style={{
                color: '#FFF7CF',
                textShadow:
                  '0 0 20px rgba(255, 225, 130, 0.65), 0 0 48px rgba(255, 175, 150, 0.35)',
              }}
              className="font-heading font-bold text-[34px] sm:text-[56px] leading-[1.08] tracking-tight"
            >
              {bm.title}
            </h2>
            <p className="text-base sm:text-xl text-white/90 max-w-[480px] leading-relaxed">
              {bm.note}
            </p>
          </motion.div>
        ),
      });
    }

    // 9. Closing slide (3 headline stats + action area)
    list.push({
      id: 'closing',
      durationMs: 5200,
      render: ({ active, settled }) => (
        <motion.div
          initial={shouldReduceMotion || settled ? { opacity: 1 } : { opacity: 0, y: 18 }}
          animate={active || settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.45, ease: MOTION_EASE }}
          className="relative flex flex-col items-center text-center px-6 max-w-[680px] w-full mx-auto gap-6"
        >
          <Burst active={active && !settled} />

          <span className="text-xs font-bold uppercase tracking-widest text-[#FFE0E8]">
            That&apos;s your Cleo Wrapped
          </span>
          <h2 className="font-heading font-bold text-[32px] sm:text-[48px] leading-tight tracking-tight text-white">
            {namesLine}
          </h2>

          {/* 3 Headline Stats (Backlit Diwali Glow) */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 w-full max-w-[540px]">
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/10 border border-white/15 flex flex-col gap-1">
              <span className="text-[10px] sm:text-xs font-semibold text-white/75">Messages</span>
              <span
                style={{
                  color: '#FFF8D6',
                  textShadow: '0 0 18px rgba(255, 224, 120, 0.7)',
                }}
                className="font-heading font-bold text-lg sm:text-2xl tabular-nums"
              >
                {snapshot.totalMessages.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/10 border border-white/15 flex flex-col gap-1">
              <span className="text-[10px] sm:text-xs font-semibold text-white/75">Peak month</span>
              <span
                style={{
                  color: '#FFF0F5',
                  textShadow: '0 0 18px rgba(255, 160, 190, 0.7)',
                }}
                className="font-heading font-bold text-base sm:text-xl truncate"
              >
                {snapshot.peakMonth?.label || '-'}
              </span>
            </div>
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/10 border border-white/15 flex flex-col gap-1">
              <span className="text-[10px] sm:text-xs font-semibold text-white/75">Top streak</span>
              <span
                style={{
                  color: '#EDF5FF',
                  textShadow: '0 0 18px rgba(175, 210, 255, 0.7)',
                }}
                className="font-heading font-bold text-lg sm:text-2xl tabular-nums"
              >
                {snapshot.longestStreakDays ?? 0}d
              </span>
            </div>
          </div>

          {/* Action Area */}
          {perspective === 'owner' ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto mt-2">
              {onOpenShare && (
                <button
                  type="button"
                  onClick={onOpenShare}
                  className="btn-chunky-coral min-h-[48px] px-7 py-3 rounded-full bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <span>{WRAPPED_SHARE_COPY.menuLabel}</span>
                </button>
              )}
              {onFinishToReport ? (
                <button
                  type="button"
                  onClick={() => {
                    exitFullscreenIfActive();
                    onFinishToReport();
                  }}
                  className="min-h-[48px] px-7 py-3 rounded-full bg-white text-[#1C1A33] hover:bg-[#FFE0E8] font-semibold text-sm sm:text-base transition-colors cursor-pointer"
                >
                  Open full report
                </button>
              ) : (
                <Link
                  to={backTo}
                  onClick={exitFullscreenIfActive}
                  className="min-h-[48px] px-7 py-3 rounded-full bg-white text-[#1C1A33] hover:bg-[#FFE0E8] font-semibold text-sm sm:text-base inline-flex items-center justify-center transition-colors"
                >
                  Open full report
                </Link>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 w-full sm:w-auto mt-2">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                <Link
                  to="/signup?from=wrapped"
                  className="btn-chunky-coral min-h-[48px] px-7 py-3 rounded-full bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center"
                >
                  {WRAPPED_SHARE_COPY.guestCtaPrimary}
                </Link>
                <Link
                  to="/privacy"
                  className="min-h-[48px] px-6 py-3 rounded-full border border-white/30 bg-white/10 text-white hover:bg-white/20 font-semibold text-sm sm:text-base inline-flex items-center justify-center transition-colors"
                >
                  {WRAPPED_SHARE_COPY.guestCtaSecondary}
                </Link>
              </div>
              <p className="text-[11px] text-white/60 mt-1">
                {WRAPPED_SHARE_COPY.guestFooterNote}
              </p>
            </div>
          )}
        </motion.div>
      ),
    });

    return list.slice(0, 9);
  }, [snapshot, domain, perspective, shouldReduceMotion, backTo, onOpenShare, onFinishToReport]);

  // Track active slide via IntersectionObserver (>= 60% visible)
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idx = Number(entry.target.getAttribute('data-slide-idx'));
            if (!isNaN(idx)) {
              setActiveIndex(idx);
              setVisitedSlides((prev) => {
                if (prev.has(idx)) return prev;
                const next = new Set(prev);
                next.add(idx);
                return next;
              });
            }
          }
        }
      },
      { root, threshold: 0.6 }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [slides.length]);

  // Pause per-slide progress bar when tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Per-slide timer (5.2s or count duration) -> reveals "Next ↓" pill; never auto-advances
  const isLastSlide = activeIndex >= slides.length - 1;
  const activeSlideDuration = slides[activeIndex]?.durationMs ?? 5200;
  const activeScene = sceneForSlideId(slides[activeIndex]?.id ?? 'intro');

  useEffect(() => {
    setProgressKey((k) => k + 1);
    if (shouldReduceMotion || isLastSlide) {
      setSlideDone(true);
      return;
    }

    setSlideDone(false);
    if (!tabVisible) return;

    const timer = window.setTimeout(() => {
      setSlideDone(true);
    }, activeSlideDuration);

    return () => window.clearTimeout(timer);
  }, [activeIndex, activeSlideDuration, shouldReduceMotion, isLastSlide, tabVisible]);

  const exitFullscreenIfActive = () => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Attempt fullscreen when Wrapped opens (no cleanup exit so React StrictMode double-mount does not exit)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const jumpToSlide = (idx: number) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, idx));
    slideRefs.current[clamped]?.scrollIntoView({
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <DomainTheme domain={snapshot.domain}>
      <div className="relative h-[100dvh] w-full bg-[#1C1A33] text-white overflow-hidden">
        <WrappedBackdrop
          domain={domain}
          reportId={snapshot.id}
          scene={activeScene}
          countPhase={activeScene === 'countup' ? countPhase : 'idle'}
          active={tabVisible}
        />

        {/* Fixed Top Bar: Back Arrow */}
        <header className="fixed top-0 inset-x-0 z-30 px-4 sm:px-6 py-4 flex items-center justify-between pointer-events-none">
          <Link
            to={backTo}
            onClick={exitFullscreenIfActive}
            aria-label={perspective === 'owner' ? 'Back to report' : 'Back to Cleo home'}
            className="pointer-events-auto w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-md flex items-center justify-center text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </Link>
        </header>

        {/* Native Scroll-Snap Container (NO wheel/touch hijacking) */}
        <div
          ref={scrollRef}
          tabIndex={0}
          aria-label="Cleo Wrapped story slides"
          className="relative z-10 h-[100dvh] w-full overflow-y-auto snap-y snap-mandatory scroll-smooth focus:outline-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((slide, idx) => {
            const isActive = activeIndex === idx;
            const isSettled = visitedSlides.has(idx) && activeIndex !== idx;
            return (
              <section
                key={slide.id}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                data-slide-idx={idx}
                className="h-[100dvh] w-full snap-start snap-always relative flex items-center justify-center py-16"
              >
                {slide.render({
                  active: isActive,
                  settled: isSettled,
                  onCountDone: () => setSlideDone(true),
                })}
              </section>
            );
          })}
        </div>

        {/* Bottom Progress Bar + Centered Spring "Next ↓" Pill */}
        <div className="fixed bottom-0 inset-x-0 z-30 px-4 sm:px-6 pb-5 pt-2 pointer-events-none flex flex-col gap-3">
          <div className="flex justify-center">
            <AnimatePresence>
              {!isLastSlide && slideDone && (
                <motion.button
                  type="button"
                  onClick={() => jumpToSlide(activeIndex + 1)}
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={shouldReduceMotion ? { duration: 0.15 } : MOTION_SPRING}
                  className="pointer-events-auto px-4 py-2 rounded-full bg-white text-[#1C1A33] font-semibold text-xs sm:text-sm shadow-lg inline-flex items-center gap-1.5 hover:bg-[#FFE0E8] transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {!shouldReduceMotion && !isLastSlide && !slideDone && (
              <motion.div
                key={`bar-track-${activeIndex}-${progressKey}`}
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: MOTION_EASE }}
                className="w-full h-[3px] rounded-full bg-white/15 overflow-hidden"
              >
                {tabVisible && (
                  <motion.div
                    key={`${activeIndex}-${progressKey}`}
                    className="h-full bg-white origin-left"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: activeSlideDuration / 1000,
                      ease: 'linear',
                    }}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </DomainTheme>
  );
};
