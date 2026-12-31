import type { Ref } from "react";
import { AskBox } from "./AskBox";
import { MODELS, type ModelId } from "./catalogue";
import { FailureNote } from "./FailureNote";
import { ModelSwitch } from "./ModelSwitch";
import { PlaybackControls } from "./PlaybackControls";
import recordedQuestions from "./recordedQuestions.json";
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

/** The panel against the bottom of the frame: the examples and the question box, then the answer. */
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
  // A changed answer always runs live; the normal one plays from a recording when there is one.
  const recorded = active === 0 && isRecorded(asked);

  return (
    <footer className="dock" ref={dockRef}>
      <span aria-hidden="true" className="crossing left" />
      <span aria-hidden="true" className="crossing right" />
      <div className="title-bar">
        <h2>{run ? "The answer" : "Ask it something"}</h2>
        <p className="note">
          {run
            ? `${MODELS[model].fullName} · ${recorded ? "recorded" : "live"}`
            : `${recordedQuestions.length} examples · 2 models`}
        </p>
      </div>
      <div className="dock-body">
        {failure && <FailureNote failure={failure} />}
        {run && (
          <ModelSwitch
            model={model}
            recorded={isRecorded(asked)}
            onChoose={(wanted) => onAsk(asked, wanted)}
          />
        )}
        {!run && (
          <p className="hint">
            Watch a real AI read your question and pick each word. Or open any dot to see what it responds to.
          </p>
        )}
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
      <AskBox showExamples={!run} onAsk={(question) => onAsk(question, "270m")} />
    </footer>
  );
}
