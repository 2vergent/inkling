import { type ConceptRef, conceptKey } from "./catalogue";
import type { Frame, Link } from "./think";

/** Every measurable link in or out of one concept at this word. */
export function linksOf(frame: Frame, concept: ConceptRef): Link[] {
  const key = conceptKey(concept);
  const active = [...frame.concepts, ...frame.also_active];
  const place = active.findIndex((other) => conceptKey(other) === key);
  const endAt = (position: number): Link["source"] => [active[position]!.layer, active[position]!.index];
  const drawn = [...frame.links, ...frame.side_links].filter(({ source, target }) =>
    [source, target].some((end) => end?.join(":") === key),
  );
  const others = frame.other_links
    .filter(([source, target]) => source === place || target === place)
    .map(([source, target, effect]) => ({
      source: endAt(source),
      target: target === null ? null : endAt(target),
      effect,
    }));
  return [...drawn, ...others];
}
