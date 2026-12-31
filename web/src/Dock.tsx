import { type Ref, useEffect, useRef, useState } from "react";
import { AskBox } from "./AskBox";
import type { ModelId } from "./catalogue";
import { FailureNote } from "./FailureNote";
import { ModelSwitch } from "./ModelSwitch";
import { PlaybackControls } from "./PlaybackControls";
import { isRecorded } from "./recordings";
import { Transcript } from "./Transcript";
import type { Leaning } from "./think";
import type { Failure, useRuns } from "./useRuns";

interface Props {
  dockRef: Ref<HTMLElement>;
  /** The question on screen and its answers, from `useRuns`. */
  question: ReturnType<typeof useRuns>;
  model: ModelId;
  failure: Failure | null;
  leanedOn: Leaning[];
  showCuts: boolean;
  onShowCuts: (show: boolean) => void;
  onAsk: (question: string, model: ModelId) => void;
  /** Called when playback starts again, so the network shows all of itself. */
  onPlay: () => void;
}

/**
 * The panel against the bottom of the frame. Before a question it is only the examples and the
 * question box; once an answer plays, the box folds away behind "New question" to leave the network room.
 */
export function Dock({
  dockRef,
  question,
  model,
  failure,
  leanedOn,
  showCuts,
  onShowCuts,
  onAsk,
  onPlay,
}: Props) {
  const { asked, runs: all, active, reached, playback, inspectWord } = question;
  const run = all[active];
  const frame = run?.frames[playback.frame];
  const [askingAgain, setAskingAgain] = useState(false);
  const askArea = useRef<HTMLDivElement>(null);
  // A changed answer always runs live; the normal one plays from a recording when there is one.
  const recorded = active === 0 && isRecorded(asked);

  useEffect(() => {
    if (askingAgain) askArea.current!.querySelector("input")!.focus();
  }, [askingAgain]);

  function ask(text: string, wanted: ModelId) {
    setAskingAgain(false);
    onAsk(text, wanted);
  }

  return (
    <footer className={run ? "dock answering" : "dock"} ref={dockRef}>
      <span aria-hidden="true" className="crossing left" />
      <span aria-hidden="true" className="crossing right" />
      {run && (
        <div className="title-bar">
          <h2>The answer</h2>
          <div className="dock-actions">
            <ModelSwitch
              model={model}
              recorded={isRecorded(asked)}
              onChoose={(wanted) => ask(asked, wanted)}
            />
            <p className="note">{recorded ? "Recorded" : "Live"}</p>
            <button
              type="button"
              className="quiet"
              aria-expanded={askingAgain}
              onClick={() => setAskingAgain(!askingAgain)}
            >
              New question
            </button>
          </div>
        </div>
      )}
      <div className="dock-body">
        {failure && <FailureNote failure={failure} />}
        {run && (
          <div className="transcript">
            <Transcript
              runs={all}
              active={active}
              frame={playback.frame}
              stage={playback.stage}
              reached={reached}
              leanedOn={leanedOn}
              showCuts={showCuts}
              onInspect={inspectWord}
            />
            {run.frames.length === 0 && !run.finished && (
              <p className="hint pulse">
                {active > 0 && !all[0]!.finished ? "Finishing the normal answer first…" : "Thinking…"}
              </p>
            )}
          </div>
        )}
        {frame && showCuts && (
          <p className="hint">
            Text is cut into pieces before the model reads it. It gets only the numbers, never the letters,
            which is partly why chatbots can struggle with spelling.
          </p>
        )}
        {frame && run && (
          <PlaybackControls
            playback={playback}
            frames={run.frames}
            reached={reached}
            finished={run.finished}
            showCuts={showCuts}
            onShowCuts={onShowCuts}
            onPlay={onPlay}
          />
        )}
      </div>
      {(!run || askingAgain) && (
        <div ref={askArea}>
          <AskBox onAsk={(text) => ask(text, "270m")} />
        </div>
      )}
    </footer>
  );
}
