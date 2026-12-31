import { useCallback, useEffect, useRef, useState } from "react";
import { advance, type Position, stageAt } from "./timeline";

const START: Position = { frame: 0, progress: 0 };

/**
 * Plays `available` words at a readable pace, independent of how fast the model produces them.
 *
 * `onProgress` runs every animation frame for the 3D scene; React only re-renders when the word
 * or stage changes. Once every word of a `complete` answer has played, `overview` turns on.
 */
export function usePlayback(available: number, complete: boolean, onProgress: (progress: number) => void) {
  const position = useRef<Position>(START);
  // Read through a ref so a newly arrived word does not restart the clock and lose time.
  const arrived = useRef({ available, complete });
  const started = available > 0;
  const [shown, setShown] = useState({ frame: 0, stage: 0 });
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  /** Looking at the whole answer instead of one word. */
  const [overview, setOverview] = useState(false);

  const moveTo = useCallback(
    (next: Position) => {
      position.current = next;
      onProgress(next.progress);
      const stage = stageAt(next.progress);
      setShown((now) =>
        now.frame === next.frame && now.stage === stage ? now : { frame: next.frame, stage },
      );
    },
    [onProgress],
  );

  useEffect(() => {
    arrived.current = { available, complete };
  }, [available, complete]);

  useEffect(() => {
    if (!playing || !started) return;
    let last = performance.now();
    let request = requestAnimationFrame(function tick(now) {
      // Capped so a tab returning from the background does not skip words, yet high enough that a
      // slow computer still plays at the right pace.
      const seconds = Math.min(1.5, (now - last) / 1000);
      last = now;
      moveTo(advance(position.current, seconds, speed, arrived.current.available));
      const { frame, progress } = position.current;
      if (arrived.current.complete && progress === 1 && frame === arrived.current.available - 1) {
        setPlaying(false);
        setOverview(true);
        return;
      }
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [playing, speed, started, moveTo]);

  const restart = useCallback(() => {
    moveTo(START);
    setOverview(false);
    setPlaying(true);
  }, [moveTo]);

  /** Jumps to a word and rests with everything about it visible. */
  const inspect = useCallback(
    (frame: number) => {
      setPlaying(false);
      setOverview(false);
      moveTo({ frame, progress: 1 });
    },
    [moveTo],
  );

  const playFrom = useCallback(
    (frame: number) => {
      moveTo({ frame, progress: 0 });
      setOverview(false);
      setPlaying(true);
    },
    [moveTo],
  );

  return {
    ...shown,
    playing,
    speed,
    overview,
    setPlaying,
    setSpeed,
    setOverview,
    restart,
    inspect,
    playFrom,
  };
}
