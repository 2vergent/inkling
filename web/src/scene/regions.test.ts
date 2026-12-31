import { expect, test } from "vitest";
import { regionBounds } from "./regions";

test("each region is framed by its own dots: centred on them, wide enough for the longest side", () => {
  const [first, second] = regionBounds(
    [
      { region: 0, at: [0, 0, 0] },
      { region: 1, at: [5, 5, 5] },
      { region: 0, at: [2, -1, 0.5] },
      { region: 1, at: [5, 6, 5] },
    ],
    2,
  );
  expect(first!.centre.toArray()).toEqual([1, -0.5, 0.25]);
  expect(first!.radius).toBe(1);
  expect(first!.bottom).toBe(-1);
  expect(second!.centre.toArray()).toEqual([5, 5.5, 5]);
  expect(second!.bottom).toBe(5);
});
