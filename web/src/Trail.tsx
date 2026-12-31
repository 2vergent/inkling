import type { Focus } from "./catalogue";

interface Props {
  regions: string[];
  focus: Focus | null;
  onFocus: (focus: Focus | null) => void;
}

/** Where the visitor is, with a way back up: Whole mind › Region › Concept. */
export function Trail({ regions, focus, onFocus }: Props) {
  const steps: { name: string; focus: Focus | null }[] = [{ name: "Whole mind", focus: null }];
  if (focus) {
    steps.push({ name: regions[focus.region]!, focus: { region: focus.region, concept: null } });
    if (focus.concept) steps.push({ name: focus.concept.label, focus });
  }
  return (
    <nav className="trail" aria-label="Where you are">
      <ol>
        {steps.map((step, i) => (
          <li key={i}>
            {i === steps.length - 1 ? (
              <span aria-current="location">{step.name}</span>
            ) : (
              <button type="button" className="link" onClick={() => onFocus(step.focus)}>
                {step.name}
              </button>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
