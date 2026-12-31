import { expect, test } from "vitest";
import type { Frame } from "./think";
import { advance, joinBlanks, SECONDS_PER_WORD, stageAt, WORD_STAGE } from "./timeline";

test("a word lasts three seconds at normal speed, then the next begins", () => {
  expect(SECONDS_PER_WORD).toBe(3);
  expect(advance({ frame: 0, progress: 0 }, 2.9, 1, 2).frame).toBe(0);
  expect(advance({ frame: 0, progress: 0 }, 3, 1, 2)).toEqual({ frame: 1, progress: 0 });
});

test("double speed halves the time per word", () => {
  expect(advance({ frame: 0, progress: 0 }, 1.5, 2, 2)).toEqual({ frame: 1, progress: 0 });
});

test("playback waits on the last word until another arrives", () => {
  const waiting = advance({ frame: 0, progress: 0.9 }, 1, 1, 1);
  expect(waiting).toEqual({ frame: 0, progress: 1 });
  expect(advance(waiting, 0.01, 1, 2)).toEqual({ frame: 1, progress: 0 });
});

test("depths light in order and the word lands last", () => {
  expect([0, 0.25, 0.45, 0.65, 0.85, 1].map(stageAt)).toEqual([0, 1, 2, 3, WORD_STAGE, WORD_STAGE]);
});

function joined(texts: string[]): Frame[] {
  const shown: Frame[] = [];
  const show = joinBlanks((frame) => shown.push(frame));
  for (const [id, text] of texts.entries()) {
    show({
      phase: "reading",
      text,
      piece_id: id,
      seen: 0,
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
  }
  return shown;
}

test("a lone space joins the next piece, which still lists both cuts", () => {
  const shown = joined(["What", " is", " ", "7", "\n", "Next"]);
  expect(shown.map(({ text }) => text)).toEqual(["What", " is", " 7", " Next"]);
  expect(shown.map(({ pieces }) => pieces.map(({ id }) => id))).toEqual([[0], [1], [2, 3], [4, 5]]);
  expect(shown[2]!.pieces.map(({ text }) => text)).toEqual([" ", "7"]);
});

test("pieces holding part of a character join it without adding a space", () => {
  const shown = joined(["Is", "", "", "\u{13000}"]);
  expect(shown.map(({ text }) => text)).toEqual(["Is", "\u{13000}"]);
  expect(shown.map(({ pieces }) => pieces.map(({ id }) => id))).toEqual([[0], [1, 2, 3]]);
});
