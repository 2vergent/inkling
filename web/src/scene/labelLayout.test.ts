import { expect, test } from "vitest";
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
