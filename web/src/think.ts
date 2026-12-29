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

/** One word piece being read or written, with the concepts and links behind it. */
export interface Frame {
  phase: "reading" | "answering";
  text: string;
  guesses: { text: string; probability: number }[];
  concepts: ActiveConcept[];
  links: Link[];
  /** Everything else that was active, with the strongest link of each. */
  also_active: ActiveConcept[];
  side_links: Link[];
  /** While reading, which question word this piece belongs to; null for punctuation. */
  question_word: number | null;
  /** While answering, every question word with a measurable effect, in question order. */
  leaned_on: Leaning[];
}

export interface Steering extends ConceptRef {
  level: number;
}

export interface ConceptDetails {
  examples: { before: string; peak: string; after: string }[];
  promotes: string[];
}

type StreamEvent = ({ type: "frame" } & Frame) | { type: "done"; seconds: number; cut_off: boolean };

/**
 * Streams the model's run, calling `onFrame` for each word piece as it is worked out.
 * Resolves to whether the answer hit the length limit before the model chose to stop.
 */
export async function think(
  prompt: string,
  steering: Steering | null,
  onFrame: (frame: Frame) => void,
  signal: AbortSignal,
): Promise<boolean> {
  const response = await fetch("/api/think", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, steering }),
    signal,
  });
  if (!response.ok || !response.body) {
    throw new Error(`The model server answered with status ${response.status}`);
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
      if (event.type === "frame") onFrame(event);
      else ending = event;
    }
  }
  if (!ending) throw new Error("The model server stopped before the answer was complete");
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
