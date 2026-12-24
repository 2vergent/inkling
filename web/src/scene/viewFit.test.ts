import { expect, test } from "vitest";
import { fitView } from "./viewFit";

test("an uncovered canvas is not shifted", () => {
  const fit = fitView({ width: 800, height: 400 }, { left: 0, top: 0, width: 800, height: 400 });
  expect(fit).toMatchObject({ x: 0, y: 0 });
});

test("a panel on the right moves the network left by half its width", () => {
  const fit = fitView({ width: 1000, height: 500 }, { left: 0, top: 0, width: 700, height: 500 });
  expect(fit).toMatchObject({ x: 150, y: 0 });
});

test("a narrow clear area shrinks the network to its width", () => {
  const canvas = { width: 400, height: 800 };
  const tall = fitView(canvas, { left: 0, top: 0, width: 400, height: 800 });
  const short = fitView(canvas, { left: 0, top: 0, width: 400, height: 200 });
  expect(tall.zoom).toBe(2 * short.zoom);
});
