import type { WrappedDomain } from './wrappedCopy';

export type WrappedBackgroundDomain = WrappedDomain | 'neutral';
export type WrappedScene = 'intro' | 'countup' | 'lateNight' | 'sparks' | 'peak' | 'closing';

export interface RomanceIntensityConfig {
  heroGlowOpacity: number;
  heartCount: number;
  heartOpacity: number;
  bokehOpacity: number;
  driftSpeed: number;
}

export interface BackgroundTheme {
  key: WrappedBackgroundDomain;
  label: string;
  baseGradient: string;
  lateNightGradient: string;
  palette: [string, string, string, string];
  primaryGlow: string;
  secondaryGlow: string;
  scrimColor: string;
  motion: {
    driftDuration: number;
    pulseDuration: number;
    rotateDeg: number;
  };
  intensity?: RomanceIntensityConfig;
}

export const WRAPPED_BACKGROUND_THEMES: Record<WrappedBackgroundDomain, BackgroundTheme> = {
  romance: {
    key: 'romance',
    label: 'Romance',
    baseGradient: 'linear-gradient(155deg, #2B0F23 0%, #1E0D25 54%, #15091D 100%)',
    lateNightGradient: 'linear-gradient(155deg, #1B0918 0%, #14071B 55%, #0D0514 100%)',
    palette: ['#FFE0E8', '#FF7A66', '#FFE5D6', '#FFF3C9'],
    primaryGlow: 'rgba(255, 122, 102, 0.24)',
    secondaryGlow: 'rgba(255, 224, 232, 0.16)',
    scrimColor: 'rgba(20, 7, 22, 0.36)',
    motion: {
      driftDuration: 14,
      pulseDuration: 4.4,
      rotateDeg: 6,
    },
    intensity: {
      heroGlowOpacity: 0.055,
      heartCount: 5,
      heartOpacity: 0.11,
      bokehOpacity: 0.1,
      driftSpeed: 14,
    },
  },
  friendship: {
    key: 'friendship',
    label: 'Friendship',
    baseGradient: 'linear-gradient(155deg, #0E2436 0%, #101D33 54%, #0E1629 100%)',
    lateNightGradient: 'linear-gradient(155deg, #091724 0%, #0B1424 55%, #080E1B 100%)',
    palette: ['#FFF3C9', '#DCEBFF', '#FFE5D6', '#FFE875'],
    primaryGlow: 'rgba(255, 232, 117, 0.20)',
    secondaryGlow: 'rgba(220, 235, 255, 0.16)',
    scrimColor: 'rgba(9, 20, 32, 0.36)',
    motion: {
      driftDuration: 8.5,
      pulseDuration: 3.2,
      rotateDeg: 14,
    },
  },
  group: {
    key: 'group',
    label: 'Group',
    baseGradient: 'linear-gradient(155deg, #1D1746 0%, #17133B 54%, #110F2E 100%)',
    lateNightGradient: 'linear-gradient(155deg, #120E2E 0%, #0F0C28 55%, #0A081E 100%)',
    palette: ['#E9E3FF', '#DCEBFF', '#FFE0E8', '#FFF3C9'],
    primaryGlow: 'rgba(207, 195, 255, 0.22)',
    secondaryGlow: 'rgba(220, 235, 255, 0.16)',
    scrimColor: 'rgba(15, 12, 40, 0.36)',
    motion: {
      driftDuration: 8.8,
      pulseDuration: 3.0,
      rotateDeg: 10,
    },
  },
  neutral: {
    key: 'neutral',
    label: 'Neutral',
    baseGradient: 'linear-gradient(155deg, #211E3D 0%, #1C1A33 54%, #141229 100%)',
    lateNightGradient: 'linear-gradient(155deg, #151329 0%, #111024 55%, #0B0A1A 100%)',
    palette: ['#E9E3FF', '#DCEBFF', '#FFF3C9', '#FFE5D6'],
    primaryGlow: 'rgba(233, 227, 255, 0.20)',
    secondaryGlow: 'rgba(220, 235, 255, 0.14)',
    scrimColor: 'rgba(16, 14, 34, 0.36)',
    motion: {
      driftDuration: 9.0,
      pulseDuration: 3.4,
      rotateDeg: 8,
    },
  },
};

export function getWrappedBackgroundTheme(domain?: string | null): BackgroundTheme {
  if (domain === 'romance') return WRAPPED_BACKGROUND_THEMES.romance;
  if (domain === 'friendship' || domain === 'friends') return WRAPPED_BACKGROUND_THEMES.friendship;
  if (domain === 'group') return WRAPPED_BACKGROUND_THEMES.group;
  return WRAPPED_BACKGROUND_THEMES.neutral;
}

export function sceneForSlideId(slideId: string): WrappedScene {
  switch (slideId) {
    case 'intro':
      return 'intro';
    case 'total-messages':
      return 'countup';
    case 'late-night':
      return 'lateNight';
    case 'busiest-day':
    case 'streak':
      return 'sparks';
    case 'peak-month':
      return 'peak';
    case 'closing':
      return 'closing';
    default:
      return 'intro';
  }
}

/** Deterministic seeded PRNG (mulberry32) so the same reportId always renders the same motif layout. */
export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
