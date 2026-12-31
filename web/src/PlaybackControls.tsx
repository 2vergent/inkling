import { Icon } from "./Icon";
import type { Frame } from "./think";
import type { usePlayback } from "./usePlayback";

const SPEEDS = [1, 2, 4, 0.5];
// With more words than this, gaps between the bars would leave no room for the bars on a phone.
const ROOM_FOR_GAPS = 60;

interface Props {
  playback: ReturnType<typeof usePlayback>;
  frames: Frame[];
  /** Furthest word played; later ones are not named, so the answer isn't given away. */
  reached: number;
  finished: boolean;
  showCuts: boolean;
  onShowCuts: (show: boolean) => void;
  onPlay: () => void;
}

export function PlaybackControls({
  playback,
  frames,
  reached,
  finished,
  showCuts,
  onShowCuts,
  onPlay,
}: Props) {
  const { frame, playing, speed } = playback;
  const last = frames.length - 1;
  const atEnd = frame === last && finished;
  const answerStart = frames.findIndex(({ phase }) => phase === "answering");
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;

  function toggle() {
    if (playing && !atEnd) return playback.setPlaying(false);
    onPlay();
    if (atEnd) playback.restart();
    else playback.playFrom(Math.min(last, frame + 1));
  }

  return (
    <div className="controls">
      <button
        type="button"
        className="icon-button"
        aria-label="Previous word"
        onClick={() => playback.inspect(Math.max(0, frame - 1))}
      >
        <Icon name="previous" />
      </button>
      <button
        type="button"
        className="icon-button main"
        aria-label={atEnd ? "Replay" : playing ? "Pause" : "Play"}
        onClick={toggle}
      >
        <Icon name={atEnd ? "replay" : playing ? "pause" : "play"} />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label="Next word"
        onClick={() => playback.inspect(Math.min(last, frame + 1))}
      >
        <Icon name="next" />
      </button>
      <div className={frames.length > ROOM_FOR_GAPS ? "timeline dense" : "timeline"}>
        {frames.map((piece, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: one mark per word, which only ever joins the end
          <span key={i} className={`${piece.phase} ${i < frame ? "played" : i === frame ? "current" : ""}`} />
        ))}
        <input
          type="range"
          aria-label="Word"
          aria-valuetext={frame <= reached ? frames[frame]!.text.trim() : undefined}
          min={0}
          max={Math.max(1, last)}
          value={frame}
          onChange={(event) => playback.inspect(Math.min(last, Number(event.target.value)))}
        />
      </div>
      <button
        type="button"
        className="quiet"
        aria-label={`Speed ${speed} times. Change to ${nextSpeed} times`}
        onClick={() => playback.setSpeed(nextSpeed)}
      >
        {speed}×
      </button>
      <button type="button" className="quiet" aria-pressed={showCuts} onClick={() => onShowCuts(!showCuts)}>
        Show the cuts
      </button>
      {answerStart > frame && (
        <button
          type="button"
          className="quiet"
          onClick={() => {
            onPlay();
            playback.playFrom(answerStart);
          }}
        >
          Skip to the answer
        </button>
      )}
    </div>
  );
}
