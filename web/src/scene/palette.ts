import * as THREE from "three";
import { DEPTHS } from "../catalogue";

const colors = new Map<number, THREE.Color>(
  DEPTHS.map((depth) => [depth.layer, new THREE.Color(depth.color)]),
);

export function depthColor(layer: number): THREE.Color {
  const color = colors.get(layer);
  if (!color) throw new Error(`No color for layer ${layer}; expected one of ${[...colors.keys()]}`);
  return color;
}

/** Links where the source was holding the target back. */
export const HOLDING_BACK = new THREE.Color("#e24b6a");
