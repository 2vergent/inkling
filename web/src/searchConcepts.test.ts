import { expect, test } from "vitest";
import type { Concept } from "./catalogue";
import { searchConcepts } from "./searchConcepts";

const labelled = (...labels: string[]): Concept[] =>
  labels.map((label, index) => ({ layer: 5, index, label, region: 0, at: [0, 0, 0] }));
const search = (labels: string[], query: string) =>
  searchConcepts(labelled(...labels), query).map(({ label }) => label);

test("exact labels come first, then whole words, then parts of words", () => {
  const labels = ["comparisons", "trips to Paris", "Paris, France", "paris"];
  expect(search(labels, "Paris")).toEqual(["paris", "Paris, France", "trips to Paris", "comparisons"]);
});

test("concepts sharing a label are listed once", () => {
  expect(search(["who", "Who", "who questions"], "who")).toEqual(["who", "who questions"]);
});

test("nothing matches until two letters are typed", () => {
  expect(search(["apples"], "a ")).toEqual([]);
});
