import { useEffect, useRef, type CSSProperties } from "react";
import type { Frame, Leaning } from "./think";
import { WORD_STAGE } from "./timeline";

export interface Run {
  /** Identifies the run while its frames are still arriving. */
  id: object;
  title: string;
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
  onInspect: (run: number, frame: number) => void;
}

export function Transcript({ runs, active, frame, stage, reached, leanedOn, onInspect }: Props) {
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Newer browsers return a promise here, which React would mistake for a clean-up function.
    void current.current?.scrollIntoView({ block: "nearest" });
  }, [active, frame]);

  const effects = new Map(leanedOn.map(({ word, effect }) => [word, effect]));

  return runs.map((run, r) => {
    const isActive = r === active;
    const visible = isActive ? run.frames.slice(0, reached + 1) : run.frames;
    const landing = isActive && frame === reached && stage < WORD_STAGE;
    return (
      <div key={run.title}>
        {runs.length > 1 && <h2>{run.title}</h2>}
        {(["reading", "answering"] as const).map((phase) => (
          <p key={phase} className={phase}>
            {visible.map((piece, f) => {
              if (piece.phase !== phase) return null;
              const hidden = phase === "answering" && landing && f === frame;
              const effect = piece.question_word === null ? undefined : effects.get(piece.question_word);
              return (
                <button
                  key={f}
                  ref={isActive && frame === f ? current : undefined}
                  className={effect === undefined ? "word" : "word leaned-on"}
                  style={{ "--effect": effect } as CSSProperties}
                  aria-pressed={isActive && frame === f}
                  onClick={() => onInspect(r, f)}
                >
                  {hidden ? " …" : piece.text}
                </button>
              );
            })}
          </p>
        ))}
      </div>
    );
  });
}
