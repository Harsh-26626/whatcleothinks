import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { Moon } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Sector, Tooltip } from 'recharts';
import { Participant, ReportStats, DateRange } from '../../types';
import {
  formatReplyTimeInWords,
  formatShortDate,
  hasEnoughInitiationEvents,
} from '../../utils/formatters';
import {
  MOTION_DURATIONS,
  MOTION_EASE,
  MOTION_SPRING,
  MOTION_VIEWPORT,
  useHoverCapable,
} from '../../motion';
import { GrainOverlay } from '../GrainOverlay';
import { Burst, CountUp, DomainMotif, useDomainTheme } from '../shared';

interface StatsDashboardProps {
  stats: ReportStats;
  participants: Participant[];
  dateRange?: DateRange;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TILE_TILTS = [-0.85, 0.7, -0.55, 0.8, -0.65, 0.9, -0.75, 0.6];

interface StatTileProps {
  bgClass: string;
  label: string;
  valueNode: React.ReactNode;
  supporting: string;
  supportingTitle?: string;
  insight: string;
  index: number;
  calm?: boolean;
  externalExpand?: { key: number; open: boolean };
}

const StatTile: React.FC<StatTileProps> = ({
  bgClass,
  label,
  valueNode,
  supporting,
  supportingTitle,
  insight,
  index,
  calm = false,
  externalExpand,
}) => {
  const { theme } = useDomainTheme();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const baseTilt = shouldReduceMotion ? 0 : TILE_TILTS[index % TILE_TILTS.length];

  React.useEffect(() => {
    if (externalExpand && externalExpand.key > 0) {
      setExpanded(externalExpand.open);
    }
  }, [externalExpand]);

  return (
    <motion.button
      type="button"
      onClick={() => setExpanded((prev) => !prev)}
      onDoubleClick={() => {
        if (!shouldReduceMotion) setBurstKey((k) => k + 1);
      }}
      aria-expanded={expanded}
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, rotate: baseTilt }}
      whileInView={{ opacity: 1, y: 0, rotate: baseTilt }}
      viewport={MOTION_VIEWPORT}
      whileHover={canHover && !shouldReduceMotion ? { rotate: 0, y: -3 } : undefined}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
      transition={{
        opacity: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE, delay: shouldReduceMotion ? 0 : index * 0.04 },
        y: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE, delay: shouldReduceMotion ? 0 : index * 0.04 },
        rotate: MOTION_SPRING,
      }}
      className={`relative overflow-visible text-left p-4 sm:p-6 ${bgClass} rounded-[18px] sm:rounded-[20px] flex flex-col justify-between gap-2.5 min-h-[128px] sm:min-h-[150px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-2`}
    >
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden">
        <GrainOverlay />
      </div>
      <Burst triggerKey={burstKey} calm={calm} />

      <div className="relative z-10 flex items-center justify-between gap-2 w-full">
        <span className="text-xs sm:text-sm font-semibold text-[#5A5873] leading-snug">
          {label}
        </span>
        <span
          style={expanded ? { backgroundColor: theme.tint } : undefined}
          className={`text-[10px] font-semibold shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full transition-colors ${
            expanded ? 'text-[#1C1A33]' : 'text-[#5A5873]/70'
          }`}
        >
          {expanded && <DomainMotif calm={calm} size={10} />}
          {expanded ? 'Hide' : 'Tap'}
        </span>
      </div>

      <div className="relative z-10 font-heading font-bold text-[24px] xs:text-[26px] sm:text-[32px] lg:text-[34px] text-[#1C1A33] leading-none tracking-tight tabular-nums whitespace-nowrap flex items-baseline gap-1 min-h-[32px] sm:min-h-[38px]">
        {valueNode}
      </div>

      <div className="relative z-10 w-full">
        <div
          title={supportingTitle || supporting}
          className="text-[11px] sm:text-xs font-medium text-[#5A5873]/85 truncate"
        >
          {supporting}
        </div>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
              className="mt-2 pt-2 border-t border-[#1C1A33]/10 text-[11px] sm:text-xs font-medium text-[#1C1A33] leading-snug"
            >
              {insight}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.button>
  );
};

function formatHourLabel(hour: number): string {
  if (hour === 0) return '12am';
  if (hour < 12) return `${hour}am`;
  if (hour === 12) return '12pm';
  return `${hour - 12}pm`;
}

