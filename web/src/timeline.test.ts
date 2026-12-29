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

test("a lone space joins the next piece instead of being lost", () => {
  const shown: string[] = [];
  const show = joinBlanks((frame) => shown.push(frame.text));
  for (const text of ["What", " is", " ", "7", "\n", "Next"]) {
    const frame: Frame = {
      phase: "reading",
      text,
      guesses: [],
      concepts: [],
      links: [],
      also_active: [],
      side_links: [],
      question_word: null,
      leaned_on: [],
    };
    show(frame);
  }
  expect(shown).toEqual(["What", " is", " 7", " Next"]);
});
