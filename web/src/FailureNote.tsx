import type { Failure } from "./useRuns";

export function FailureNote({ failure }: { failure: Failure }) {
  return (
    <div className="failure" role="alert">
      <p>
        The model isn't answering right now. <small>{failure.message}</small>
      </p>
      <button type="button" onClick={failure.retry}>
        Try again
      </button>
    </div>
  );
}
