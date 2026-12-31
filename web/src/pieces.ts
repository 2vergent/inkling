import type { Frame, Piece, PromptPiece } from "./think";

export interface SeenPiece extends Piece {
  role: PromptPiece["role"] | "answer";
}

/**
 * Everything the model can read at one step. A word it chooses joins only once it has `landed`,
 * because the model chose it without seeing it.
 */
export function piecesSeen(
  run: { prompt: PromptPiece[]; frames: Frame[] },
  frame: number,
  landed: boolean,
): SeenPiece[] {
  const { phase, seen } = run.frames[frame]!;
  const answer = run.frames
    .filter((other) => other.phase === "answering")
    .flatMap(({ pieces }) => pieces.map((piece): SeenPiece => ({ ...piece, role: "answer" })));
  return [...run.prompt, ...answer].slice(0, phase === "answering" && landed ? seen + 1 : seen);
}

/** Gives pieces that would look empty a mark of their own. */
export function visibleText(text: string): string {
  // The rest of a character, such as a rare emoji, that began in the piece before.
  if (text === "") return "…";
  return text.trim() === "" ? text.replaceAll("\n", "↵").replaceAll(" ", "␣") : text;
}
