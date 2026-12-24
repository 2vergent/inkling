// Small beside a region, so a patch covers a dot's close relatives only.
const PATCH = 0.1;
const REACH_SQUARED = (2.6 * PATCH) ** 2;

export interface ActiveDot {
  dot: number;
  /** 0–1: how brightly its surroundings glow. */
  strength: number;
}

/**
 * How bright each dot glows, from 0 to 1, by its closeness to the active ones.
 *
 * `positions` holds x, y, z per dot. Overlapping patches don't add up, so a busy spot keeps
 * its shape instead of washing out.
 */
export function glowAround(positions: Float32Array, active: ActiveDot[]): Float32Array {
  const glow = new Float32Array(positions.length / 3);
  for (const { dot, strength } of active) {
    const x = positions[dot * 3]!;
    const y = positions[dot * 3 + 1]!;
    const z = positions[dot * 3 + 2]!;
    for (let i = 0; i < glow.length; i++) {
      const squared =
        (positions[i * 3]! - x) ** 2 + (positions[i * 3 + 1]! - y) ** 2 + (positions[i * 3 + 2]! - z) ** 2;
      if (squared > REACH_SQUARED) continue;
      glow[i] = Math.max(glow[i]!, strength * Math.exp(-squared / (2 * PATCH ** 2)));
    }
  }
  return glow;
}
