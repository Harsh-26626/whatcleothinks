import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import {
  Circle,
  Coffee,
  Headphones,
  Heart,
  MessageCircle,
  Moon,
  Sparkles,
  Star,
} from 'lucide-react';
import { DomainKey } from '../../theme/domainThemes';
import { useDomainTheme } from '../../theme/DomainThemeProvider';

interface AmbientSpec {
  id: number;
  kind:
    | 'heart'
    | 'sparkle'
    | 'moon'
    | 'star'
    | 'coffee'
    | 'headphones'
    | 'squiggle'
    | 'bubble'
    | 'dot'
    | 'avatar';
  left: string;
  top: string;
  size: number;
  duration: number;
  delay: number;
  driftY: number;
  driftX: number;
  rotate: number;
  color: string;
}

const ROMANCE_ITEMS: AmbientSpec[] = [
  { id: 1, kind: 'heart', left: '6%', top: '18%', size: 14, duration: 6.2, delay: 0.1, driftY: -7, driftX: 3, rotate: -10, color: '#CF3A26' },
  { id: 2, kind: 'sparkle', left: '18%', top: '72%', size: 13, duration: 5.6, delay: 0.4, driftY: -6, driftX: -2, rotate: 12, color: '#F28C28' },
  { id: 3, kind: 'moon', left: '34%', top: '16%', size: 14, duration: 7.0, delay: 0.2, driftY: -5, driftX: 4, rotate: -8, color: '#5A5873' },
  { id: 4, kind: 'heart', left: '54%', top: '22%', size: 12, duration: 6.5, delay: 0.6, driftY: -8, driftX: -3, rotate: 10, color: '#CF3A26' },
  { id: 5, kind: 'sparkle', left: '72%', top: '68%', size: 14, duration: 5.8, delay: 0.3, driftY: -6, driftX: 3, rotate: 15, color: '#CF3A26' },
  { id: 6, kind: 'heart', left: '88%', top: '20%', size: 15, duration: 6.8, delay: 0.5, driftY: -7, driftX: -4, rotate: -12, color: '#CF3A26' },
  { id: 7, kind: 'sparkle', left: '94%', top: '72%', size: 12, duration: 6.0, delay: 0.7, driftY: -5, driftX: 2, rotate: 8, color: '#5A5873' },
];

const FRIENDS_ITEMS: AmbientSpec[] = [
  { id: 1, kind: 'star', left: '6%', top: '20%', size: 14, duration: 6.0, delay: 0.1, driftY: -6, driftX: 3, rotate: 10, color: '#F28C28' },
  { id: 2, kind: 'coffee', left: '20%', top: '74%', size: 15, duration: 6.8, delay: 0.4, driftY: -5, driftX: -2, rotate: -6, color: '#5A5873' },
  { id: 3, kind: 'squiggle', left: '38%', top: '18%', size: 18, duration: 7.2, delay: 0.2, driftY: -4, driftX: 4, rotate: 6, color: '#CF3A26' },
  { id: 4, kind: 'headphones', left: '58%', top: '22%', size: 15, duration: 6.4, delay: 0.5, driftY: -6, driftX: -3, rotate: -10, color: '#3B5BDB' },
  { id: 5, kind: 'star', left: '76%', top: '72%', size: 13, duration: 5.7, delay: 0.3, driftY: -7, driftX: 2, rotate: 14, color: '#CF3A26' },
  { id: 6, kind: 'squiggle', left: '89%', top: '22%', size: 18, duration: 6.9, delay: 0.6, driftY: -5, driftX: -3, rotate: -8, color: '#3B5BDB' },
  { id: 7, kind: 'star', left: '95%', top: '68%', size: 12, duration: 5.9, delay: 0.7, driftY: -6, driftX: 2, rotate: 12, color: '#F28C28' },
];

const GROUP_ITEMS: AmbientSpec[] = [
  { id: 1, kind: 'bubble', left: '7%', top: '22%', size: 14, duration: 6.2, delay: 0.1, driftY: -6, driftX: 3, rotate: -8, color: '#3B5BDB' },
  { id: 2, kind: 'dot', left: '19%', top: '74%', size: 9, duration: 5.5, delay: 0.3, driftY: -7, driftX: -2, rotate: 0, color: '#CF3A26' },
  { id: 3, kind: 'avatar', left: '36%', top: '18%', size: 14, duration: 6.8, delay: 0.2, driftY: -5, driftX: 3, rotate: 6, color: '#F28C28' },
  { id: 4, kind: 'dot', left: '55%', top: '20%', size: 8, duration: 5.8, delay: 0.5, driftY: -6, driftX: -3, rotate: 0, color: '#1F7A4D' },
  { id: 5, kind: 'bubble', left: '74%', top: '72%', size: 14, duration: 6.4, delay: 0.4, driftY: -6, driftX: 2, rotate: 10, color: '#CF3A26' },
  { id: 6, kind: 'avatar', left: '88%', top: '22%', size: 14, duration: 7.0, delay: 0.6, driftY: -5, driftX: -3, rotate: -6, color: '#3B5BDB' },
  { id: 7, kind: 'dot', left: '95%', top: '70%', size: 9, duration: 5.6, delay: 0.7, driftY: -6, driftX: 2, rotate: 0, color: '#F28C28' },
];

