import { type FormEvent, useState } from "react";
import recordedQuestions from "./recordedQuestions.json";

interface Props {
  onAsk: (question: string) => void;
}

/** The question box, with the recorded examples as one row of short labels above it. */
export function AskBox({ onAsk }: Props) {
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
      <div className="examples">
        <span className="note" id="examples-label">
          Try
        </span>
        <ul aria-labelledby="examples-label">
          {recordedQuestions.map(({ id, label, question: example }) => (
            <li key={id}>
              <button type="button" title={example} onClick={() => onAsk(example)}>
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <form onSubmit={submit}>
        <input
          aria-label="Your question"
          placeholder="Ask a small AI anything and watch it think…"
          value={question}
          maxLength={300}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit">Ask</button>
      </form>
    </>
  );
}
