import { CoverageNote } from "./CoverageNote";
import { type ConceptRef, conceptKey, DEPTHS, MODELS, type ModelId } from "./catalogue";
import { topLeanings } from "./lookBack";
import { percent } from "./percent";
import type { SeenPiece } from "./pieces";
import { SeenStrip } from "./SeenStrip";
import type { Frame } from "./think";
import { WORD_STAGE } from "./timeline";

interface Props {
  model: ModelId;
  frame: Frame;
  seen: SeenPiece[];
  stage: number;
  onHover: (concept: ConceptRef | null) => void;
  onOpen: (concept: ConceptRef) => void;
}

/** The path from the first layers down to the word, revealed in step with the 3D view. */
export function NowPanel({ model, frame, seen, stage, onHover, onOpen }: Props) {
  const reading = frame.phase === "reading";
  const landed = reading || stage >= WORD_STAGE;
  const leanings = topLeanings(frame.leaned_on);
  return (
    <>
      <h2>{reading ? "Reading this word" : landed ? "How it chose this word" : "Choosing the next word…"}</h2>
      <SeenStrip pieces={seen} />
      <details className="aside">
        <summary>What are these layers?</summary>
        <p>
          The model passes each piece through {MODELS[model].layerCount} layers, and these are the four we can
          read. In every layer, the piece picks up clues from the pieces before it, then works out a little
          more of what they mean. This design is called a transformer.
        </p>
        <p>
          <a href="https://poloclub.github.io/transformer-explainer/" target="_blank" rel="noreferrer">
            See the maths in Transformer Explainer
          </a>
        </p>
      </details>
      <ol className="path">
        {DEPTHS.map((depth, i) => (
          <li key={depth.name} className={i <= stage ? "" : "waiting"} style={{ color: depth.color }}>
            <h3>
              {depth.name} <small>layer {depth.layers[model]}</small>
            </h3>
            {i <= stage &&
              frame.concepts
                .filter((concept) => concept.layer === depth.layers[model])
                .map((concept) => (
                  <button
                    type="button"
                    key={conceptKey(concept)}
                    className="concept"
                    title={`${percent(concept.intensity)} of its strongest`}
                    onPointerEnter={() => onHover(concept)}
                    onPointerLeave={() => onHover(null)}
                    onFocus={() => onHover(concept)}
                    onBlur={() => onHover(null)}
                    onClick={() => onOpen(concept)}
                  >
                    <span>{concept.label}</span>
                    <span className="bar" style={{ width: percent(concept.intensity) }} />
                  </button>
                ))}
          </li>
        ))}
        <li className={`now ${frame.phase} ${landed ? "" : "waiting"}`}>
          <p>{landed ? frame.text.trim() : "?"}</p>
          {!reading && landed && (
            <>
              {leanings ? (
                <>
                  <h3>{leanings.heading}</h3>
                  <ul className="guesses">
                    {leanings.words.map(({ word, text, effect }) => (
                      <li key={word} title={`Without “${text}”, ${percent(effect)} less likely`}>
                        <span>{text}</span>
                        <span className="track">
                          <span className="bar" style={{ width: percent(effect) }} />
                        </span>
                        <span>{percent(effect)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <small className="no-leaning">
                  No single question word mattered much. It may be going by what it has already written.
                </small>
              )}
              <h3>Words it considered</h3>
              <ul className="guesses">
                {frame.guesses.map((guess, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a row is a rank; two guesses can read alike
                  <li key={i}>
                    <span>{guess.text.trim() || "␣"}</span>
                    <span className="track">
                      <span className="bar" style={{ width: percent(guess.probability) }} />
                    </span>
                    <span>{guess.probability < 0.01 ? "<1%" : percent(guess.probability)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </li>
      </ol>
      {landed && <CoverageNote coverage={frame.coverage} />}
    </>
  );
}
