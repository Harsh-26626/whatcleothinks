import React, { useState } from 'react';
import { MonthlyItem, Period, SilenceGap, TurningPoint } from '../../types';
import { getStepSubtitle, normalizePeriods } from '../../utils/formatters';

interface AxisTick {
  primary: string;
  year: string | null;
}

/**
 * Splits a period label like "Jan-Feb 2023" or "Nov 2023-Jan 2024" into
 * a compact primary label ("Jan–Feb") and optional year ("2023" / "'23–'24")
 * so X-axis ticks stay readable without overlapping on long timelines.
 */
function splitPeriodLabel(label: string): AxisTick {
  const trimmed = label.trim();

  // Cross-year range: "Nov 2023-Jan 2024"
  const crossYear = trimmed.match(/^([A-Za-z]+)\s+(\d{4})\s*[-–]\s*([A-Za-z]+)\s+(\d{4})$/);
  if (crossYear) {
    return {
      primary: `${crossYear[1]}–${crossYear[3]}`,
      year: `'${crossYear[2].slice(2)}–'${crossYear[4].slice(2)}`,
    };
  }

  // Same-year range: "Jan-Feb 2023"
  const sameYear = trimmed.match(/^([A-Za-z]+)\s*[-–]\s*([A-Za-z]+)\s+(\d{4})$/);
  if (sameYear) {
    return {
      primary: `${sameYear[1]}–${sameYear[2]}`,
      year: sameYear[3],
    };
  }

  // Single month: "Jul 2023"
  const singleMonth = trimmed.match(/^([A-Za-z]+),?\s+(\d{4})$/);
  if (singleMonth) {
    return {
      primary: singleMonth[1],
      year: singleMonth[2],
    };
  }

  return { primary: trimmed, year: null };
}

