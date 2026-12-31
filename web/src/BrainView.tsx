import { type RefObject, useEffect, useRef } from "react";
import type { Catalogue, ConceptRef, Focus } from "./catalogue";
import { BrainScene } from "./scene/BrainScene";
import type { Frame } from "./think";
import type { Overview } from "./wholeAnswer";

interface Props {
  catalogue: Catalogue;
  frame: Frame | undefined;
  /** When set, shown instead of the word: every main concept of the answer. */
  overview: Overview | null;
  /** Concept whose links are being traced. */
  traced: ConceptRef | null;
  focus: Focus | null;
  scene: RefObject<BrainScene | null>;
  onOpen: (concept: ConceptRef) => void;
  onOpenRegion: (region: number) => void;
}

/** `onOpen` and `onOpenRegion` must be stable: a new function rebuilds the whole scene. */
export function BrainView({ catalogue, frame, overview, traced, focus, scene, onOpen, onOpenRegion }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const clearArea = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const created = new BrainScene(container.current!, clearArea.current!, catalogue, onOpen, onOpenRegion);
    scene.current = created;
    return () => {
      scene.current = null;
      created.dispose();
    };
  }, [catalogue, onOpen, onOpenRegion, scene]);

  // A new catalogue builds a new scene above, which starts empty and untraced.
  // biome-ignore lint/correctness/useExhaustiveDependencies(catalogue): stands for the new scene
  useEffect(() => {
    if (overview) scene.current?.showOverview(overview);
    else scene.current?.show(frame);
  }, [frame, overview, scene, catalogue]);
  // biome-ignore lint/correctness/useExhaustiveDependencies(catalogue): stands for the new scene
  useEffect(() => scene.current?.trace(traced), [traced, scene, catalogue]);
  useEffect(() => scene.current?.flyTo(focus), [focus, scene]);

  return (
    <>
      <div
        ref={container}
        className="brain"
        role="group"
        aria-label="3D network of the model's concepts. Search finds any concept by name, and the active ones are listed in the side panel."
      />
      <div ref={clearArea} className="clear-area" />
    </>
  );
}