const renderActiveDonutSlice = (props: any) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius - 1}
      outerRadius={outerRadius + 5}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
      stroke="#FFFFFF"
      strokeWidth={2}
    />
  );
};

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  stats,
  participants,
  dateRange,
}) => {
  const { theme, isCalm } = useDomainTheme();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const myParticipant = participants.find((p) => p.isMe);
  const otherParticipant = participants.find((p) => !p.isMe);
  const myName = myParticipant?.name || 'You';
  const otherName = otherParticipant?.name || 'Them';

  // Heatmap generation
  const allHeatmapDays = useMemo(() => {
    if (!dateRange || !stats.daily) {
      return Array.from({ length: 84 }, (_, i) => ({
        date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
        count: (i * 7) % 50,
      }));
    }

    const [sy, sm, sd] = dateRange.start.slice(0, 10).split('-').map(Number);
    const [ey, em, ed] = dateRange.end.slice(0, 10).split('-').map(Number);
    const current = new Date(Date.UTC(sy, sm - 1, sd));
    const end = new Date(Date.UTC(ey, em - 1, ed));
    const days: { date: string; count: number }[] = [];

    while (current <= end) {
      const dateStr = current.toISOString().slice(0, 10);
      days.push({
        date: dateStr,
        count: stats.daily[dateStr] || 0,
      });
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return days;
  }, [dateRange, stats.daily]);

  // Multi-year chat handling: group by year
  const availableYears = useMemo(() => {
    const set = new Set<string>();
    allHeatmapDays.forEach((d) => {
      const y = d.date.slice(0, 4);
      if (y && !isNaN(Number(y))) set.add(y);
    });
    return Array.from(set).sort();
  }, [allHeatmapDays]);

  const [selectedYear, setSelectedYear] = useState<string>('all');

  const heatmapDays = useMemo(() => {
    if (selectedYear === 'all' || availableYears.length <= 1) {
      return allHeatmapDays;
    }
    return allHeatmapDays.filter((d) => d.date.startsWith(selectedYear));
  }, [allHeatmapDays, selectedYear, availableYears]);

  // Group heatmap days by month (YYYY-MM) with leading weekday offset
  const heatmapMonths = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        label: string;
        offset: number;
        totalCount: number;
        days: { date: string; count: number }[];
      }
    >();

    const showYearInLabel = availableYears.length > 1 && selectedYear === 'all';

    heatmapDays.forEach((d) => {
      const monthKey = d.date.slice(0, 7);
      const [yStr, mStr, dayStr] = d.date.split('-');
      const y = parseInt(yStr, 10);
      const m = parseInt(mStr, 10);
      const dayNum = parseInt(dayStr, 10);

      if (!groups.has(monthKey)) {
        const monthName = SHORT_MONTHS[(m || 1) - 1] || monthKey;
        const label = showYearInLabel ? `${monthName} '${yStr.slice(2)}` : monthName;
        const offset =
          !isNaN(y) && !isNaN(m) && !isNaN(dayNum)
            ? new Date(Date.UTC(y, m - 1, dayNum)).getUTCDay()
            : 0;

        groups.set(monthKey, {
          key: monthKey,
          label,
          offset,
          totalCount: 0,
          days: [],
        });
      }
      const g = groups.get(monthKey)!;
      g.days.push(d);
      g.totalCount += d.count;
    });

    return Array.from(groups.values());
  }, [heatmapDays, availableYears.length, selectedYear]);

  const heatmapRef = useRef<HTMLDivElement>(null);
  const heatmapCardRef = useRef<HTMLDivElement>(null);
  const heatmapInView = useInView(heatmapRef, { once: true, amount: 0.2 });
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);
  const [hoveredDay, setHoveredDay] = useState<{
    date: string;
    count: number;
    x: number;
    y: number;
  } | null>(null);

  const maxDayCount = useMemo(() => {
    return Math.max(1, ...allHeatmapDays.map((d) => d.count));
  }, [allHeatmapDays]);

  const getHeatmapColor = (count: number) => {
    if (count === 0) return '#FFFFFF';
    const ratio = count / maxDayCount;
    if (ratio < 0.2) return '#EEF1FF';
    if (ratio < 0.4) return '#C9D3FF';
    if (ratio < 0.6) return '#94A8FF';
    if (ratio < 0.8) return '#5F7BEA';
    return '#3B5BDB';
  };

  const hourlyRef = useRef<HTMLDivElement>(null);
  const hourlyInView = useInView(hourlyRef, { once: true, amount: 0.25 });
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [activeDonutIdx, setActiveDonutIdx] = useState<number | undefined>(undefined);
  const [allExpanded, setAllExpanded] = useState(false);
  const [expandSignal, setExpandSignal] = useState<{ key: number; open: boolean }>({
    key: 0,
    open: false,
  });
  const [highlightedPeak, setHighlightedPeak] = useState(false);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [emojiBurstKey, setEmojiBurstKey] = useState(0);
  const [activeEmoji, setActiveEmoji] = useState<string | null>(null);

  const hourlyArr = stats.hourly || Array(24).fill(0);
  const maxHour = Math.max(1, ...hourlyArr);
  const peakLateNightHour = useMemo(() => {
    let bestH = 23;
    let bestVal = -1;
    hourlyArr.forEach((v, h) => {
      if ((h >= 22 || h <= 4) && v > bestVal) {
        bestVal = v;
        bestH = h;
      }
    });
    return bestVal > 0 ? bestH : null;
  }, [hourlyArr]);

  // Donut data for share of messages
  const myShare = stats.shareOfVoice?.[myName] ?? 50;
  const otherShare = stats.shareOfVoice?.[otherName] ?? 50;
  const donutData = useMemo(() => {
    const list = Object.entries(stats.shareOfVoice || {}).map(([name, pct]) => {
      const isMe = name === myName;
      return {
        name,
        value: pct,
        color: isMe ? '#3B5BDB' : '#F28C28',
      };
    });
    if (list.length === 0) {
      return [
        { name: myName, value: 50, color: '#3B5BDB' },
        { name: otherName, value: 50, color: '#F28C28' },
      ];
    }
    return list;
  }, [stats.shareOfVoice, myName, otherName]);

  // Reply time data per person (never displays "0m")
  const myReplyData = stats.replyTime?.[myName];
  const otherReplyData = stats.replyTime?.[otherName];
  const myReplyWords = formatReplyTimeInWords(myReplyData?.medianSeconds, stats.replyMedianMinutes?.[myName]);
  const otherReplyWords = formatReplyTimeInWords(otherReplyData?.medianSeconds, stats.replyMedianMinutes?.[otherName]);

  const formatCompactReply = (medianSec?: number, fallbackMin?: number) => {
    const sec = medianSec ?? (fallbackMin !== undefined ? fallbackMin * 60 : 60);
    if (sec < 60) return { num: 1, unit: 'm', prefix: '<', sec, shortText: '<1m' };
    if (sec < 3600) {
      const m = Math.max(1, Math.round(sec / 60));
      return { num: m, unit: 'm', prefix: '', sec, shortText: `~${m}m` };
    }
    const h = Math.max(1, Math.round(sec / 3600));
    return { num: h, unit: 'h', prefix: '', sec, shortText: `~${h}h` };
  };
  const myCompactReply = formatCompactReply(myReplyData?.medianSeconds, stats.replyMedianMinutes?.[myName]);
  const otherCompactReply = formatCompactReply(otherReplyData?.medianSeconds, stats.replyMedianMinutes?.[otherName]);

  // Initiation data per person
  const initiationFacts = stats.facts?.initiation?.overall;
  const myInitiationFact = initiationFacts?.[myName];
  const otherInitiationFact = initiationFacts?.[otherName];
  const totalInitiationEvents =
    (myInitiationFact?.events ?? 0) + (otherInitiationFact?.events ?? 0);
  const isInitiationSufficient =
    initiationFacts !== undefined ? hasEnoughInitiationEvents(totalInitiationEvents) : true;

  const myInitiationPct = myInitiationFact?.pct ?? stats.initiationPct?.[myName] ?? 50;
  const otherInitiationPct = otherInitiationFact?.pct ?? stats.initiationPct?.[otherName] ?? 50;

  const myCount = stats.bySender?.[myName] ?? 0;
  const otherCount = stats.bySender?.[otherName] ?? 0;

  // Derived one-line "what this means" insights using ONLY existing report stats
  const totalDaysSpan = Math.max(1, allHeatmapDays.length);
  const avgPerDay = Math.max(1, Math.round(stats.totalMessages / totalDaysSpan));
  const shareDiff = Math.abs(myShare - otherShare);
  const shareLeader = myShare >= otherShare ? myName : otherName;
  const shareInsight =
    shareDiff <= 6
      ? 'Pretty much a 50-50 tug of war across the whole chat.'
      : `${shareLeader} did ${shareDiff}% more of the texting here.`;

  const initDiff = Math.abs(myInitiationPct - otherInitiationPct);
  const initLeader = myInitiationPct >= otherInitiationPct ? myName : otherName;
  const initInsight = !isInitiationSufficient
    ? `Only ${totalInitiationEvents} restarts after quiet gaps — too early to call who texts first.`
    : initDiff <= 8
    ? 'Neither of you carries the "hey" duty alone — pretty even.'
    : `${initLeader} is usually the one breaking the ice after quiet pauses.`;

  const replyInsight =
    Math.abs(myCompactReply.sec - otherCompactReply.sec) < 60
      ? 'Matched energy — you both reply at roughly the same speed.'
      : myCompactReply.sec < otherCompactReply.sec
      ? "You're quicker on the draw when it's your turn to reply."
      : `${otherName} tends to reply quicker on turn changes.`;

  const streakInsight =
    stats.longestStreakDays >= 14
      ? `${stats.longestStreakDays} straight days without missing a single beat.`
      : `${stats.longestStreakDays} days straight of daily check-ins.`;

  const silenceInsight =
    stats.longestSilenceDays >= 21
      ? `A notable ${stats.longestSilenceDays}-day pause before the chat picked back up.`
      : stats.longestSilenceDays === 0
      ? 'No multi-day silences recorded across this span.'
      : `Your longest breather was ${stats.longestSilenceDays} quiet days.`;

  const busiestInsight = stats.recordDay?.count
    ? `${Math.round(stats.recordDay.count / avgPerDay)}x your daily average (${avgPerDay}/day) — pure chaos day.`
    : 'Peak texting day of the entire chat.';

  const lateNightInsight =
    stats.lateNightPct >= 40
      ? `${stats.lateNightPct}% of this chat happened after 10pm — serious night-owl energy.`
      : `Only ${stats.lateNightPct}% late-night — surprisingly disciplined sleep schedule.`;

  const showCellTooltip = (el: HTMLElement, day: { date: string; count: number }) => {
    if (!heatmapCardRef.current) return;
    const cardRect = heatmapCardRef.current.getBoundingClientRect();
    const cellRect = el.getBoundingClientRect();
    setHoveredDay({
      date: day.date,
      count: day.count,
      x: cellRect.left - cardRect.left + cellRect.width / 2,
      y: cellRect.top - cardRect.top,
    });
  };

  return (
    <section
      id="overview"
      style={{ scrollMarginTop: 'calc(var(--header-height) + 4rem)' }}
      className="flex flex-col gap-6 sm:gap-10"
    >
      {/* Domain-Tinted Stats Intro Strip */}
      <div
        style={{ backgroundColor: theme.accentSoft, borderColor: theme.tintBorder }}
        className="relative overflow-hidden rounded-[18px] sm:rounded-[20px] border px-4 py-3.5 sm:px-5 sm:py-4 flex flex-wrap items-center justify-between gap-3 -mb-1 sm:-mb-3"
      >
        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#1C1A33]">
          <span
            style={{ backgroundColor: theme.tint }}
            className="w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 border border-[#1C1A33]/10"
          >
            <DomainMotif calm={isCalm} size={13} />
          </span>
          <span>{theme.microcopy.statsIntro}</span>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !allExpanded;
            setAllExpanded(next);
            setExpandSignal((s) => ({ key: s.key + 1, open: next }));
          }}
          style={allExpanded ? { backgroundColor: theme.tint, borderColor: theme.tintBorder } : undefined}
          className="px-3 py-1 rounded-full text-[11px] font-semibold border border-[#E7E5F0] bg-white text-[#1C1A33] hover:bg-[#F1EDFF]/60 transition-colors cursor-pointer shrink-0"
        >
          {allExpanded ? "Hide Cleo's takes" : "Show all Cleo's takes"}
        </button>
      </div>

      {/* 1. Stat Tiles Grid: consistent structure, tap to flip/expand insight, double-click for burst */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          index={0}
          calm={isCalm}
          externalExpand={expandSignal}
          bgClass="bg-[#FFE5D6]"
          label="Total messages"
          valueNode={<CountUp value={stats.totalMessages} format />}
          supporting={`${myName} (${myCount.toLocaleString()}) · ${otherName} (${otherCount.toLocaleString()})`}
          insight={`Roughly ${avgPerDay} texts a day across ${totalDaysSpan} days.`}
        />

        <StatTile
          index={1}
          calm={isCalm}
          externalExpand={expandSignal}
          bgClass="bg-[#DCEBFF]"
          label="Share of messages"
          valueNode={
            <>
              <span>
                <CountUp value={myShare} />%
              </span>
              <span className="text-base sm:text-xl font-normal text-[#5A5873]">
                / <CountUp value={otherShare} />%
              </span>
            </>
          }
          supporting={`${myName} / ${otherName}`}
          insight={shareInsight}
        />

        <StatTile
          index={2}
          calm={isCalm}
          externalExpand={expandSignal}
          bgClass="bg-[#E9E3FF]"
          label="Conversation starts"
          valueNode={
            !isInitiationSufficient ? (
              <span className="text-[20px] sm:text-[24px]">Too few</span>
            ) : (
              <>
                <span>
                  <CountUp value={myInitiationPct} />%
                </span>
                <span className="text-base sm:text-xl font-normal text-[#5A5873]">
                  / <CountUp value={otherInitiationPct} />%
                </span>
              </>
            )
          }
          supporting={
            !isInitiationSufficient
              ? `Under 10 starts (${totalInitiationEvents} total)`
              : myInitiationFact && otherInitiationFact
              ? `${myName} (${myInitiationFact.events}) · ${otherName} (${otherInitiationFact.events})`
              : `${myName} / ${otherName}`
          }
          insight={initInsight}
        />

        <StatTile
          index={3}
          calm={isCalm}
          externalExpand={expandSignal}
          bgClass="bg-[#FFF3C9]"
          label="Median reply time"
          valueNode={
            <>
              <span>
                {myCompactReply.prefix}
                <CountUp value={myCompactReply.num} />
                {myCompactReply.unit}
              </span>
              <span className="text-base sm:text-xl font-normal text-[#5A5873]">
                / {otherCompactReply.prefix}
                <CountUp value={otherCompactReply.num} />
                {otherCompactReply.unit}
              </span>
            </>
          }
          supporting={`${myName}: ${myCompactReply.shortText} · ${otherName}: ${otherCompactReply.shortText}`}
          supportingTitle={`${myName}: ${myReplyWords} · ${otherName}: ${otherReplyWords} (turn changes only)`}
          insight={replyInsight}
        />

        <StatTile
          index={4}
          calm={isCalm}
          externalExpand={expandSignal}
          bgClass="bg-[#FFE0E8]"
          label="Longest streak"
          valueNode={
            <>
              <CountUp value={stats.longestStreakDays} />
              <span className="text-sm sm:text-lg font-normal text-[#5A5873]">days</span>
            </>
          }
          supporting="Consecutive active days"
          insight={streakInsight}
        />

        <StatTile
          index={5}
          calm={true}
          externalExpand={expandSignal}
          bgClass="bg-[#FFE5D6]"
          label="Longest silence"
          valueNode={
            <>
              <CountUp value={stats.longestSilenceDays} />
              <span className="text-sm sm:text-lg font-normal text-[#5A5873]">days</span>
            </>
          }
          supporting="Longest gap between messages"
          insight={silenceInsight}
        />

        <StatTile
          index={6}
          calm={isCalm}
          externalExpand={expandSignal}
          bgClass="bg-[#DCEBFF]"
          label="Busiest day"
          valueNode={
            <>
              <CountUp value={stats.recordDay?.count ?? 0} format />
              <span className="text-sm sm:text-lg font-normal text-[#5A5873]">msgs</span>
            </>
          }
          supporting={stats.recordDay?.date ? formatShortDate(stats.recordDay.date) : 'Single day peak'}
          insight={busiestInsight}
        />

        <StatTile
          index={7}
          calm={isCalm}
          externalExpand={expandSignal}
          bgClass="bg-[#E9E3FF]"
          label="Messages 10pm to 4am"
          valueNode={
            <>
              <CountUp value={stats.lateNightPct} />%
            </>
          }
          supporting="Late-night share"
          insight={lateNightInsight}
        />
      </div>

      {/* 2. Middle Row: Share of Messages Donut & Month-Grouped Calendar Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Share of Messages Donut */}
        <div className="p-5 sm:p-8 bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] flex flex-col justify-between">
          <div>
            <h3 className="font-heading font-bold text-lg sm:text-[22px] text-[#1C1A33]">
              Share of messages
            </h3>
            <p className="text-xs sm:text-sm text-[#5A5873] mt-1">
              Who held the mic in this conversation.
            </p>
          </div>

          <div className="w-full h-44 sm:h-48 my-2 relative">
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-heading font-bold text-base sm:text-lg text-[#1C1A33] tabular-nums leading-tight">
                {myShare} / {otherShare}
              </span>
              <span className="text-[10px] font-semibold text-[#5A5873] uppercase tracking-wider mt-0.5">
                % split
              </span>
            </div>

            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={3}
                  dataKey="value"
                  activeIndex={activeDonutIdx}
                  activeShape={canHover && !shouldReduceMotion ? renderActiveDonutSlice : undefined}
                  onMouseEnter={(_, idx) => canHover && setActiveDonutIdx(idx)}
                  onMouseLeave={() => setActiveDonutIdx(undefined)}
                  isAnimationActive={!shouldReduceMotion}
                >
                  {donutData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: number, name: string) => [`${val}%`, name]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '12px',
                    border: '1px solid #E7E5F0',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 pt-3 border-t border-[#E7E5F0] text-xs sm:text-sm font-semibold">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#3B5BDB] shrink-0" />
              <span className="text-[#1C1A33]">
                {myName} ({myShare}%)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#F28C28] shrink-0" />
              <span className="text-[#1C1A33]">
                {otherName} ({otherShare}%)
              </span>
            </div>
          </div>
        </div>

        {/* Calendar Heatmap (Month-grouped, month-label hover highlight, cell tooltips, ripple-in) */}
        <div
          ref={heatmapCardRef}
          className="lg:col-span-2 p-5 sm:p-8 bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] flex flex-col justify-between relative"
        >
          <AnimatePresence>
            {hoveredDay && (
              <motion.div
                key={hoveredDay.date}
                initial={{ opacity: 0, y: 4, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 2, scale: 0.96 }}
                transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                style={{ left: hoveredDay.x, top: hoveredDay.y - 8 }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-30 px-2.5 py-1 rounded-lg bg-[#1C1A33] text-white text-[11px] font-semibold whitespace-nowrap shadow-md"
              >
                {formatShortDate(hoveredDay.date)} · {hoveredDay.count}{' '}
                {hoveredDay.count === 1 ? 'msg' : 'msgs'}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-heading font-bold text-lg sm:text-[22px] text-[#1C1A33]">
                Daily activity
              </h3>
              <p className="text-xs sm:text-sm text-[#5A5873] mt-0.5 sm:mt-1">
                Every active day and quiet pause, shaded from zero to peak.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stats.recordDay?.date && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !highlightedPeak;
                    setHighlightedPeak(next);
                    if (next) {
                      setSelectedYear('all');
                    }
                  }}
                  style={
                    highlightedPeak
                      ? { backgroundColor: theme.tint, borderColor: theme.tintBorder }
                      : undefined
                  }
                  className="px-2.5 py-1 rounded-full text-xs font-semibold border border-[#E7E5F0] bg-white text-[#1C1A33] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <DomainMotif calm={isCalm} size={11} />
                  <span>Peak: {formatShortDate(stats.recordDay.date)}</span>
                </button>
              )}

              {availableYears.length > 1 && (
                <div className="flex items-center gap-1.5 p-1 bg-[#F1EDFF] rounded-lg">
                  <button
                    onClick={() => setSelectedYear('all')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                      selectedYear === 'all'
                        ? 'bg-white text-[#1C1A33] shadow-xs'
                        : 'text-[#5A5873] hover:text-[#1C1A33]'
                    }`}
                  >
                    All
                  </button>
                  {availableYears.map((year) => (
                    <button
                      key={year}
                      onClick={() => setSelectedYear(year)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                        selectedYear === year
                          ? 'bg-white text-[#1C1A33] shadow-xs'
                          : 'text-[#5A5873] hover:text-[#1C1A33]'
                      }`}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div
            ref={heatmapRef}
            onMouseLeave={() => {
              setHoveredDay(null);
              setHoveredMonthKey(null);
            }}
            className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3.5 sm:gap-4 py-4 sm:py-6"
          >
            {heatmapMonths.map((month, mIdx) => {
              const isMonthActive = hoveredMonthKey === month.key;
              const isDimmed = hoveredMonthKey !== null && !isMonthActive;
              return (
                <div
                  key={month.key}
                  className={`flex flex-col gap-1.5 min-w-0 transition-opacity duration-150 ${
                    isDimmed ? 'opacity-50' : 'opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    onMouseEnter={() => canHover && setHoveredMonthKey(month.key)}
                    onMouseLeave={() => setHoveredMonthKey((prev) => (prev === month.key ? null : prev))}
                    onFocus={() => setHoveredMonthKey(month.key)}
                    onBlur={() => setHoveredMonthKey(null)}
                    title={`${month.label}: ${month.totalCount.toLocaleString()} messages`}
                    className={`self-start text-[11px] font-semibold transition-colors rounded px-1 -ml-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1C1A33] ${
                      isMonthActive ? 'text-[#3B5BDB]' : 'text-[#5A5873]'
                    }`}
                  >
                    {month.label}
                  </button>
                  <div className="grid grid-cols-7 gap-[3px]">
                    {Array.from({ length: month.offset }).map((_, emptyIdx) => (
                      <span key={`empty-${emptyIdx}`} className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    ))}
                    {month.days.map((day, dIdx) => {
                      const rippleDelay = shouldReduceMotion
                        ? 0
                        : Math.min(0.42, mIdx * 0.03 + dIdx * 0.008);
                      const isPeakCell =
                        highlightedPeak && stats.recordDay?.date === day.date;
                      return (
                        <motion.button
                          key={day.date}
                          type="button"
                          aria-label={`${formatShortDate(day.date)}: ${day.count} messages`}
                          onMouseEnter={(e) => canHover && showCellTooltip(e.currentTarget, day)}
                          onFocus={(e) => showCellTooltip(e.currentTarget, day)}
                          onBlur={() => setHoveredDay(null)}
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.75 }}
                          animate={
                            heatmapInView
                              ? {
                                  opacity: 1,
                                  scale: isPeakCell ? 1.25 : isMonthActive && day.count > 0 ? 1.08 : 1,
                                }
                              : { opacity: 0, scale: shouldReduceMotion ? 1 : 0.75 }
                          }
                          transition={{
                            duration: MOTION_DURATIONS.fast,
                            delay: isMonthActive || isPeakCell ? 0 : rippleDelay,
                            ease: MOTION_EASE,
                          }}
                          className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[2.5px] border border-[#E7E5F0]/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1C1A33] ${
                            isPeakCell
                              ? 'ring-2 ring-[#CF3A26]'
                              : isMonthActive && day.count > 0
                              ? 'ring-1 ring-[#3B5BDB]/60'
                              : canHover
                              ? 'hover:ring-1 hover:ring-[#1C1A33]/60'
                              : ''
                          }`}
                          style={{ backgroundColor: getHeatmapColor(day.count) }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 5-step Blue Legend */}
          <div className="flex flex-wrap items-center justify-between text-[11px] sm:text-xs font-semibold text-[#5A5873] pt-3 sm:pt-4 border-t border-[#E7E5F0] gap-2">
            <span>
              {selectedYear === 'all'
                ? dateRange?.start
                  ? formatShortDate(dateRange.start)
                  : 'Start'
                : `1 Jan ${selectedYear}`}
            </span>
            <div className="flex items-center gap-1.5">
              <span>Fewer</span>
              <span className="w-3 h-3 rounded-[2px] bg-white border border-[#E7E5F0]" title="0 messages" />
              <span className="w-3 h-3 rounded-[2px] bg-[#EEF1FF]" title="Low" />
              <span className="w-3 h-3 rounded-[2px] bg-[#C9D3FF]" title="Medium-Low" />
              <span className="w-3 h-3 rounded-[2px] bg-[#94A8FF]" title="Medium" />
              <span className="w-3 h-3 rounded-[2px] bg-[#5F7BEA]" title="Medium-High" />
              <span className="w-3 h-3 rounded-[2px] bg-[#3B5BDB]" title="Peak" />
              <span>More messages</span>
            </div>
            <span>
              {selectedYear === 'all'
                ? dateRange?.end
                  ? formatShortDate(dateRange.end)
                  : 'End'
                : `31 Dec ${selectedYear}`}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Hourly Chart with Moon Badges on Late-Night Bars & Interactive Hover Tooltips */}
      <div className="p-5 sm:p-8 bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] flex flex-col gap-4 sm:gap-5">
        <div>
          <h3 className="font-heading font-bold text-lg sm:text-[22px] text-[#1C1A33]">
            Messages by hour of the day
          </h3>
          <p className="text-xs sm:text-sm text-[#5A5873] mt-1">
            When you actually talk across 24 hours. Late-night hours (10pm–4am) glow coral.
          </p>
        </div>

        {/* Bar chart container */}
        <div
          ref={hourlyRef}
          onMouseLeave={() => setHoveredHour(null)}
          className="h-40 sm:h-48 flex items-end justify-between gap-1 sm:gap-1.5 pt-8 sm:pt-10 pb-2 border-b border-[#E7E5F0]"
        >
          {hourlyArr.map((count, hour) => {
            const heightPct = Math.max(6, (count / maxHour) * 100);
            const isLateNight = hour >= 22 || hour <= 4;
            const isHovered = hoveredHour === hour;
            const showMoonBadge = isLateNight && count > 0;

            return (
              <div
                key={hour}
                tabIndex={0}
                role="img"
                aria-label={`${formatHourLabel(hour)}: ${count} messages`}
                onMouseEnter={() => canHover && setHoveredHour(hour)}
                onFocus={() => setHoveredHour(hour)}
                onBlur={() => setHoveredHour((prev) => (prev === hour ? null : prev))}
                className="flex-1 flex flex-col items-center justify-end h-full group relative focus:outline-none"
              >
                <AnimatePresence>
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0, y: 4, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 2, scale: 0.94 }}
                      transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                      style={{ bottom: `calc(${heightPct}% + ${showMoonBadge ? 18 : 6}px)` }}
                      className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 px-2 py-1 rounded-lg bg-[#1C1A33] text-white text-[11px] font-semibold whitespace-nowrap shadow-md"
                    >
                      {formatHourLabel(hour)} · {count.toLocaleString()}
                    </motion.div>
                  )}
                </AnimatePresence>

                {showMoonBadge && (
                  <span
                    aria-hidden="true"
                    className={`mb-1 inline-flex items-center justify-center rounded-full ${
                      peakLateNightHour === hour
                        ? 'w-4 h-4 bg-[#FFE0E8] text-[#CF3A26]'
                        : 'text-[#CF3A26]/75'
                    }`}
                  >
                    <Moon className="w-2.5 h-2.5" strokeWidth={2.5} />
                  </span>
                )}

                <motion.div
                  className="w-full rounded-t-sm sm:rounded-t-md origin-bottom transition-opacity duration-150"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: isLateNight ? '#CF3A26' : '#CFC3FF',
                    opacity: hoveredHour !== null && !isHovered ? 0.6 : 1,
                  }}
                  initial={shouldReduceMotion ? { opacity: 0 } : { scaleY: 0 }}
                  animate={
                    hourlyInView
                      ? { opacity: hoveredHour !== null && !isHovered ? 0.6 : 1, scaleY: 1 }
                      : { opacity: 0, scaleY: shouldReduceMotion ? 1 : 0 }
                  }
                  transition={{
                    scaleY: {
                      duration: MOTION_DURATIONS.base,
                      delay: shouldReduceMotion ? 0 : hour * 0.015,
                      ease: MOTION_EASE,
                    },
                    opacity: { duration: MOTION_DURATIONS.fast },
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Hour Axis & Legend */}
        <div className="flex items-center justify-between text-[10px] sm:text-xs font-semibold text-[#5A5873]">
          <span>12am</span>
          <span>3am</span>
          <span>6am</span>
          <span>9am</span>
          <span>12pm</span>
          <span>3pm</span>
          <span>6pm</span>
          <span>9pm</span>
          <span>11pm</span>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs font-semibold text-[#5A5873] pt-2">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-[3px] bg-[#CF3A26] shrink-0" />
            <span className="text-[#1C1A33] inline-flex items-center gap-1">
              10pm to 4am (late night)
              <Moon className="w-3 h-3 text-[#CF3A26]" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-[3px] bg-[#CFC3FF] shrink-0" />
            <span className="text-[#1C1A33]">Daytime & evening</span>
          </div>
        </div>
      </div>

      {/* 4. Interactive Top Words and Emojis */}
      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <Burst triggerKey={emojiBurstKey} calm={isCalm} />

        <div className="p-5 sm:p-8 bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] flex flex-col gap-5 sm:gap-6">
          <div className="flex items-center justify-between border-b border-[#E7E5F0] pb-3 sm:pb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-full bg-[#F28C28] shrink-0" />
              <h4 className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33]">
                {otherName}
              </h4>
            </div>
            <span
              style={{ backgroundColor: theme.tint }}
              className="text-[10px] sm:text-xs font-semibold text-[#1C1A33] px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
            >
              <DomainMotif calm={isCalm} size={11} />
              Signature vocab
            </span>
          </div>

          <div>
            <div className="text-xs font-bold text-[#5A5873] uppercase tracking-wider mb-2.5 sm:mb-3">
              Most used words
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {(stats.topWords[otherName] || []).map((word, i) => {
                const isSelected = selectedWord === `other-${word}`;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedWord(isSelected ? null : `other-${word}`)}
                    style={
                      isSelected
                        ? { backgroundColor: theme.tint, borderColor: theme.tintBorder }
                        : undefined
                    }
                    className={`px-2.5 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'text-[#1C1A33] scale-105'
                        : 'bg-[#F1EDFF] border-transparent text-[#1C1A33]'
                    }`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#E7E5F0]">
            <div className="text-xs font-bold text-[#5A5873] uppercase tracking-wider mb-2.5 sm:mb-3">
              Most used emojis
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-2xl sm:text-3xl">
              {(stats.topEmojis[otherName] || []).map((emoji, i) => {
                const isChosen = activeEmoji === `other-${emoji}`;
                return (
                  <button
                    key={i}
                    type="button"
                    title={emoji}
                    onClick={() => {
                      setActiveEmoji(isChosen ? null : `other-${emoji}`);
                      if (!isCalm && !shouldReduceMotion) setEmojiBurstKey((k) => k + 1);
                    }}
                    style={isChosen ? { backgroundColor: theme.tint } : undefined}
                    className={`px-1.5 py-0.5 rounded-xl transition-transform cursor-pointer ${
                      canHover ? 'hover:scale-115' : ''
                    } ${isChosen ? 'scale-110' : ''}`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-8 bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] flex flex-col gap-5 sm:gap-6">
          <div className="flex items-center justify-between border-b border-[#E7E5F0] pb-3 sm:pb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-full bg-[#3B5BDB] shrink-0" />
              <h4 className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33]">
                {myName} (You)
              </h4>
            </div>
            <span
              style={{ backgroundColor: theme.tint }}
              className="text-[10px] sm:text-xs font-semibold text-[#1C1A33] px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
            >
              <DomainMotif calm={isCalm} size={11} />
              Signature vocab
            </span>
          </div>

          <div>
            <div className="text-xs font-bold text-[#5A5873] uppercase tracking-wider mb-2.5 sm:mb-3">
              Most used words
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {(stats.topWords[myName] || []).map((word, i) => {
                const isSelected = selectedWord === `me-${word}`;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedWord(isSelected ? null : `me-${word}`)}
                    style={
                      isSelected
                        ? { backgroundColor: theme.tint, borderColor: theme.tintBorder }
                        : undefined
                    }
                    className={`px-2.5 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'text-[#1C1A33] scale-105'
                        : 'bg-[#DCEBFF] border-transparent text-[#1C1A33]'
                    }`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#E7E5F0]">
            <div className="text-xs font-bold text-[#5A5873] uppercase tracking-wider mb-2.5 sm:mb-3">
              Most used emojis
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-2xl sm:text-3xl">
              {(stats.topEmojis[myName] || []).map((emoji, i) => {
                const isChosen = activeEmoji === `me-${emoji}`;
                return (
                  <button
                    key={i}
                    type="button"
                    title={emoji}
                    onClick={() => {
                      setActiveEmoji(isChosen ? null : `me-${emoji}`);
                      if (!isCalm && !shouldReduceMotion) setEmojiBurstKey((k) => k + 1);
                    }}
                    style={isChosen ? { backgroundColor: theme.tint } : undefined}
                    className={`px-1.5 py-0.5 rounded-xl transition-transform cursor-pointer ${
                      canHover ? 'hover:scale-115' : ''
                    } ${isChosen ? 'scale-110' : ''}`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
