import { MODELS, type ModelId } from "./catalogue";

interface Props {
  model: ModelId;
  /** Whether both models' answers to this question were recorded. */
  recorded: boolean;
  onChoose: (model: ModelId) => void;
}

/** Swaps which model answers the question on screen. Short enough for the answer's title bar. */
export function ModelSwitch({ model, recorded, onChoose }: Props) {
  return (
    <fieldset className="tabs" aria-label="Which model answers">
      {(Object.keys(MODELS) as ModelId[]).map((id) => (
        <button
          type="button"
          key={id}
          aria-pressed={id === model}
          disabled={!recorded && id !== model}
          // The visible hint was dropped to keep the title bar short, so the reason lives here.
          title={
            recorded
              ? `${MODELS[id].fullName}, recorded earlier. Each model has its own network.`
              : id === model
                ? `${MODELS[id].fullName}, answering live.`
                : "The bigger model answers only the example questions."
          }
          onClick={() => id !== model && onChoose(id)}
        >
          {MODELS[id].name}
        </button>
      ))}
    </fieldset>
  );
}
