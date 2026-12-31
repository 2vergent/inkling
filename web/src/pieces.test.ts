import { expect, test } from "vitest";
import { piecesSeen, visibleText } from "./pieces";
import type { Frame, PromptPiece } from "./think";

const prompt: PromptPiece[] = [
  { role: "marker", text: "<bos>", id: 2 },
  { role: "question", text: "Hi", id: 10 },
  { role: "question", text: "?", id: 11 },
  { role: "marker", text: "model", id: 3 },
];

const frame = (phase: Frame["phase"], seen: number, ...texts: string[]): Frame => ({
  phase,
  text: texts.join(""),
  pieces: texts.map((text) => ({ text, id: 0 })),
  seen,
  guesses: [],
  concepts: [],
  links: [],
  also_active: [],
  side_links: [],
  other_links: [],
  coverage: { shown: 0, extracted: 0 },
  question_word: null,
  leaned_on: [],
});

// The answer's second word was joined to the blank piece before it.
const run = {
  prompt,
  frames: [
    frame("reading", 2, "Hi"),
    frame("reading", 3, "?"),
    frame("answering", 4, "It"),
    frame("answering", 6, " ", "7"),
  ],
};
const texts = (position: number, landed: boolean) =>
  piecesSeen(run, position, landed).map(({ text }) => text);

test("while reading, it sees the marker and the question so far", () => {
  expect(texts(0, true)).toEqual(["<bos>", "Hi"]);
});

test("a chosen word joins only once it has landed", () => {
  expect(texts(2, false)).toEqual(["<bos>", "Hi", "?", "model"]);
  expect(texts(2, true)).toEqual(["<bos>", "Hi", "?", "model", "It"]);
});

test("blank pieces count as seen", () => {
  expect(texts(3, false)).toEqual(["<bos>", "Hi", "?", "model", "It", " "]);
  expect(piecesSeen(run, 3, true).at(-1)).toEqual({ role: "answer", text: "7", id: 0 });
});

test("pieces that would look empty get a mark", () => {
  expect([" ", "\n", "", " is"].map(visibleText)).toEqual(["␣", "↵", "…", " is"]);
});
