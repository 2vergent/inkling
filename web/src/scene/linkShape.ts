import * as THREE from "three";
import type { Link } from "../think";
import { depthColor, HOLDING_BACK } from "./palette";

export const linkColor = (link: Link): THREE.Color =>
  link.effect < 0 ? HOLDING_BACK : depthColor(link.source[0]);

/** Bends each link outwards, so links sharing an end stay distinguishable. */
export function linkCurve(from: THREE.Vector3, to: THREE.Vector3): THREE.QuadraticBezierCurve3 {
  const middle = from.clone().add(to).multiplyScalar(0.5);
  const outward = middle.lengthSq() > 1e-4 ? middle.clone().normalize() : new THREE.Vector3(0, 1, 0);
  middle.addScaledVector(outward, 0.12 + 0.18 * from.distanceTo(to));
  return new THREE.QuadraticBezierCurve3(from, middle, to);
}
