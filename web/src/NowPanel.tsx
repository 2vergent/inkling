import { useRef } from "react";
import { CoverageNote } from "./CoverageNote";
import { type ConceptRef, conceptKey, DEPTHS, MODELS, type ModelId } from "./catalogue";
import { Icon } from "./Icon";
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
  const layersAside = useRef<HTMLDetailsElement>(null);

  function explainLayers() {
    const aside = layersAside.current!;
    aside.open = true;
    aside.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <>
      <h2 className="now-word">
        <span className="note">{reading ? "Reading" : landed ? "Chose" : "Choosing"}</span>
        <span className={landed ? "shown" : "shown pulse"}>{landed ? frame.text.trim() || "␣" : "?"}</span>
      </h2>
      <SeenStrip pieces={seen} />
      <ol className="path">
        {DEPTHS.map((depth, i) => (
          <li key={depth.name} className={i <= stage ? "" : "waiting"} style={{ color: depth.color }}>
            <h3>
              {depth.name} <small>layer {depth.layers[model]}</small>
              {i === 0 && (
                <button
                  type="button"
                  className="explain"
                  aria-label="What are these layers?"
                  onClick={explainLayers}
                >
                  <Icon name="help" />
                </button>
              )}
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
        {/* The word itself heads the panel; this last step shows how it was chosen. */}
        {!reading && (
          <li className={landed ? "now" : "now waiting"}>
            {landed ? (
              <>
                {leanings && (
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
                {!leanings && (
                  <small className="no-leaning">
                    No single question word mattered much. It may be going by what it has already written.
                  </small>
                )}
              </>
            ) : (
              <h3>The word</h3>
            )}
          </li>
        )}
      </ol>
      {landed && <CoverageNote coverage={frame.coverage} />}
      <details className="aside">
        <summary>Is that all it has?</summary>
        <p>
          Yes: your question, its own words so far, and hidden markers (dashed) that say who is speaking. Each
          word it picks joins the strip, and it reads the longer strip to pick the next. It has no other
          memory of a conversation, so every question here starts fresh.
        </p>
      </details>
      <details className="aside" ref={layersAside}>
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
    </>
  );
}
