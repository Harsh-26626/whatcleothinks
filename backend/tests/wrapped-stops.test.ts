import { describe, expect, it } from 'vitest';
import { LADDER, stopsFor } from '../../frontend/src/wrapped/stops';
import { milestoneWordsFor, type WrappedDomain } from '../../frontend/src/wrapped/wrappedCopy';

const FULL_TEST_FINALS = [
  50, 51, 99, 120, 243, 250, 581, 999, 1500, 2999, 3000, 3469, 8000, 12000, 48000, 150000,
];

const DOMAINS: WrappedDomain[] = ['romance', 'friendship', 'group'];
const SPICY_LAND_WORDS = new Set([
  'Get a room 🔥',
  'Marriage material 💍',
  'Hall of fame couple 🏆',
  'Unbreakable yaari 🔥',
  'Friendship legends 🏆',
  'Hall of fame yaari 🏆',
  'Full chaos mode 🔥',
  'Certified circus 🎪',
  'Hall of fame group 🏆',
]);

describe('Wrapped milestone stops & copy rules', () => {
  it('reproduces exact spec stops for 581, 243, 3469', () => {
    expect(stopsFor(581)).toEqual([25, 100, 500]);
    expect(stopsFor(243)).toEqual([10, 25, 50, 100]);
    expect(stopsFor(3469)).toEqual([100, 500, 1000, 2500]);
  });

  it('satisfies all stops constraints across all test finals', () => {
    for (const final of FULL_TEST_FINALS) {
      const stops = stopsFor(final);
      expect(stops.length).toBeLessThanOrEqual(4);
      expect(stops.length).toBeGreaterThan(0);

      for (let i = 0; i < stops.length; i++) {
        expect(LADDER.includes(stops[i] as any)).toBe(true);
        if (i > 0) {
          expect(stops[i]).toBeGreaterThanOrEqual(stops[i - 1] * 2);
        }
      }

      const maxEligible = [...LADDER].filter((v) => v <= final * 0.9).pop();
      expect(stops[stops.length - 1]).toBe(maxEligible);

      for (const domain of DOMAINS) {
        const res = milestoneWordsFor(domain, final);
        expect(res.words.length).toBe(stops.length + 1);
        const land = res.words[res.words.length - 1];
        if (final < 3000) {
          expect(SPICY_LAND_WORDS.has(land)).toBe(false);
        }
      }
    }
  });
});
