const REACH_PIXELS = 10;
// Dots are see-through, so a slightly farther-off one in front beats an exact hit at the back.
const PIXELS_PER_UNIT_OF_DEPTH = 4;

interface Pointer {
  x: number;
  y: number;
  /** Size of the view the pointer is in, in the same pixels. */
  width: number;
  height: number;
}

/**
 * The dot a visitor most likely means, or null when none is near the pointer.
 *
 * `positions` holds x, y, z per dot; `viewProjection` is the camera's column-major 4×4 matrix.
 */
export function pickDot(
  positions: ArrayLike<number>,
  viewProjection: ArrayLike<number>,
  pointer: Pointer,
): number | null {
  const m = (i: number) => viewProjection[i]!;
  const [m0, m1, m3, m4, m5, m7] = [m(0), m(1), m(3), m(4), m(5), m(7)];
  const [m8, m9, m11, m12, m13, m15] = [m(8), m(9), m(11), m(12), m(13), m(15)];
  let best: number | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!;
    const y = positions[i + 1]!;
    const z = positions[i + 2]!;
    const depth = m3 * x + m7 * y + m11 * z + m15;
    if (depth <= 0) continue;
    const right = (((m0 * x + m4 * y + m8 * z + m12) / depth + 1) / 2) * pointer.width - pointer.x;
    const down = ((1 - (m1 * x + m5 * y + m9 * z + m13) / depth) / 2) * pointer.height - pointer.y;
    const distance = Math.hypot(right, down);
    if (distance > REACH_PIXELS) continue;
    const score = distance + depth * PIXELS_PER_UNIT_OF_DEPTH;
    if (score < bestScore) {
      bestScore = score;
      best = i / 3;
    }
  }
  return best;
}
