import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";

const SWIPE_PIXELS = 24;

interface Props {
  /** Names the content; what the collapsed sheet shows on a phone. */
  summary: string;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  children: ReactNode;
}

/** A side panel on wide screens; on phones, a sheet pulled up from the bottom. */
export function SidePanel({ summary, expanded, onExpand, children }: Props) {
  const pressedAt = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies(summary): new content starts at its top
  useEffect(() => {
    body.current!.scrollTop = 0;
  }, [summary]);

  function release(event: PointerEvent) {
    const moved = event.clientY - pressedAt.current;
    if (Math.abs(moved) > SWIPE_PIXELS) onExpand(moved < 0);
  }

  return (
    <aside className={expanded ? "panel expanded" : "panel"}>
      <button
        type="button"
        className="sheet-handle"
        aria-expanded={expanded}
        onPointerDown={(event) => {
          pressedAt.current = event.clientY;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={release}
        onClick={(event) => {
          // A swipe also ends in a click; only a tap should toggle.
          const swiped = event.detail > 0 && Math.abs(event.clientY - pressedAt.current) > SWIPE_PIXELS;
          if (!swiped) onExpand(!expanded);
        }}
      >
        {summary}
      </button>
      <div className="panel-body" ref={body}>
        {children}
      </div>
    </aside>
  );
}
