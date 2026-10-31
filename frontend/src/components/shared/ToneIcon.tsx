import React from 'react';
import { Cloud, Moon, Sprout, Sun } from 'lucide-react';

export type ToneMoodKind = 'sun' | 'sprout' | 'cloud' | 'moon';

export function resolveToneMoodKind(opts: {
  tone?: number | null;
  intense?: boolean;
  silent?: boolean;
}): ToneMoodKind {
  if (opts.silent) return 'moon';
  if (opts.intense || (typeof opts.tone === 'number' && opts.tone < 50)) return 'cloud';
  if (typeof opts.tone === 'number' && opts.tone >= 68) return 'sun';
  if (typeof opts.tone === 'number') return 'sprout';
  return 'moon';
}

export interface ToneIconProps {
  tone?: number | null;
  intense?: boolean;
  silent?: boolean;
  size?: number;
  className?: string;
}

/**
 * Tone-aware icon representing emotional temperature calmly:
 * - Warm (>=68): Sun
 * - Growing/Mid (50-67): Sprout
 * - Low/Intense (<50 or intense): Cloud
 * - Quiet/Gap (silent or null): Moon
 */
export const ToneIcon: React.FC<ToneIconProps> = ({
  tone,
  intense = false,
  silent = false,
  size = 16,
  className = '',
}) => {
  const kind = resolveToneMoodKind({ tone, intense, silent });

  switch (kind) {
    case 'sun':
      return <Sun style={{ width: size, height: size }} className={`text-[#F28C28] ${className}`} aria-hidden="true" />;
    case 'sprout':
      return <Sprout style={{ width: size, height: size }} className={`text-[#1F7A4D] ${className}`} aria-hidden="true" />;
    case 'cloud':
      return <Cloud style={{ width: size, height: size }} className={`text-[#5A5873] ${className}`} aria-hidden="true" />;
    case 'moon':
    default:
      return <Moon style={{ width: size, height: size }} className={`text-[#6D63B5] ${className}`} aria-hidden="true" />;
  }
};
