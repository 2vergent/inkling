import * as THREE from "three";
import { layOutLabels } from "./labelLayout";

const MAX_SHIFT = 90;
// Ranks after concept names and before region names, so only region names give way.
const OBSTACLE = { priority: 50, movable: false };

/** Something in the scene that region names must not cover. */
export interface Obstacle {
  at: THREE.Vector3;
  /** On screen, in pixels. */
  size: number;
}

interface Label {
  element: HTMLElement;
  at: THREE.Vector3;
  priority: number;
  movable: boolean;
  width: number;
  height: number;
  /** Eased, so labels glide instead of jumping as the view turns. */
  offset: number;
}

/** HTML labels pinned to points in the scene and kept from covering each other. */
export class SceneLabels {
  readonly element = document.createElement("div");
  private readonly labels = new Map<string, Label>();

  constructor() {
    this.element.className = "scene-labels";
  }

  set(
    id: string,
    text: string,
    className: string,
    at: THREE.Vector3,
    { onClick, ...options }: { priority: number; movable: boolean; onClick?: () => void },
  ): void {
    this.remove(id);
    const element = document.createElement(onClick ? "button" : "div");
    if (onClick) element.addEventListener("click", onClick);
    element.className = className;
    element.textContent = text;
    this.element.append(element);
    const { offsetWidth: width, offsetHeight: height } = element;
    this.labels.set(id, { element, at, ...options, width, height, offset: 0 });
  }

  remove(id: string): void {
    this.labels.get(id)?.element.remove();
    this.labels.delete(id);
  }

  update(camera: THREE.Camera, width: number, height: number, obstacles: Obstacle[]): void {
    const onScreen = (at: THREE.Vector3) => {
      const point = at.clone().project(camera);
      return {
        x: ((point.x + 1) / 2) * width,
        y: ((1 - point.y) / 2) * height,
        inFront: point.z < 1,
      };
    };
    const labels = [...this.labels.values()];
    const boxes = labels.map((label) => ({ ...label, ...onScreen(label.at) }));
    const blocked = obstacles.map(({ at, size }) => ({
      ...OBSTACLE,
      ...onScreen(at),
      width: size,
      height: size,
    }));
    const offsets = layOutLabels([...boxes, ...blocked], MAX_SHIFT);
    labels.forEach((label, i) => {
      const box = boxes[i]!;
      const offset = offsets[i] ?? null;
      const visible = offset !== null && box.inFront;
      label.element.classList.toggle("crowded-out", !visible);
      if (offset === null) return;
      label.offset += (offset - label.offset) * 0.15;
      label.element.style.transform =
        `translate(-50%, -50%) translate(${box.x.toFixed(1)}px, ${(box.y + label.offset).toFixed(1)}px)`;
    });
  }
}
