import { expect, test } from "vitest";
import type { ActiveConcept, Frame } from "./think";
import { answerWords, mainConcepts, runningThemes } from "./wholeAnswer";

const concept = (index: number, intensity = 0.5): ActiveConcept => ({
  layer: 12,
  index,
  label: `concept ${index}`,
  intensity,
});

const answering = (changes: Partial<Frame>): Frame => ({
  phase: "answering",
  text: " word",
  pieces: [],
  seen: 0,
  guesses: [{ text: " word", probability: 0.9 }],
  concepts: [],
  links: [],
  also_active: [],
  side_links: [],
  other_links: [],
  coverage: { shown: 0, extracted: 0 },
  question_word: null,
  leaned_on: [],
  ...changes,
});

test("words keep their place in the run, without the question", () => {
  const words = answerWords([answering({ phase: "reading", guesses: [] }), answering({ text: "Romeo" })]);
  expect(words.map(({ frame, text }) => [frame, text])).toEqual([[1, "Romeo"]]);
});

test("only a runner-up that nearly won is a close call", () => {
  const against = (probability: number) =>
    answerWords([
      answering({
        guesses: [
          { text: "Romeo", probability: 0.33 },
          { text: "The", probability },
        ],
      }),
    ])[0]!.closeCall?.text;
  expect(against(0.31)).toBe("The");
  expect(against(0.1)).toBeUndefined();
});

test("the influence is the concept the word most depended on, never one holding it back", () => {
  const concepts = [concept(1), concept(2), concept(3)];
  const toWord = (index: number, effect: number) => ({
    source: [12, index] as [number, number],
    target: null,
    effect,
  });
  const influence = (links: Frame["links"]) => answerWords([answering({ concepts, links })])[0]!.influence;
  expect(influence([toWord(1, 0.2), toWord(2, 0.8), toWord(3, -0.9)])).toEqual({
    concept: concepts[1],
    effect: 0.8,
  });
  expect(influence([toWord(3, -0.9)])).toBeNull();
  expect(influence([{ source: [12, 1], target: [15, 4], effect: 1 }])).toBeNull();
});

test("a theme is a main concept of at least three answer words, shown at its strongest", () => {
  const concepts = mainConcepts([
    answering({ phase: "reading", concepts: [concept(2)] }),
    answering({ concepts: [concept(2), concept(1, 0.4)] }),
    answering({ concepts: [concept(2), concept(1, 0.9)] }),
    answering({ concepts: [concept(1, 0.6)] }),
  ]);
  expect(concepts.map((found) => found.concept.index)).toEqual([1, 2]);
  expect(runningThemes(concepts)).toEqual([{ concept: concept(1, 0.9), frames: new Set([1, 2, 3]) }]);
});
