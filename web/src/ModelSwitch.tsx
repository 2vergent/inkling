import { MODELS, type ModelId } from "./catalogue";

interface Props {
  model: ModelId;
  /** Whether both models' answers to this question were recorded. */
  recorded: boolean;
  onChoose: (model: ModelId) => void;
}

/** Swaps which model answers the question on screen. */
export function ModelSwitch({ model, recorded, onChoose }: Props) {
  return (
    <div className="model-switch">
      <fieldset className="view-switch" aria-label="Which model answers">
        {(Object.keys(MODELS) as ModelId[]).map((id) => (
          <button
            type="button"
            key={id}
            aria-pressed={id === model}
            disabled={!recorded && id !== model}
            onClick={() => id !== model && onChoose(id)}
          >
            {MODELS[id].name}
          </button>
        ))}
      </fieldset>
      <small className="hint">
        {recorded
          ? `${MODELS[model].fullName}, recorded earlier. Each model has its own network.`
          : "The bigger model answers only the example questions marked “2 models”."}
      </small>
    </div>
  );
}
