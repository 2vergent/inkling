import { conceptKey } from "./catalogue";
import type { ActiveConcept, Frame } from "./think";

// A runner-up at least half as likely as the word itself nearly won.
const CLOSE_CALL = 0.5;
// Concepts in only one or two words are mostly coincidence.
const THEME_WORDS = 3;
const MAX_THEMES = 5;

export interface AnswerWord {
  /** Position among all the run's frames, question included. */
  frame: number;
  text: string;
  probability: number;
  closeCall: Frame["guesses"][number] | null;
  /** The main concept whose removal made the word least likely, if any had a measurable effect. */
  influence: { concept: ActiveConcept; effect: number } | null;
}

export interface Theme {
  concept: ActiveConcept;
  /** The frames it was a main concept for. */
  frames: Set<number>;
}

/** What the network shows for a whole answer. */
export interface Overview {
  concepts: ActiveConcept[];
  themes: Theme[];
}

/** One entry per word of the answer; question words are left out. */
export function answerWords(frames: Frame[]): AnswerWord[] {
  return frames.flatMap((frame, i) => {
    if (frame.phase === "reading") return [];
    // The model always picks its likeliest word, so the first guess is the word itself.
    const [chosen, runnerUp] = frame.guesses;
    const probability = chosen!.probability;
    const close = runnerUp && runnerUp.probability >= CLOSE_CALL * probability;
    return [
      {
        frame: i,
        text: frame.text,
        probability,
        closeCall: close ? runnerUp : null,
        influence: strongestInfluence(frame),
      },
    ];
  });
}

function strongestInfluence(frame: Frame): AnswerWord["influence"] {
  const link = frame.links
    .filter(({ target, effect }) => target === null && effect > 0)
    .sort((a, b) => b.effect - a.effect)[0];
  const concept = link && frame.concepts.find((shown) => conceptKey(shown) === link.source.join(":"));
  return concept ? { concept, effect: link.effect } : null;
}

/** Every main concept of the answer at its strongest, the most recurring first. */
export function mainConcepts(frames: Frame[]): Theme[] {
  const found = new Map<string, Theme>();
  frames.forEach((frame, i) => {
    if (frame.phase === "reading") return;
    for (const concept of frame.concepts) {
      const known = found.get(conceptKey(concept));
      found.set(conceptKey(concept), {
        concept: known && known.concept.intensity > concept.intensity ? known.concept : concept,
        frames: new Set(known?.frames).add(i),
      });
    }
  });
  return [...found.values()].sort((a, b) => b.frames.size - a.frames.size);
}

export const runningThemes = (concepts: Theme[]): Theme[] =>
  concepts.filter(({ frames }) => frames.size >= THEME_WORDS).slice(0, MAX_THEMES);
