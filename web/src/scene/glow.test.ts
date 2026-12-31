import { expect, test } from "vitest";
import { glowAround } from "./glow";

test("only dots close to an active one glow, brightest at its centre", () => {
  const positions = new Float32Array([0, 0, 0, 0.07, 0, 0, 0.5, 0, 0]);
  const [centre, near, far] = glowAround(positions, [{ dot: 0, strength: 0.8 }]);
  expect(centre).toBeCloseTo(0.8);
  expect(near).toBeGreaterThan(0.3);
  expect(near).toBeLessThan(0.8);
  expect(far).toBe(0);
});

test("overlapping patches keep the brighter glow instead of adding up", () => {
  const positions = new Float32Array([0, 0, 0, 0, 0, 0]);
  const glow = glowAround(positions, [
    { dot: 0, strength: 0.4 },
    { dot: 1, strength: 0.9 },
  ]);
  expect(glow[0]).toBeCloseTo(0.9);
});
