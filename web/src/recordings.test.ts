import { describe, expect, it } from "vitest";
import { DEPTHS, depthName, depthStage, MODELS, type ModelId } from "./catalogue";
import recordedQuestions from "./recordedQuestions.json";
import { isRecorded, recordingOf } from "./recordings";

const files = import.meta.glob<string>("../public/recordings/*.jsonl", {
  query: "?raw",
  import: "default",
  eager: true,
});
const models = Object.keys(MODELS) as ModelId[];

describe("recordings", () => {
  it("offers a recording only for the exact question that was recorded", () => {
    const [first] = recordedQuestions;
    expect(recordingOf(first!.question, "1b")).toBe(`/recordings/${first!.id}-1b.jsonl`);
    expect(isRecorded("What is my name?")).toBe(false);
    expect(recordingOf("What is my name?", "1b")).toBeNull();
  });

  it.each(recordedQuestions.flatMap(({ id }) => models.map((model) => [id, model] as const)))(
    "holds a whole answer to %s from %s, using only that model's layers",
    (id, model) => {
      const recording = files[`../public/recordings/${id}-${model}.jsonl`];
      expect(recording, `web/public/recordings/${id}-${model}.jsonl: run npm run fetch-data`).toBeDefined();
      const events = recording!
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      expect(events[0].type).toBe("prompt");
      expect(events.at(-1).type).toBe("done");
      const layers = new Set(
        events.flatMap((event) => (event.concepts ?? []).map((concept: { layer: number }) => concept.layer)),
      );
      expect([...layers].sort((a, b) => a - b)).toEqual(DEPTHS.map((depth) => depth.layers[model]));
    },
  );

  it("puts both models' layers at the same four depths", () => {
    for (const model of models) {
      expect(DEPTHS.map((depth) => depthStage(depth.layers[model]))).toEqual([0, 1, 2, 3]);
    }
    expect(depthName(22)).toBe("Final");
  });
});
