import { useEffect, useState } from "react";
import { type Concept, type ConceptRef, conceptKey, depthName } from "./catalogue";
import { Icon } from "./Icon";
import { linksOf } from "./links";
import { type ConceptDetails, type Frame, type Link, loadConceptDetails } from "./think";

// A well-connected concept can have 60 links, which would bury the rest of the card.
const FIRST_LINKS = 8;

export interface Change {
  name: string;
  level: number;
}

const CHANGES: Change[] = [
  { name: "Off", level: 0 },
  { name: "Boost", level: 2 },
  { name: "Overload", level: 3 },
];

interface Props {
  concept: Concept;
  regionName: string;
  frame: Frame | undefined;
  /** Why this concept can't be changed now, if it can't. */
  changeBlocked: string | null;
  onClose: () => void;
  onOpen: (concept: ConceptRef) => void;
  onChange: (concept: Concept, change: Change) => void;
}

/** What is inside one dot: the text that wakes it, what it promotes and what it is wired to. */
export function ConceptCard({ concept, regionName, frame, changeBlocked, onClose, onOpen, onChange }: Props) {
  const [details, setDetails] = useState<ConceptDetails | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setDetails(null);
    setError("");
    loadConceptDetails(concept, controller.signal).then(setDetails, (cause: Error) => {
      if (!controller.signal.aborted) setError(cause.message);
    });
    return () => controller.abort();
  }, [concept]);

  return (
    <section className="card" aria-label={`Inside the concept ${concept.label}`}>
      <button type="button" className="icon-button close" aria-label="Close" onClick={onClose}>
        <Icon name="close" />
      </button>
      <h2 className="card-title">{concept.label}</h2>
      <p className="hint">
        {depthName(concept.layer)} (layer {concept.layer}) · {regionName}
      </p>

      <h3>What wakes this up</h3>
      {error && <p role="alert">{error}</p>}
      {!details && !error && <p className="hint pulse">Loading examples…</p>}
      {details?.examples.map((example, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list per concept; two passages can match
        <blockquote key={i}>
          …{example.before}
          <mark>{example.peak}</mark>
          {example.after}…
        </blockquote>
      ))}

      {details && details.promotes.length > 0 && (
        <>
          <h3>Words it pushes toward</h3>
          <p className="chips">
            {details.promotes.map((word, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list per concept; two pieces can read alike
              <span key={i}>{word.trim() || "␣"}</span>
            ))}
          </p>
        </>
      )}

      {frame && <Wiring key={conceptKey(concept)} concept={concept} frame={frame} onOpen={onOpen} />}

      <h3>Change it</h3>
      <p className="hint">
        {changeBlocked ?? "Answers the same question again. You can ask a new one first."}
      </p>
      {!changeBlocked && (
        <div className="changes">
          {CHANGES.map((change) => (
            <button type="button" key={change.name} onClick={() => onChange(concept, change)}>
              {change.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

type WiringProps = Pick<Props, "concept" | "onOpen"> & { frame: Frame };

function Wiring({ concept, frame, onOpen }: WiringProps) {
  const key = conceptKey(concept);
  const [showAll, setShowAll] = useState(false);
  const active = [...frame.concepts, ...frame.also_active];
  if (!active.some((other) => conceptKey(other) === key)) {
    return (
      <>
        <h3>Wired to</h3>
        <p className="hint">This wasn't active for the current word, so it had no links to measure.</p>
      </>
    );
  }
  const labels = new Map(active.map((other) => [conceptKey(other), other.label]));
  const nameOf = (end: Link["target"]) => {
    if (!end) return <span>the word “{frame.text.trim()}”</span>;
    const [layer, index] = end;
    return (
      <button type="button" className="link" onClick={() => onOpen({ layer, index })}>
        {labels.get(end.join(":"))}
      </button>
    );
  };
  const strongest = (a: Link, b: Link) => Math.abs(b.effect) - Math.abs(a.effect);
  const links = linksOf(frame, concept).sort(strongest);
  const listed = showAll ? links : links.slice(0, FIRST_LINKS);
  const into = listed.filter((link) => link.target?.join(":") === key);
  const outOf = listed.filter((link) => link.source.join(":") === key);
  return (
    <>
      <h3>Wired to, at “{frame.text.trim()}”</h3>
      {links.length === 0 && <p className="hint">No measurable links at this word.</p>}
      <ul className="wiring">
        {into.map((link) => (
          <li key={link.source.join(":")}>
            <span aria-hidden="true">←</span> {nameOf(link.source)} <Effect value={link.effect} />
          </li>
        ))}
        {outOf.map((link) => (
          <li key={link.target?.join(":") ?? "word"}>
            <span aria-hidden="true">→</span> {nameOf(link.target)} <Effect value={link.effect} />
          </li>
        ))}
      </ul>
      {links.length > FIRST_LINKS && (
        <button type="button" className="link" onClick={() => setShowAll(!showAll)}>
          {showAll ? `Show the strongest ${FIRST_LINKS}` : `Show all ${links.length}`}
        </button>
      )}
    </>
  );
}

function Effect({ value }: { value: number }) {
  const percent = `${Math.round(Math.abs(value) * 100)}%`;
  return value < 0 ? <b className="against">holds back {percent}</b> : <b>feeds {percent}</b>;
}
