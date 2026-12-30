import type { ModelId } from "./catalogue";
import recordedQuestions from "./recordedQuestions.json";

/** Where a model's recorded answer to this question is kept, if we recorded one. */
export function recordingOf(question: string, model: ModelId): string | null {
  const recorded = recordedQuestions.find((entry) => entry.question === question);
  return recorded ? `/recordings/${recorded.id}-${model}.jsonl` : null;
}

export const isRecorded = (question: string) => recordingOf(question, "270m") !== null;
