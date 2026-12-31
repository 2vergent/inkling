import { expect, test } from "vitest";
import { topLeanings } from "./lookBack";

const leaning = (text: string, effect: number) => ({ word: 0, text, effect });

test("the three strongest question words are listed in order", () => {
  const found = topLeanings([
    leaning("a", 0.13),
    leaning("dog", 1),
    leaning("finds", 0.06),
    leaning("who", 0.09),
  ])!;
  expect(found.words.map(({ text }) => text)).toEqual(["dog", "a", "who"]);
});

test("the heading only says most when the top word mattered at least 20%", () => {
  expect(topLeanings([leaning("capital", 0.2)])!.heading).toBe("Leaned most on");
  expect(topLeanings([leaning("capital", 0.19)])!.heading).toBe("Leaned a little on");
});

test("no question word mattering gives nothing to list", () => {
  expect(topLeanings([])).toBeNull();
});
