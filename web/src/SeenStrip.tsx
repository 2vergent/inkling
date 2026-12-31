import { useEffect, useRef } from "react";
import { type SeenPiece, visibleText } from "./pieces";

/** Everything the model can read at this step, growing by one piece at a time. */
export function SeenStrip({ pieces }: { pieces: SeenPiece[] }) {
  const strip = useRef<HTMLOListElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies(pieces.length): scrolls to each new piece
  useEffect(() => {
    const element = strip.current!;
    // Keeps the newest piece in view, also when a phone's sheet opens or a scrollbar narrows the panel.
    // A new observer reports straight away, so each new piece also scrolls into view.
    const watcher = new ResizeObserver(() => {
      element.scrollLeft = element.scrollWidth;
    });
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [pieces.length]);
  return (
    <section className="seen">
      <h3>
        What it can see <small>{pieces.length} pieces</small>
      </h3>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls sideways, so keyboards need to reach it */}
      <ol className="strip" ref={strip} tabIndex={0} aria-label="Everything the model can see">
        {pieces.map(({ role, text }, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the strip only grows at the end, and pieces repeat
          <li key={i} className={role}>
            {visibleText(text)}
          </li>
        ))}
      </ol>
      <details className="aside">
        <summary>Is that all it has?</summary>
        <p>
          Yes: your question, its own words so far, and hidden markers (dashed) that say who is speaking. Each
          word it picks joins the strip, and it reads the longer strip to pick the next. It has no other
          memory of a conversation, so every question here starts fresh.
        </p>
      </details>
    </section>
  );
}
