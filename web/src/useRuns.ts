import { useCallback, useEffect, useRef, useState } from "react";
import type { ModelId } from "./catalogue";
import { recordingOf } from "./recordings";
import type { Run } from "./Transcript";
import { type Frame, type Steering, think } from "./think";
import { joinBlanks } from "./timeline";
import { usePlayback } from "./usePlayback";

export interface Failure {
  message: string;
  retry: () => void;
}

/** The question on screen: its normal answer, an optional changed one, and their playback. */
export function useRuns(onProgress: (progress: number) => void) {
  const [asked, setAsked] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [active, setActive] = useState(0);
  const [reached, setReached] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  /** The normal answer's stream first, then the changed one's. */
  const streams = useRef<AbortController[]>([]);
  const run = runs[active];
  const complete = Boolean(run?.finished) && !failure;
  const playback = usePlayback(run?.frames.length ?? 0, complete, onProgress);
  const { restart, inspect } = playback;

  useEffect(() => setReached((furthest) => Math.max(furthest, playback.frame)), [playback.frame]);

  /**
   * Adds a run to the transcript and streams it. Runs may overlap: the server answers one at a
   * time, so a changed answer waits for the normal one to finish.
   */
  async function start(question: string, title: string, earlier: Run[], source: Parameters<typeof think>[0]) {
    const controller = new AbortController();
    const id = controller.signal;
    streams.current.push(controller);
    const update = (changes: Partial<Run>) =>
      setRuns((all) => all.map((run) => (run.id === id ? { ...run, ...changes } : run)));
    const arrived: Frame[] = [];
    setFailure(null);
    setRuns([...earlier, { id, title, prompt: [], frames: [], finished: false, cutOff: false }]);
    setActive(earlier.length);
    setReached(0);
    restart();
    try {
      const cutOff = await think(
        source,
        (prompt) => update({ prompt }),
        joinBlanks((next) => {
          arrived.push(next);
          update({ frames: [...arrived] });
        }),
        controller.signal,
      );
      update({ cutOff });
    } catch (cause) {
      // An aborted run has been replaced, so nobody is waiting for it.
      if (!controller.signal.aborted) {
        setFailure({
          message: (cause as Error).message,
          retry: () => void start(question, title, earlier, source),
        });
      }
    } finally {
      update({ finished: true });
    }
  }

  /** Plays the recorded answer when there is one; only the small model can answer anything else. */
  function ask(question: string, model: ModelId) {
    const recording = recordingOf(question, model);
    if (!recording && model !== "270m") throw new Error(`No recording of ${model} answering “${question}”`);
    setAsked(question);
    for (const stream of streams.current.splice(0)) stream.abort();
    void start(
      question,
      "Normal answer",
      [],
      recording ? { recording } : { prompt: question, steering: null },
    );
  }

  /** Answers the same question with one concept turned up or down. */
  function change(title: string, steering: Steering) {
    // Keep the normal answer coming for comparison, but drop any earlier change.
    for (const stream of streams.current.splice(1)) stream.abort();
    void start(asked, title, runs.slice(0, 1), { prompt: asked, steering });
  }

  const inspectWord = useCallback(
    (run: number, word: number) => {
      if (run !== active) {
        setActive(run);
        setReached(runs[run]!.frames.length - 1);
      }
      inspect(word);
    },
    [active, inspect, runs],
  );

  return { asked, runs, active, reached, failure, playback, ask, change, inspectWord };
}
