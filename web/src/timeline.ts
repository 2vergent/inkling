import { DEPTHS } from "./catalogue";
import type { Frame, Piece, PieceFrame } from "./think";

export const SECONDS_PER_WORD = 3;

/** Each word plays out as one stage per depth, then a final stage where the word itself lands. */
export const WORD_STAGE = DEPTHS.length;
const STAGE_COUNT = DEPTHS.length + 1;

/** Where a depth's stage starts within a word's 0–1 progress. */
export const stageStart = (stage: number) => stage / STAGE_COUNT;

export const stageAt = (progress: number) => Math.min(WORD_STAGE, Math.floor(progress * STAGE_COUNT));

export interface Position {
  frame: number;
  /** 0–1 through the current word. */
  progress: number;
}

/** Moves the playhead on, holding at the end of a word until the next one has arrived. */
export function advance(position: Position, seconds: number, speed: number, available: number): Position {
  const progress = position.progress + (seconds * speed) / SECONDS_PER_WORD;
  if (progress < 1) return { frame: position.frame, progress };
  if (position.frame + 1 < available) return { frame: position.frame + 1, progress: 0 };
  return { frame: position.frame, progress: 1 };
}

/**
 * Passes on only pieces with something to show. Lone spaces and line breaks have no word to
 * explain, so each becomes a space in front of the next piece, which still lists them. An empty
 * piece holds part of a character that a later piece completes, so it joins that one with no space.
 */
export function joinBlanks(onFrame: (frame: Frame) => void): (frame: PieceFrame) => void {
  let gap = "";
  let pieces: Piece[] = [];
  return ({ piece_id, ...frame }) => {
    pieces.push({ text: frame.text, id: piece_id });
    if (frame.text.trim() === "") {
      if (frame.text !== "") gap = " ";
      return;
    }
    onFrame({ ...frame, text: gap + frame.text, pieces });
    gap = "";
    pieces = [];
  };
}
