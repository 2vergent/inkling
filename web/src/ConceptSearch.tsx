import { type KeyboardEvent, useMemo, useState } from "react";
import { type Catalogue, type ConceptRef, conceptKey, depthName } from "./catalogue";
import { Icon } from "./Icon";
import { searchConcepts } from "./searchConcepts";

interface Props {
  catalogue: Catalogue;
  onOpen: (concept: ConceptRef) => void;
}

export function ConceptSearch({ catalogue, onOpen }: Props) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(0);
  const [focused, setFocused] = useState(false);
  const results = useMemo(() => searchConcepts(catalogue.concepts, query), [catalogue, query]);
  const open = focused && query.trim().length > 1;

  function choose(concept: ConceptRef) {
    setQuery("");
    onOpen(concept);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && query) {
      // Clears the search only; the network zooms out on the next press.
      event.stopPropagation();
      setQuery("");
    } else if (event.key === "Enter") {
      const concept = results[picked];
      if (!concept) return;
      event.currentTarget.blur();
      choose(concept);
    } else if (results.length > 0 && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setPicked((picked + step + results.length) % results.length);
    }
  }

  return (
    <div className="search">
      <Icon name="search" />
      <input
        role="combobox"
        aria-label="Find a concept"
        aria-expanded={open}
        aria-controls="search-results"
        aria-activedescendant={open && results[picked] ? `result-${picked}` : undefined}
        placeholder="Find a concept, like “music”"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setPicked(0);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
      />
      {open && (
        <div id="search-results" className="results" role="listbox" aria-label="Matching concepts">
          {results.length === 0 && <div className="hint">No concept has that in its name.</div>}
          {results.map((concept, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: focus stays in the box, whose keys pick an option
            <div
              key={conceptKey(concept)}
              id={`result-${i}`}
              role="option"
              tabIndex={-1}
              aria-selected={i === picked}
              // Keeps focus in the box, so the list is still there when the click lands.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(concept)}
            >
              <span>{concept.label}</span>
              <small>
                {catalogue.regions[concept.region]} · {depthName(concept.layer)}
              </small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
