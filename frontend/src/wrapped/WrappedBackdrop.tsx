import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  createSeededRng,
  getWrappedBackgroundTheme,
  type WrappedBackgroundDomain,
  type WrappedScene,
} from './backgroundThemes';

export type CountPhase = 'idle' | 'climbing' | 'hold' | 'landed';

interface MotifSpec {
  id: number;
  x: number;
  y: number;
  size: number;
  opacity: number;
  colorIdx: number;
  filled: boolean;
  variant: number;
  delay: number;
  driftY: number;
  driftX: number;
  rotate: number;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

function buildMotifs(reportId: string, count: number): MotifSpec[] {
  const rng = createSeededRng(reportId || 'cleo-wrapped');
  const list: MotifSpec[] = [];
  const sizes = [12, 16, 22, 28, 34];

  for (let i = 0; i < count; i++) {
    // Keep motifs slightly away from the dead-center 35-65% x / 38-62% y text zone unless sparse
    let x = 6 + rng() * 88;
    let y = 8 + rng() * 84;
    if (x > 34 && x < 66 && y > 36 && y < 64) {
      x = i % 2 === 0 ? 8 + rng() * 22 : 70 + rng() * 22;
    }

    list.push({
      id: i,
      x,
      y,
      size: sizes[Math.floor(rng() * sizes.length)],
      opacity: 0.1 + rng() * 0.15, // 10% to 25%
      colorIdx: Math.floor(rng() * 4),
      filled: rng() > 0.45,
      variant: Math.floor(rng() * 5),
      delay: rng() * 1.4,
      driftY: -(12 + rng() * 18),
      driftX: (rng() - 0.5) * 14,
      rotate: (rng() - 0.5) * 16,
    });
  }
  return list;
}

const HeartSvg: React.FC<{ size: number; color: string; filled: boolean }> = ({
  size,
  color,
  filled,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 20.5C12 20.5 4 14.8 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.3 12 6.5C12.6 5.3 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 14.8 12 20.5 12 20.5Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={filled ? 0 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SparkleSvg: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
      fill={color}
    />
  </svg>
);

const StarStickerSvg: React.FC<{ size: number; color: string; filled: boolean }> = ({
  size,
  color,
  filled,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 3L14.7 8.6L21 9.5L16.4 13.9L17.5 20.1L12 17.2L6.5 20.1L7.6 13.9L3 9.5L9.3 8.6L12 3Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </svg>
);

const SquiggleSvg: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size * 1.4} height={size * 0.6} viewBox="0 0 32 14" fill="none" aria-hidden="true">
    <path
      d="M2 9C6 3 10 11 15 6C20 1 25 11 30 5"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

const ChatBubbleSvg: React.FC<{ size: number; color: string; filled: boolean; typing?: boolean }> = ({
  size,
  color,
  filled,
  typing = false,
}) => (
  <svg width={size * 1.25} height={size} viewBox="0 0 28 22" fill="none" aria-hidden="true">
    <path
      d="M4 3H24C25.1 3 26 3.9 26 5V15C26 16.1 25.1 17 24 17H10L5 21V17H4C2.9 17 2 16.1 2 15V5C2 3.9 2.9 3 4 3Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={filled ? 0 : 1.8}
      strokeLinejoin="round"
    />
    {typing && (
      <>
        <circle cx="9" cy="10" r="1.4" fill={filled ? '#1C1A33' : color} />
        <circle cx="14" cy="10" r="1.4" fill={filled ? '#1C1A33' : color} />
        <circle cx="19" cy="10" r="1.4" fill={filled ? '#1C1A33' : color} />
      </>
    )}
  </svg>
);

const CrescentMoonSvg: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M20.2 14.8A8.5 8.5 0 0 1 9.2 3.8A8.5 8.5 0 1 0 20.2 14.8Z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={color}
      fillOpacity="0.22"
    />
  </svg>
);

function renderDomainMotif(
  domain: WrappedBackgroundDomain,
  scene: WrappedScene,
  spec: MotifSpec,
  color: string,
  allowHeart = true
) {
  if (scene === 'lateNight') {
    return spec.variant % 4 === 0 ? (
      <CrescentMoonSvg size={spec.size * 0.95} color={color} />
    ) : (
      <SparkleSvg size={spec.size * 0.55} color={color} />
    );
  }

  if (scene === 'sparks') {
    return spec.variant % 2 === 0 ? (
      <SparkleSvg size={spec.size * 0.65} color={color} />
    ) : domain === 'romance' ? (
      <span
        className="block rounded-full blur-[2px]"
        style={{
          width: Math.max(8, spec.size * 0.55),
          height: Math.max(8, spec.size * 0.55),
          background: 'radial-gradient(circle, #FFB899 0%, transparent 72%)',
        }}
      />
    ) : (
      <span
        className="block rounded-full"
        style={{
          width: Math.max(5, spec.size * 0.28),
          height: Math.max(5, spec.size * 0.28),
          backgroundColor: color,
        }}
      />
    );
  }

  if (domain === 'romance') {
    if ((spec.variant === 0 || spec.variant === 1) && allowHeart) {
      return <HeartSvg size={spec.size} color={color} filled={spec.filled} />;
    }
    if (spec.variant === 2) {
      return <SparkleSvg size={spec.size * 0.65} color={color} />;
    }
    const warmBokehPalette = ['#FF9BB0', '#FFB899', '#FFE7A8'];
    const bokehTint = warmBokehPalette[spec.colorIdx % warmBokehPalette.length];
    return (
      <span
        className="block rounded-full blur-[2px]"
        style={{
          width: spec.size * 0.95,
          height: spec.size * 0.95,
          background: `radial-gradient(circle, ${bokehTint} 0%, transparent 72%)`,
        }}
      />
    );
  }

  if (domain === 'friendship') {
    if (spec.variant === 0) return <StarStickerSvg size={spec.size} color={color} filled={spec.filled} />;
    if (spec.variant === 1) return <SquiggleSvg size={spec.size} color={color} />;
    if (spec.variant === 2) {
      return (
        <span
          className="font-heading font-bold leading-none select-none"
          style={{ fontSize: spec.size * 0.85, color }}
        >
          +
        </span>
      );
    }
    if (spec.variant === 3) {
      return (
        <svg width={spec.size} height={spec.size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" />
          <circle cx="9" cy="10" r="1.2" fill={color} />
          <circle cx="15" cy="10" r="1.2" fill={color} />
          <path d="M8.5 14C9.5 16 14.5 16 15.5 14" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <span
        className="block rounded-full"
        style={{ width: spec.size * 0.45, height: spec.size * 0.45, backgroundColor: color }}
      />
    );
  }

  if (domain === 'group') {
    if (spec.variant === 0 || spec.variant === 1) {
      return (
        <ChatBubbleSvg
          size={spec.size * 0.9}
          color={color}
          filled={spec.filled}
          typing={spec.variant === 1}
        />
      );
    }
    if (spec.variant === 2) {
      return (
        <span className="inline-flex items-center -space-x-1.5">
          <span className="w-3.5 h-3.5 rounded-full border border-white/50" style={{ backgroundColor: color }} />
          <span className="w-3.5 h-3.5 rounded-full border border-white/50 bg-[#DCEBFF]" />
        </span>
      );
    }
    return (
      <span
        className="block rounded-full"
        style={{ width: Math.max(6, spec.size * 0.35), height: Math.max(6, spec.size * 0.35), backgroundColor: color }}
      />
    );
  }

  return <SparkleSvg size={spec.size * 0.7} color={color} />;
}

export interface WrappedBackdropProps {
  domain: WrappedBackgroundDomain;
  reportId?: string;
  scene?: WrappedScene;
  countPhase?: CountPhase;
  active?: boolean;
  /** When true, positions relative to parent container (for /dev/wrapped-backgrounds preview grid). */
  contained?: boolean;
}

export const WrappedBackdrop: React.FC<WrappedBackdropProps> = ({
  domain,
  reportId = 'cleo-wrapped',
  scene = 'intro',
  countPhase = 'idle',
  active = true,
  contained = false,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const isMobile = useIsMobileViewport();
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const theme = getWrappedBackgroundTheme(domain);
  const motifCount = contained ? 7 : isMobile ? 8 : 13;
  const motifs = useMemo(() => buildMotifs(reportId, motifCount), [reportId, motifCount]);

  const animateMotion = !shouldReduceMotion && tabVisible && active;
  const isLateNight = scene === 'lateNight';
  const isSparse = scene === 'intro';
  const isPeak = scene === 'peak';
  const isClosing = scene === 'closing';
  const isCountup = scene === 'countup';

  const speedMultiplier =
    isCountup && countPhase === 'climbing' ? 0.55 : isCountup && countPhase === 'landed' ? 0.8 : 1;

  const primaryGlowOpacity = isCountup
    ? countPhase === 'landed'
      ? 0.98
      : countPhase === 'hold'
        ? 0.26
        : 0.74
    : isPeak
      ? 0.95
      : isLateNight
        ? 0.35
        : isClosing
          ? 0.8
          : 0.55;

  const primaryGlowScale = isCountup
    ? countPhase === 'landed'
      ? 1.28
      : countPhase === 'hold'
        ? 0.82
        : 1.05
    : isPeak
      ? 1.16
      : 1;

  const secondaryGlowOpacity = isCountup
    ? countPhase === 'landed'
      ? 0.85
      : countPhase === 'hold'
        ? 0.22
        : 0.58
    : isLateNight
      ? 0.25
      : 0.6;

  const centerMotifOpacity = isCountup
    ? countPhase === 'landed'
      ? 0.17
      : countPhase === 'hold'
        ? 0.04
        : 0.1
    : isPeak
      ? 0.14
      : 0.08;

  const centerMotifScale = isCountup
    ? countPhase === 'landed'
      ? 1.1
      : countPhase === 'hold'
        ? 0.92
        : 1.02
    : isPeak
      ? 1.06
      : 1;

  return (
    <div
      aria-hidden="true"
      style={{
        background: isLateNight ? theme.lateNightGradient : theme.baseGradient,
        transition: 'background 600ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`${contained ? 'absolute inset-0' : 'fixed inset-0'
        } z-0 pointer-events-none overflow-hidden`}
    >
      {/* Max 2 Soft Colored Support Glows */}
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[72%] max-w-[540px] h-[52%] rounded-full blur-3xl will-change-transform"
        style={{ background: theme.primaryGlow }}
        animate={{
          opacity: primaryGlowOpacity,
          scale: primaryGlowScale,
        }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.div
        className="absolute -bottom-16 -right-12 w-[50%] max-w-[380px] h-[44%] rounded-full blur-3xl will-change-transform"
        style={{ background: theme.secondaryGlow }}
        animate={{ opacity: secondaryGlowOpacity }}
        transition={{ duration: 0.55 }}
      />

      {/* Romance Optional Off-Center Blurred Heart Glow - Intro & Closing ONLY (soft warm light, 5-6% opacity, slow 14s pulse) */}
      {domain === 'romance' && (scene === 'intro' || scene === 'closing') && (
        <motion.div
          className="absolute -top-[16%] -right-[18%] w-[88%] max-w-[620px] aspect-square flex items-center justify-center blur-3xl will-change-transform pointer-events-none"
          initial={{ opacity: theme.intensity?.heroGlowOpacity ?? 0.055 }}
          animate={
            animateMotion
              ? {
                opacity: [
                  (theme.intensity?.heroGlowOpacity ?? 0.055) * 0.85,
                  (theme.intensity?.heroGlowOpacity ?? 0.055) * 1.1,
                  (theme.intensity?.heroGlowOpacity ?? 0.055) * 0.85,
                ],
                scale: [1, 1.04, 1],
              }
              : { opacity: theme.intensity?.heroGlowOpacity ?? 0.055, scale: 1 }
          }
          transition={
            animateMotion
              ? { duration: 14, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.6 }
          }
        >
          <svg viewBox="0 0 200 180" className="w-full h-full text-[#FF9BB0]" fill="currentColor">
            <path d="M100 165C100 165 20 114 20 62C20 35 42 15 67 15C83 15 94 23 100 35C106 23 117 15 133 15C158 15 180 35 180 62C180 114 100 165 100 165Z" />
          </svg>
        </motion.div>
      )}

      {domain === 'friendship' && !isLateNight && (
        <>
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            animate={{
              opacity: isCountup ? centerMotifOpacity : isPeak ? 0.14 : 0.07,
              scale: centerMotifScale,
              rotate: animateMotion ? 360 : 0,
            }}
            transition={
              animateMotion
                ? { rotate: { duration: 60, repeat: Infinity, ease: 'linear' }, opacity: { duration: 0.6 } }
                : { duration: 0.6 }
            }
          >
            <svg viewBox="0 0 200 200" className="w-[78%] max-w-[480px] text-[#FFF3C9]" stroke="currentColor">
              {Array.from({ length: 12 }).map((_, idx) => (
                <line
                  key={idx}
                  x1="100"
                  y1="14"
                  x2="100"
                  y2="46"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  transform={`rotate(${idx * 30} 100 100)`}
                />
              ))}
            </svg>
          </motion.div>

          {/* Corner Chai-Cup Doodle Outline */}
          <svg
            viewBox="0 0 48 48"
            fill="none"
            className="absolute bottom-14 left-5 sm:left-10 w-10 h-10 sm:w-12 sm:h-12 text-[#FFE5D6] opacity-20"
          >
            <path
              d="M10 20H30V31C30 35.4 26.4 39 22 39H18C13.6 39 10 35.4 10 31V20Z"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path d="M30 22H34C36.2 22 38 23.8 38 26C38 28.2 36.2 30 34 30H30" stroke="currentColor" strokeWidth="2" />
            <path d="M16 14C16 11 18 11 18 8M23 14C23 11 25 11 25 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </>
      )}

      {/* Scene Motifs (Seeded Positions, Transform + Opacity Only) */}
      {(() => {
        const romanceIntensity = domain === 'romance' ? theme.intensity : undefined;
        const heartLimit = romanceIntensity
          ? contained
            ? 3
            : isMobile
              ? Math.min(3, romanceIntensity.heartCount)
              : romanceIntensity.heartCount
          : Infinity;
        let heartsRendered = 0;

        return motifs.map((m, idx) => {
          if (isSparse && idx % 2 === 1) return null;
          const color = theme.palette[m.colorIdx];
          const wantsHeart = domain === 'romance' && (m.variant === 0 || m.variant === 1);
          const allowHeart = wantsHeart && heartsRendered < heartLimit;
          if (allowHeart) heartsRendered += 1;

          const isRomanceBokeh = domain === 'romance' && !allowHeart && m.variant !== 2;
          const tunedBaseOpacity = romanceIntensity
            ? isRomanceBokeh
              ? romanceIntensity.bokehOpacity * (0.75 + (m.opacity / 0.25) * 0.5)
              : romanceIntensity.heartOpacity * (0.75 + (m.opacity / 0.25) * 0.5)
            : m.opacity;
          const baseOpacity = isSparse ? tunedBaseOpacity * 0.8 : tunedBaseOpacity;
          const driftDuration = romanceIntensity?.driftSpeed ?? theme.motion.driftDuration;

          // Scene-aware target offset
          const gatherX = isClosing ? (50 - m.x) * 0.35 : 0;
          const gatherY = isClosing ? (50 - m.y) * 0.35 : 0;
          const holdX = isCountup && countPhase === 'hold' ? (50 - m.x) * 0.14 : 0;
          const holdY = isCountup && countPhase === 'hold' ? (50 - m.y) * 0.14 : 0;
          const burstX = isCountup && countPhase === 'landed' ? (m.x - 50) * 0.35 : 0;
          const burstY = isCountup && countPhase === 'landed' ? (m.y - 50) * 0.35 : 0;
          const isStaticCountPhase = isCountup && (countPhase === 'hold' || countPhase === 'landed');

          return (
            <motion.span
              key={m.id}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
              initial={false}
              animate={
                animateMotion
                  ? isCountup && countPhase === 'hold'
                    ? {
                      opacity: baseOpacity * 0.55,
                      x: holdX,
                      y: holdY,
                      rotate: 0,
                      scale: 0.86,
                    }
                    : isCountup && countPhase === 'landed'
                      ? {
                        opacity: Math.min(0.22, baseOpacity * 1.4),
                        x: burstX,
                        y: burstY,
                        rotate: m.rotate,
                        scale: 1.15,
                      }
                      : {
                        opacity: [baseOpacity * 0.78, baseOpacity * 1.18, baseOpacity * 0.78],
                        y: isClosing ? [0, gatherY, 0] : [0, m.driftY, 0],
                        x: isClosing ? [0, gatherX, 0] : [0, m.driftX, 0],
                        rotate: [0, m.rotate, 0],
                        scale: 1,
                      }
                  : { opacity: baseOpacity, x: 0, y: 0, rotate: 0, scale: 1 }
              }
              transition={
                animateMotion
                  ? isStaticCountPhase
                    ? { duration: 0.5, ease: [0.22, 1, 0.36, 1] }
                    : {
                      duration: driftDuration * speedMultiplier,
                      delay: m.delay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
                  : { duration: 0.6 }
              }
            >
              {renderDomainMotif(domain, scene, m, color, allowHeart)}
            </motion.span>
          );
        });
      })()}

      {/* Subtle Radial Text Scrim for WCAG AA Contrast */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${theme.scrimColor} 0%, transparent 65%)`,
        }}
      />

      {/* Very Faint Grain (2.5% opacity <= 3% cap) */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.025]" xmlns="http://www.w3.org/2000/svg">
        <filter id={`wrapped-faint-grain-${domain}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#wrapped-faint-grain-${domain})`} />
      </svg>
    </div>
  );
};
