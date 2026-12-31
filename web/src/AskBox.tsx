import { type FormEvent, useState } from "react";
import { Icon } from "./Icon";
import { isRecorded } from "./recordings";

const EXAMPLES = [
  "A train leaves at 3 pm and arrives at 7 pm. How long is the trip?",
  "Which animal is the tallest?",
  "Who wrote Romeo and Juliet?",
  "What is the capital of France?",
  "What is 7 plus 5?",
  "Tell me a very short story.",
  "What should I do this weekend?",
];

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
          {EXAMPLES.map((example) => (
            <button type="button" key={example} onClick={() => onAsk(example)}>
              {example}
              {isRecorded(example) && <small>2 models</small>}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit}>
        <input
          aria-label="Your question"
          placeholder={showExamples ? "Ask it something…" : "Ask something else…"}
          value={question}
          maxLength={300}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit" className="icon-button main" aria-label="Ask">
          <Icon name="send" />
        </button>
      </form>
    </>
  );
}
