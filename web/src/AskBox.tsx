import { type FormEvent, useState } from "react";
import recordedQuestions from "./recordedQuestions.json";

interface Props {
  showExamples: boolean;
  onAsk: (question: string) => void;
}

export function AskBox({ showExamples, onAsk }: Props) {
  const [question, setQuestion] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;
    setQuestion("");
    onAsk(trimmed);
  }

  return (
    <>
      {showExamples && (
        <div className="examples">
          {recordedQuestions.map(({ id, question: example }) => (
            <button type="button" key={id} onClick={() => onAsk(example)}>
              {example}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit}>
        <input
          aria-label="Your question"
          placeholder={showExamples ? "Or ask your own question…" : "Ask something else…"}
          value={question}
          maxLength={300}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit">Ask</button>
      </form>
    </>
  );
}
