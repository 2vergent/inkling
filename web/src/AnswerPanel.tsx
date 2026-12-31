import { type ConceptRef, conceptKey, DEPTHS, depthStage } from "./catalogue";
import { percent } from "./percent";
import type { AnswerWord, Theme } from "./wholeAnswer";

// Repeating a longer answer under every theme would bury the themes.
const QUOTABLE_WORDS = 30;

interface Props {
  words: AnswerWord[];
  themes: Theme[];
  /** Whether playback has shown the whole answer; until then this covers it so far. */
  complete: boolean;
  cutOff: boolean;
  onInspect: (frame: number) => void;
  onHover: (concept: ConceptRef | null) => void;
  onOpen: (concept: ConceptRef) => void;
}

/** How sure the model was of each word, what decided it, and what kept coming back. */
export function AnswerPanel({ words, themes, complete, cutOff, onInspect, onHover, onOpen }: Props) {
  const status = !complete ? "The answer so far." : cutOff ? "Cut off at the length limit." : "Finished.";
  return (
    <>
      <h2>{status} Pick a word to see how it was chosen.</h2>
      <h3>Word by word</h3>
      <ol className="answer-words">
        {words.map(({ frame, text, probability, closeCall, influence }) => (
          <li key={frame}>
            <button
              type="button"
              className={closeCall || influence ? "decisive" : ""}
              onClick={() => onInspect(frame)}
            >
              <span className="certainty">
                <span>{text.trim()}</span>
                <span className="track">
                  <span className="bar" style={{ width: percent(probability) }} />
                </span>
                <span>{percent(probability)}</span>
              </span>
              {closeCall && (
                <small>
                  Close call with {closeCall.text.trim() ? `“${closeCall.text.trim()}”` : "a blank"},{" "}
                  {percent(closeCall.probability)}
                </small>
              )}
              {influence && (
                <small>
                  <Depth layer={influence.concept.layer} />
                  {influence.concept.label}
                  <br />
                  Without it, {percent(influence.effect)} less likely
                </small>
              )}
            </button>
          </li>
        ))}
      </ol>
      {themes.length > 0 && (
        <>
          <h3>Running themes</h3>
          <ul>
            {themes.map(({ concept, frames }) => (
              <li key={conceptKey(concept)}>
                <button
                  type="button"
                  className="theme"
                  onPointerEnter={() => onHover(concept)}
                  onPointerLeave={() => onHover(null)}
                  onFocus={() => onHover(concept)}
                  onBlur={() => onHover(null)}
                  onClick={() => onOpen(concept)}
                >
                  <Depth layer={concept.layer} />
                  {concept.label}
                  <small>
                    {words.length <= QUOTABLE_WORDS ? (
                      words.map(({ frame, text }) => (frames.has(frame) ? <b key={frame}>{text}</b> : text))
                    ) : (
                      <b>
                        {words
                          .filter(({ frame }) => frames.has(frame))
                          .map(({ text }) => text.trim())
                          .join(" · ")}
                      </b>
                    )}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Depth({ layer }: { layer: number }) {
  const depth = DEPTHS[depthStage(layer)];
  return <span className="depth-dot" style={{ background: depth?.color }} title={depth?.name} />;
}
