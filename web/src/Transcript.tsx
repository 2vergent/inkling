import { type CSSProperties, useEffect, useRef } from "react";
import { visibleText } from "./pieces";
import type { Frame, Leaning, Piece, PromptPiece } from "./think";
import { WORD_STAGE } from "./timeline";

export interface Run {
  /** Identifies the run while its frames are still arriving. */
  id: object;
  title: string;
  /** Everything the model was given; empty until the run starts. */
  prompt: PromptPiece[];
  frames: Frame[];
  finished: boolean;
  /** Hit the length limit before the model chose to stop. */
  cutOff: boolean;
}

interface Props {
  runs: Run[];
  active: number;
  frame: number;
  stage: number;
  /** Furthest word played in the active run; later ones stay hidden. */
  reached: number;
  /** The question words to light up. */
  leanedOn: Leaning[];
  /** Show each piece the text was cut into, with its number. */
  showCuts: boolean;
  onInspect: (run: number, frame: number) => void;
}

export function Transcript({ runs, active, frame, stage, reached, leanedOn, showCuts, onInspect }: Props) {
  const current = useRef<HTMLButtonElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies(active): the current word may have moved
  // biome-ignore lint/correctness/useExhaustiveDependencies(frame): the current word may have moved
  // biome-ignore lint/correctness/useExhaustiveDependencies(showCuts): the current word changes size
  useEffect(() => {
    // Newer browsers return a promise here, which React would mistake for a clean-up function.
    void current.current?.scrollIntoView({ block: "nearest" });
  }, [active, frame, showCuts]);

  const effects = new Map(leanedOn.map(({ word, effect }) => [word, effect]));

  return runs.map((run, r) => {
    const isActive = r === active;
    const visible = isActive ? run.frames.slice(0, reached + 1) : run.frames;
    const landing = isActive && frame === reached && stage < WORD_STAGE;
    return (
      <div key={run.title}>
        {runs.length > 1 && <h2>{run.title}</h2>}
        {(["reading", "answering"] as const).map((phase) => (
          <p key={phase} className={showCuts ? `${phase} cuts` : phase}>
            {visible.map((piece, f) => {
              if (piece.phase !== phase) return null;
              const hidden = phase === "answering" && landing && f === frame;
              const effect = piece.question_word === null ? undefined : effects.get(piece.question_word);
              return (
                <button
                  type="button"
                  // biome-ignore lint/suspicious/noArrayIndexKey: f is the word's place in the answer, which never changes
                  key={f}
                  ref={isActive && frame === f ? current : undefined}
                  className={effect === undefined ? "word" : "word leaned-on"}
                  style={{ "--effect": effect } as CSSProperties}
                  aria-pressed={isActive && frame === f}
                  onClick={() => onInspect(r, f)}
                >
                  {hidden ? " …" : showCuts ? <Cuts pieces={piece.pieces} /> : piece.text}
                </button>
              );
            })}
          </p>
        ))}
      </div>
    );
  });
}

function Cuts({ pieces }: { pieces: Piece[] }) {
  return pieces.map(({ text, id }, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: a word's pieces never change, and one can repeat
    <span key={i} className="cut">
      {visibleText(text)}
      <small>{id}</small>
    </span>
  ));
}
