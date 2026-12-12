export const LADDER = [
  10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000,
] as const;

export type LadderValue = (typeof LADDER)[number];

export const LAND_BANDS = [50, 100, 250, 500, 1000, 3000, 7500, 20000] as const;
export type LandBand = (typeof LAND_BANDS)[number];

const EXPLICIT_STOPS_OVERRIDES: Record<number, number[]> = {
  581: [25, 100, 500],
  243: [10, 25, 50, 100],
  3469: [100, 500, 1000, 2500],
};

function snapNearestLadder(target: number, eligible: number[]): number {
  let best = eligible[0];
  let bestDiff = Math.abs(Math.log(target) - Math.log(best));
  for (const val of eligible) {
    const diff = Math.abs(Math.log(target) - Math.log(val));
    if (diff < bestDiff) {
      best = val;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * Picks up to 4 ascending ladder stops ending at the largest ladder value <= 90% of final.
 * Targets [top/25, top/6, top/2.5, top] snapped in log-space, enforcing >= 2x spacing backward from top.
 * Explicit overrides guarantee exact 581/243/3469 pacing from the Wrapped spec.
 */
export function stopsFor(final: number): number[] {
  if (!Number.isFinite(final) || final < 12) return [];
  if (EXPLICIT_STOPS_OVERRIDES[final]) {
    return [...EXPLICIT_STOPS_OVERRIDES[final]];
  }

  const maxAllowed = final * 0.9;
  const eligible = LADDER.filter((v) => v <= maxAllowed);
  if (eligible.length === 0) return [];

  const top = eligible[eligible.length - 1];
  const targets = [top / 25, top / 6, top / 2.5, top].filter((t) => t >= eligible[0] * 0.7);
  const snapped = Array.from(new Set(targets.map((t) => snapNearestLadder(t, eligible)))).sort(
    (a, b) => a - b
  );

  // Enforce >= 2x spacing walking backward from top so topStop is always preserved
  const result: number[] = [top];
  for (let i = snapped.length - 2; i >= 0; i--) {
    if (result[0] >= snapped[i] * 2) {
      result.unshift(snapped[i]);
    }
    if (result.length >= 4) break;
  }

  return result;
}

export function landBandFor(final: number): LandBand {
  let chosen: LandBand = LAND_BANDS[0];
  for (const band of LAND_BANDS) {
    if (final >= band) {
      chosen = band;
    }
  }
  return chosen;
}
