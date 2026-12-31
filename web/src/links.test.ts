import { expect, test } from "vitest";
import { linksOf } from "./links";
import type { ActiveConcept, Frame } from "./think";

const concept = (layer: number, index: number): ActiveConcept => ({ layer, index, label: "", intensity: 1 });

const frame: Frame = {
  phase: "answering",
  text: "",
  pieces: [],
  seen: 0,
  guesses: [],
  concepts: [concept(5, 1), concept(9, 2)],
  links: [{ source: [5, 1], target: [9, 2], effect: 0.5 }],
  also_active: [concept(5, 3), concept(12, 4)],
  side_links: [{ source: [5, 3], target: [12, 4], effect: 0.4 }],
  other_links: [
    [2, 1, 0.3],
    [2, null, -0.2],
    [0, 3, 0.1],
  ],
  coverage: { shown: 0, extracted: 0 },
  question_word: null,
  leaned_on: [],
};

test("a concept's links are the drawn ones plus every other one touching it", () => {
  expect(linksOf(frame, { layer: 5, index: 3 })).toEqual([
    { source: [5, 3], target: [12, 4], effect: 0.4 },
    { source: [5, 3], target: [9, 2], effect: 0.3 },
    { source: [5, 3], target: null, effect: -0.2 },
  ]);
  expect(linksOf(frame, { layer: 12, index: 4 }).map(({ source }) => source)).toEqual([
    [5, 3],
    [5, 1],
  ]);
});

test("a concept that wasn't active has none, rather than the word's own links", () => {
  expect(linksOf(frame, { layer: 15, index: 9 })).toEqual([]);
});