interface MonthlyEvolutionProps {
  periods?: Period[];
  monthly?: MonthlyItem[];
  silences?: SilenceGap[];
  turningPoints: TurningPoint[];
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
}) => {
  const [activePoint, setActivePoint] = useState<NormalizedPoint | null>(null);

  // 1. Normalize data from either V2 periods or V1 monthly items
  const rawPoints = React.useMemo(() => {
    return normalizePeriods(periods, monthly);
  }, [periods, monthly]);

  if (rawPoints.length === 0) return null;

  // Real step description for subtitle
  const stepMonths = rawPoints[0]?.months || 1;
  const stepSubtitle = getStepSubtitle(stepMonths);

  // SVG dimensions: expand dynamically with period count so labels never squeeze
  const paddingLeft = 52;
  const paddingRight = 52;
  const paddingTop = 42;
  const paddingBottom = 46;
  const minPointGap = 86;
  const plotWidth = Math.max(696, Math.min(1680, Math.max(0, rawPoints.length - 1) * minPointGap));
  const width = paddingLeft + paddingRight + plotWidth;
  const height = 260;
  const plotHeight = height - paddingTop - paddingBottom;
  const minRenderWidth = Math.max(540, Math.min(1560, rawPoints.length * 76));
  const labelStep = rawPoints.length > 18 ? Math.ceil(rawPoints.length / 15) : 1;

  const maxActivity = Math.max(10, ...rawPoints.map((p) => p.activityPerMonth));

  // Compute coordinates for each point
  const points: NormalizedPoint[] = rawPoints.map((item, idx) => {
    const x =
      rawPoints.length === 1
        ? paddingLeft + plotWidth / 2
        : paddingLeft + (idx / (rawPoints.length - 1)) * plotWidth;

    const yActivity = paddingTop + (1 - item.activityPerMonth / maxActivity) * plotHeight;
    const yTone =
      item.tone !== null ? paddingTop + (1 - item.tone / 100) * plotHeight : null;

    // Check if this point matches a turning point
    const tpIndex = turningPoints.findIndex((tp) => {
      const tpDate = tp.date || tp.month;
      if (!tpDate) return false;
      return tpDate.startsWith(item.start.slice(0, 7)) || item.label.includes(tpDate);
    });

    const isTurningPoint = tpIndex !== -1;
    const tp = isTurningPoint ? turningPoints[tpIndex] : undefined;

    return {
      ...item,
      x,
      yTone,
      yActivity,
      isTurningPoint,
      turningPointIndex: isTurningPoint ? tpIndex + 1 : undefined,
      turningPointTitle: tp?.title,
      turningPointNote: tp?.note,
    };
  });

  // Calculate Tone line segments (handling tone gaps as true gaps, not 0)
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

  // Calculate Activity line path
  const activityPath = points.reduce((acc, p, i) => {
    return i === 0 ? `M ${p.x},${p.yActivity}` : `${acc} L ${p.x},${p.yActivity}`;
  }, '');

  // Activity area fill
  const activityAreaPath = `${activityPath} L ${points[points.length - 1].x},${
    height - paddingBottom
  } L ${points[0].x},${height - paddingBottom} Z`;

  // Compute silence marker x positions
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
    .filter((s) => s.days >= 7); // Show silences >= 7 days

  const tintRotation = [
    'bg-[#FFE5D6]',
    'bg-[#DCEBFF]',
    'bg-[#E9E3FF]',
    'bg-[#FFF3C9]',
    'bg-[#FFE0E8]',
  ];

  return (
    <section
      id="over-time"
      className="p-5 sm:p-8 bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] flex flex-col gap-6 sm:gap-8 scroll-mt-24"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading font-bold text-[24px] sm:text-[34px] text-[#1C1A33] tracking-tight">
            Activity and tone over time
          </h2>
          <span className="text-xs font-semibold px-3 py-1 bg-[#F1EDFF] text-[#1C1A33] rounded-full border border-[#E7E5F0]">
            {stepSubtitle}
          </span>
        </div>
        <p className="text-xs sm:text-base text-[#5A5873] mt-1">
          {stepSubtitle} · Two independent series: <strong>Activity</strong> (messages per month) and{' '}
          <strong>Tone</strong> (0–100, an estimate of emotional temperature).
        </p>
      </div>

      {/* Scroll Hint (mobile always when > 5 periods; desktop when expanded beyond card width) */}
      {(points.length > 5 || minRenderWidth > 940) && (
        <div
          className={`${
            minRenderWidth > 940 ? 'flex' : 'flex sm:hidden'
          } items-center justify-between text-[11px] font-semibold text-[#5A5873] -mb-2`}
        >
          <span>Timeline ({points.length} periods)</span>
          <span className="text-[#CF3A26]">Scroll across timeline →</span>
        </div>
      )}

      {/* SVG Chart Panel */}
      <div className="w-full relative overflow-x-auto touch-scroll py-2">
        <svg
          viewBox={`0 0 ${width} ${height + 28}`}
          style={{ minWidth: `${minRenderWidth}px` }}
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

          {/* 1. Subtle shaded bands for INTENSE periods */}
          {points
            .filter((p) => p.intense)
            .map((p) => {
              const bandWidth = Math.min(56, plotWidth / Math.max(1, points.length));
              return (
                <g key={`intense-${p.index}`} className="cursor-pointer">
                  <rect
                    x={p.x - bandWidth / 2}
                    y={paddingTop}
                    width={bandWidth}
                    height={plotHeight}
                    fill="#CF3A26"
                    fillOpacity="0.08"
                    rx={6}
                  />
                  {/* Subtle 'INTENSE' label above plot */}
                  <rect
                    x={p.x - 24}
                    y={paddingTop - 20}
                    width={48}
                    height={15}
                    rx={7.5}
                    fill="#FFE0E8"
                    stroke="#CF3A26"
                    strokeWidth="1"
                  />
                  <text
                    x={p.x}
                    y={paddingTop - 9}
                    textAnchor="middle"
                    fill="#CF3A26"
                    fontSize="8.5"
                    fontWeight="bold"
                    letterSpacing="0.5"
                  >
                    INTENSE
                  </text>
                  <title>{`${p.label}: Intense period (High activity with dropped or conflicted tone)`}</title>
                </g>
              );
            })}

          {/* 2. Silence Markers from stats.silences */}
          {silenceMarkers.map((s, idx) => (
            <g key={`silence-${idx}`} className="cursor-pointer">
              <line
                x1={s.x}
                y1={paddingTop + 6}
                x2={s.x}
                y2={height - paddingBottom}
                stroke="#8B7FD7"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity="0.8"
              />
              <rect
                x={s.x - 18}
                y={paddingTop + 14}
                width={36}
                height={16}
                rx={8}
                fill="#F1EDFF"
                stroke="#8B7FD7"
                strokeWidth="1"
              />
              <text
                x={s.x}
                y={paddingTop + 25}
                textAnchor="middle"
                fill="#5A5873"
                fontSize="8.5"
                fontWeight="bold"
              >
                ⏸ {s.days}d
              </text>
              <title>{`${s.days} days silence (${s.start} to ${s.end}) · Restarted by ${s.restartedBy}`}</title>
            </g>
          ))}

          {/* 3. Activity Series (Area + Line in Blue/Indigo #3B5BDB) */}
          <path d={activityAreaPath} fill="#3B5BDB" fillOpacity="0.05" />
          <path
            d={activityPath}
            fill="none"
            stroke="#3B5BDB"
            strokeWidth="2"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />

          {/* 4. Tone Series: Rendered as disjoint segments (gaps are genuine gaps) */}
          {toneSegments.map((seg, sIdx) => {
            if (seg.length === 1) {
              // Single isolated point with null neighbors
              return null;
            }
            const segPath = seg.reduce((acc, p, i) => {
              return i === 0 ? `M ${p.x},${p.y}` : `${acc} L ${p.x},${p.y}`;
            }, '');
            return (
              <path
                key={`tone-seg-${sIdx}`}
                d={segPath}
                fill="none"
                stroke="#CF3A26"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

          {/* 5. Points & Turning Point Markers */}
          {points.map((p) => {
            // Check if point has a tone gap
            const hasToneGap = p.tone === null;

            return (
              <g
                key={`pt-${p.index}`}
                className="cursor-pointer group"
                onClick={() => setActivePoint(p)}
                onMouseEnter={() => setActivePoint(p)}
              >
                {/* Activity point dot */}
                <circle
                  cx={p.x}
                  cy={p.yActivity}
                  r={3}
                  fill="#3B5BDB"
                  className="transition-transform group-hover:scale-125"
                />

                {/* Tone Point or Gap Indicator */}
                {!hasToneGap && p.yTone !== null ? (
                  p.isTurningPoint ? (
                    /* Turning Point Coral Circle */
                    <g>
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
                    </g>
                  ) : (
                    /* Regular Tone Point */
                    <circle
                      cx={p.x}
                      cy={p.yTone}
                      r={4.5}
                      fill="#FFFFFF"
                      stroke="#CF3A26"
                      strokeWidth={2.5}
                      className="transition-transform group-hover:scale-125"
                    />
                  )
                ) : (
                  /* Tone Gap Indicator: subtle gray ring */
                  <circle
                    cx={p.x}
                    cy={height - paddingBottom}
                    r={3.5}
                    fill="#F6F6F4"
                    stroke="#A5A3B8"
                    strokeWidth={1.5}
                    strokeDasharray="2 2"
                  >
                    <title>{`${p.label}: Tone gap (insufficient message volume or silence)`}</title>
                  </circle>
                )}

                {/* X-axis Tick Label: compact two-line format to prevent overlap */}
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
                        y={height - paddingBottom + 18}
                        textAnchor="middle"
                        className="text-[11px] sm:text-xs font-semibold fill-[#5A5873]"
                      >
                        {primary}
                      </text>
                      {showYear && (
                        <text
                          x={p.x}
                          y={height - paddingBottom + 32}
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

      {/* Interactive Selected Point Banner (if tapped/hovered) */}
      {activePoint && (
        <div className="p-3.5 sm:p-4 bg-[#F6F6F4] border border-[#E7E5F0] rounded-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#1C1A33] text-sm sm:text-base">
              {activePoint.label}
            </span>
            <span className="text-[#5A5873] font-medium">
              Activity: <strong>{activePoint.activityPerMonth.toLocaleString()} msgs/mo</strong>
            </span>
            <span className="text-[#5A5873] font-medium">
              Tone:{' '}
              {activePoint.tone !== null ? (
                <strong className="text-[#CF3A26]">{activePoint.tone} / 100</strong>
              ) : (
                <span className="text-[#A5A3B8] italic">No data (gap)</span>
              )}
            </span>
            {activePoint.intense && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFE0E8] text-[#CF3A26]">
                Intense
              </span>
            )}
          </div>
          {activePoint.mood && (
            <div className="text-xs text-[#5A5873] italic">
              &ldquo;{activePoint.mood}&rdquo;
            </div>
          )}
        </div>
      )}

      {/* Legend & Explanations */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs font-semibold text-[#5A5873] pt-4 border-t border-[#E7E5F0]">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2">
            <span className="w-4 h-1 bg-[#CF3A26] rounded-full" />
            <span className="text-[#1C1A33]">Tone (0–100, estimate)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-[#3B5BDB]" />
            <span className="text-[#1C1A33]">Activity (msgs / month)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 bg-[#FFE0E8] border border-[#CF3A26] rounded-[3px]" />
            <span className="text-[#1C1A33]">Intense period</span>
          </div>
          {silenceMarkers.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[#8B7FD7]">⏸</span>
              <span className="text-[#1C1A33]">Silence gap (7+ days)</span>
            </div>
          )}
        </div>
        <div className="text-[#5A5873] font-normal leading-relaxed text-[11px] sm:text-xs">
          Tone gaps show as breaks in the line (not zero). Activity reflects messages per month.
        </div>
      </div>

      {/* Silences Summary Bar (if any key silences) */}
      {silenceMarkers.length > 0 && (
        <div className="pt-2">
          <h4 className="text-xs font-bold text-[#1C1A33] uppercase tracking-wider mb-2">
            Key Silences
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {silenceMarkers.slice(0, 3).map((s, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#F6F6F4] rounded-xl border border-[#E7E5F0] text-xs flex items-center justify-between"
              >
                <div>
                  <span className="font-bold text-[#1C1A33]">{s.days} days silence</span>
                  <div className="text-[11px] text-[#5A5873] mt-0.5">
                    {s.start} to {s.end}
                  </div>
                </div>
                <div className="text-[11px] font-semibold text-[#3B5BDB] bg-white px-2 py-1 rounded-lg border border-[#E7E5F0]">
                  Restarted by {s.restartedBy}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Turning Points List */}
      {turningPoints && turningPoints.length > 0 && (
        <div className="mt-2 sm:mt-4 pt-5 sm:pt-6 border-t border-[#E7E5F0]">
          <h3 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33] mb-4 sm:mb-6">
            Turning points
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-6">
            {turningPoints.map((tp, index) => {
              const bgClass = tintRotation[index % tintRotation.length];
              const dateLabel = tp.label || tp.date || tp.month;
              return (
                <div
                  key={index}
                  className={`p-5 sm:p-6 rounded-[18px] sm:rounded-[20px] ${bgClass} flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5 sm:mb-3">
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#CF3A26] text-white flex items-center justify-center font-bold text-xs sm:text-sm shadow-xs">
                        #{index + 1}
                      </div>
                      <span className="text-[11px] sm:text-xs font-bold text-[#1C1A33]/70">
                        {dateLabel}
                      </span>
                    </div>
                    <div className="font-heading font-bold text-base sm:text-lg text-[#1C1A33] mb-1.5 sm:mb-2 leading-snug">
                      {tp.title}
                    </div>
                    <p className="text-xs sm:text-sm text-[#1C1A33]/85 leading-relaxed">
                      {tp.note}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