const CALM_ITEMS: AmbientSpec[] = [
  { id: 1, kind: 'moon', left: '10%', top: '22%', size: 14, duration: 7.2, delay: 0.1, driftY: -4, driftX: 2, rotate: -6, color: '#5A5873' },
  { id: 2, kind: 'sparkle', left: '32%', top: '74%', size: 11, duration: 6.8, delay: 0.4, driftY: -4, driftX: -2, rotate: 6, color: '#8A88A0' },
  { id: 3, kind: 'moon', left: '72%', top: '20%', size: 13, duration: 7.5, delay: 0.3, driftY: -4, driftX: 2, rotate: 8, color: '#5A5873' },
  { id: 4, kind: 'sparkle', left: '90%', top: '70%', size: 11, duration: 6.6, delay: 0.6, driftY: -4, driftX: -2, rotate: -6, color: '#8A88A0' },
];

function renderAmbientGlyph(item: AmbientSpec) {
  switch (item.kind) {
    case 'heart':
      return <Heart style={{ width: item.size, height: item.size, color: item.color }} strokeWidth={2.2} />;
    case 'sparkle':
      return <Sparkles style={{ width: item.size, height: item.size, color: item.color }} strokeWidth={2.2} />;
    case 'moon':
      return <Moon style={{ width: item.size, height: item.size, color: item.color }} strokeWidth={2.2} />;
    case 'star':
      return <Star style={{ width: item.size, height: item.size, color: item.color }} strokeWidth={2.2} />;
    case 'coffee':
      return <Coffee style={{ width: item.size, height: item.size, color: item.color }} strokeWidth={2.2} />;
    case 'headphones':
      return <Headphones style={{ width: item.size, height: item.size, color: item.color }} strokeWidth={2.2} />;
    case 'bubble':
      return <MessageCircle style={{ width: item.size, height: item.size, color: item.color }} strokeWidth={2.2} />;
    case 'avatar':
      return (
        <span
          className="inline-flex items-center justify-center rounded-full border-2 bg-white/70"
          style={{ width: item.size, height: item.size, borderColor: item.color }}
        >
          <Circle style={{ width: item.size * 0.4, height: item.size * 0.4, color: item.color }} fill={item.color} />
        </span>
      );
    case 'dot':
      return (
        <span
          className="inline-block rounded-full"
          style={{ width: item.size, height: item.size, backgroundColor: item.color }}
        />
      );
    case 'squiggle':
      return (
        <svg width={item.size} height={8} viewBox="0 0 24 8" fill="none">
          <path
            d="M2 5C5 2 8 6 12 4C16 2 19 6 22 3"
            stroke={item.color}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

const SUBTLE_ROMANCE_ITEMS: AmbientSpec[] = [
  { id: 1, kind: 'heart', left: '5%', top: '18%', size: 12, duration: 6.4, delay: 0.1, driftY: -5, driftX: 2, rotate: -10, color: '#CF3A26' },
  { id: 2, kind: 'sparkle', left: '92%', top: '22%', size: 12, duration: 5.8, delay: 0.3, driftY: -5, driftX: -2, rotate: 12, color: '#F28C28' },
  { id: 3, kind: 'moon', left: '84%', top: '76%', size: 12, duration: 7.0, delay: 0.2, driftY: -4, driftX: 2, rotate: -8, color: '#5A5873' },
  { id: 4, kind: 'sparkle', left: '14%', top: '78%', size: 11, duration: 6.2, delay: 0.5, driftY: -4, driftX: 2, rotate: 8, color: '#CF3A26' },
];

const SUBTLE_FRIENDS_ITEMS: AmbientSpec[] = [
  { id: 1, kind: 'star', left: '5%', top: '20%', size: 12, duration: 6.0, delay: 0.1, driftY: -5, driftX: 2, rotate: 10, color: '#F28C28' },
  { id: 2, kind: 'coffee', left: '92%', top: '20%', size: 13, duration: 6.8, delay: 0.3, driftY: -4, driftX: -2, rotate: -8, color: '#5A5873' },
  { id: 3, kind: 'headphones', left: '86%', top: '76%', size: 12, duration: 6.4, delay: 0.4, driftY: -5, driftX: -2, rotate: -10, color: '#3B5BDB' },
  { id: 4, kind: 'squiggle', left: '12%', top: '78%', size: 15, duration: 7.0, delay: 0.2, driftY: -4, driftX: 3, rotate: 6, color: '#CF3A26' },
];

const SUBTLE_GROUP_ITEMS: AmbientSpec[] = [
  { id: 1, kind: 'bubble', left: '5%', top: '20%', size: 12, duration: 6.2, delay: 0.1, driftY: -5, driftX: 2, rotate: -8, color: '#3B5BDB' },
  { id: 2, kind: 'avatar', left: '92%', top: '20%', size: 12, duration: 6.8, delay: 0.3, driftY: -4, driftX: -2, rotate: 6, color: '#F28C28' },
  { id: 3, kind: 'dot', left: '85%', top: '78%', size: 8, duration: 5.8, delay: 0.4, driftY: -5, driftX: 2, rotate: 0, color: '#CF3A26' },
  { id: 4, kind: 'bubble', left: '14%', top: '76%', size: 12, duration: 6.4, delay: 0.2, driftY: -4, driftX: 2, rotate: 8, color: '#6D63B5' },
];

export interface AmbientLayerProps {
  domain?: DomainKey;
  calm?: boolean;
  /** 'header' renders 7 header-scale glyphs; 'subtle' renders 4 low-opacity glyphs for section/report cards. */
  variant?: 'header' | 'subtle';
  className?: string;
}

/**
 * Floating decorative layer for domain-tinted report bands & highlight cards.
 * Automatically pauses when offscreen or tab-hidden, and disables under `prefers-reduced-motion`.
 */
export const AmbientLayer: React.FC<AmbientLayerProps> = ({
  domain,
  calm,
  variant = 'header',
  className = '',
}) => {
  const ctx = useDomainTheme();
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { amount: 0.05 });
  const [tabVisible, setTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  if (shouldReduceMotion) return null;

  const activeDomain = domain ?? ctx.theme.key;
  const isCalmMode = calm ?? ctx.isCalm;
  const isSubtle = variant === 'subtle';

  const items = isCalmMode
    ? isSubtle
      ? CALM_ITEMS.slice(0, 3)
      : CALM_ITEMS
    : activeDomain === 'romance'
    ? isSubtle
      ? SUBTLE_ROMANCE_ITEMS
      : ROMANCE_ITEMS
    : activeDomain === 'friends'
    ? isSubtle
      ? SUBTLE_FRIENDS_ITEMS
      : FRIENDS_ITEMS
    : activeDomain === 'group'
    ? isSubtle
      ? SUBTLE_GROUP_ITEMS
      : GROUP_ITEMS
    : CALM_ITEMS;

  const shouldAnimate = isInView && tabVisible;
  const minOp = isSubtle ? 0.16 : 0.32;
  const maxOp = isSubtle ? 0.34 : 0.55;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden z-0 no-print ${className}`}
    >
      {items.map((item) => (
        <motion.span
          key={item.id}
          style={{ left: item.left, top: item.top }}
          className="absolute inline-flex items-center justify-center"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={
            shouldAnimate
              ? {
                  opacity: [minOp, maxOp, minOp],
                  y: [0, item.driftY, 0],
                  x: [0, item.driftX, 0],
                  rotate: [0, item.rotate, 0],
                  scale: 1,
                }
              : { opacity: minOp, y: 0, x: 0, rotate: 0, scale: 1 }
          }
          transition={
            shouldAnimate
              ? {
                  duration: item.duration,
                  delay: item.delay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : { duration: 0.3 }
          }
        >
          {renderAmbientGlyph(item)}
        </motion.span>
      ))}
    </div>
  );
};

/**
 * Single crisp domain motif icon used for dividers, quote cards, and domain accents.
 * Automatically renders a calm Moon icon when `calm` is true.
 */
export const DomainMotif: React.FC<{
  domain?: DomainKey;
  calm?: boolean;
  size?: number;
  className?: string;
}> = ({ domain, calm, size = 14, className = '' }) => {
  const ctx = useDomainTheme();
  const activeDomain = domain ?? ctx.theme.key;
  const isCalmMode = calm ?? ctx.isCalm;

  if (isCalmMode) {
    return <Moon style={{ width: size, height: size }} className={`text-[#6D63B5] ${className}`} aria-hidden="true" />;
  }
  switch (activeDomain) {
    case 'romance':
      return <Heart style={{ width: size, height: size }} className={`text-[#CF3A26] ${className}`} aria-hidden="true" />;
    case 'friends':
      return <Coffee style={{ width: size, height: size }} className={`text-[#D97706] ${className}`} aria-hidden="true" />;
    case 'group':
      return <MessageCircle style={{ width: size, height: size }} className={`text-[#6D63B5] ${className}`} aria-hidden="true" />;
    default:
      return <Sparkles style={{ width: size, height: size }} className={`text-[#CF3A26] ${className}`} aria-hidden="true" />;
  }
};
