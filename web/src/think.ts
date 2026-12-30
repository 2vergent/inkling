import type { ConceptRef } from "./catalogue";

export interface ActiveConcept extends ConceptRef {
  label: string;
  intensity: number;
}

export interface Link {
  source: [layer: number, index: number];
  /** Null means the word itself. */
  target: [layer: number, index: number] | null;
  /** Share of the target lost when the source is switched off; negative if it grew. */
  effect: number;
}

/** A question word that an answer word depended on. */
export interface Leaning {
  /** Position among the question's words. */
  word: number;
  text: string;
  /** Share of the answer word's probability lost when this word is hidden. */
  effect: number;
}

/** One cut of the text, as the model receives it. */
export interface Piece {
  text: string;
  /** Its number in the model's vocabulary. */
  id: number;
}

/** A piece of what the model is given: the question, or a marker saying who is speaking. */
export interface PromptPiece extends Piece {
  role: "marker" | "question";
}

/** One word piece being read or written, with the concepts and links behind it. */
export interface Frame {
  phase: "reading" | "answering";
  text: string;
  /** The blank pieces joined to the front of `text`, if any, then its own. */
  pieces: Piece[];
  /** How many pieces the model had read by this step, markers included. */
  seen: number;
  guesses: { text: string; probability: number }[];
  concepts: ActiveConcept[];
  links: Link[];
  /** Everything else that was active, with the strongest link of each. */
  also_active: ActiveConcept[];
  side_links: Link[];
  /** Every other measurable link; ends are places in `concepts` followed by `also_active`. */
  other_links: [source: number, target: number | null, effect: number][];
  /** Shares of the model's activity accounted for by the dots shown, and by all known concepts. */
  coverage: { shown: number; extracted: number };
  /** While reading, which question word this piece belongs to; null for punctuation. */
  question_word: number | null;
  /** While answering, every question word with a measurable effect, in question order. */
  leaned_on: Leaning[];
}

export interface Steering extends ConceptRef {
  level: number;
}

/** Worked out by the server as we watch. */
export interface LiveQuestion {
  prompt: string;
  steering: Steering | null;
}

export interface ConceptDetails {
  examples: { before: string; peak: string; after: string }[];
  promotes: string[];
}

/** A frame as the server sends it, one per piece, blank ones included. */
export type PieceFrame = Omit<Frame, "pieces"> & { piece_id: number };

type StreamEvent =
  | { type: "prompt"; pieces: PromptPiece[] }
  | ({ type: "frame" } & PieceFrame)
  | { type: "done"; seconds: number; cut_off: boolean };

/**
 * Plays the model's run, live or from a recording: `onPrompt` once with everything it is given, then `onFrame` for each
 * word piece as it is worked out.
 * Resolves to whether the answer hit the length limit before the model chose to stop.
 */
export async function think(
  source: LiveQuestion | { recording: string },
  onPrompt: (pieces: PromptPiece[]) => void,
  onFrame: (frame: PieceFrame) => void,
  signal: AbortSignal,
): Promise<boolean> {
  const response =
    "recording" in source
      ? await fetch(source.recording, { signal })
      : await fetch("/api/think", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(source),
          signal,
        });
  if (!response.ok || !response.body) {
    throw new Error(`${response.url} answered with status ${response.status}`);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let ending: Extract<StreamEvent, { type: "done" }> | null = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (pending + value).split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) {
      const event = JSON.parse(line) as StreamEvent;
      if (event.type === "prompt") onPrompt(event.pieces);
      else if (event.type === "frame") onFrame(event);
      else ending = event;
    }
  }
  if (!ending) throw new Error(`${response.url} stopped before the answer was complete`);
  return ending.cut_off;
}

export async function loadConceptDetails(
  concept: ConceptRef,
  signal: AbortSignal,
): Promise<ConceptDetails> {
  const response = await fetch(`/api/concepts/${concept.layer}/${concept.index}`, { signal });
  if (!response.ok) {
    throw new Error(`Loading this concept's examples failed with status ${response.status}`);
  }
  return response.json();
}
