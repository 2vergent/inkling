import { expect, test } from "vitest";
import { glowAround } from "./glow";
import { type LabelBox, layOutLabels } from "./labelLayout";

const label = (changes: Partial<LabelBox>): LabelBox => ({
  x: 0,
  y: 0,
  width: 100,
  height: 20,
  priority: 1,
  movable: true,
  ...changes,
});

test("labels in the same spot are moved apart, most important first", () => {
  const [important, other] = layOutLabels([label({ priority: 0 }), label({ priority: 1 })], 100);
  expect(important).toBe(0);
  expect(Math.abs(other!)).toBeGreaterThanOrEqual(23);
});

test("labels that are already clear of each other stay put", () => {
  expect(layOutLabels([label({}), label({ y: 60 })], 100)).toEqual([0, 0]);
});

test("a fixed label is hidden when a more important one covers it", () => {
  expect(layOutLabels([label({ priority: 0 }), label({ priority: 9, movable: false })], 100)).toEqual([
    0,
    null,
  ]);
});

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
