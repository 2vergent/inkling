import * as THREE from "three";
import type { Link } from "../think";
import { depthStage } from "../catalogue";
import { stageStart, WORD_STAGE } from "../timeline";
import { linkColor, linkCurve } from "./linkShape";

const PIECES = 14;

const VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute float appears;
  attribute float emphasis;
  uniform float progress;
  varying vec4 vColor;
  void main() {
    vColor = vec4(tint, progress >= appears ? emphasis : 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec4 vColor;
  void main() {
    gl_FragColor = vColor;
  }
`;

/** Links of the minor active concepts: hairlines without pulses, so the main ones stand out. */
export class LinkThreads {
  readonly lines = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      uniforms: { progress: { value: 0 } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
  );
  private links: Link[] = [];

  show(links: Link[], locate: (end: Link["target"]) => THREE.Vector3): void {
    this.links = links;
    const position: number[] = [];
    const tint: number[] = [];
    const appears: number[] = [];
    for (const link of links) {
      const points = linkCurve(locate(link.source), locate(link.target)).getPoints(PIECES);
      const color = linkColor(link).toArray();
      const departs = stageStart(depthStage(link.source[0]));
      const arrives = stageStart(link.target ? depthStage(link.target[0]) : WORD_STAGE);
      for (let piece = 0; piece < PIECES; piece++) {
        for (const end of [piece, piece + 1]) {
          position.push(...points[end]!.toArray());
          tint.push(...color);
          appears.push(departs + ((arrives - departs) * end) / PIECES);
        }
      }
    }
    this.lines.geometry.dispose();
    this.lines.geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
      .setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3))
      .setAttribute("appears", new THREE.Float32BufferAttribute(appears, 1))
      .setAttribute("emphasis", new THREE.Float32BufferAttribute(new Float32Array(appears.length), 1));
  }

  /** `opacityOf` decides how visible each link is. */
  emphasise(opacityOf: (link: Link) => number): void {
    const emphasis = this.lines.geometry.getAttribute("emphasis");
    this.links.forEach((link, i) => {
      const opacity = opacityOf(link);
      for (let corner = 0; corner < PIECES * 2; corner++) emphasis.setX(i * PIECES * 2 + corner, opacity);
    });
    emphasis.needsUpdate = true;
  }

  update(progress: number): void {
    this.lines.material.uniforms.progress!.value = progress;
  }

  dispose(): void {
    this.lines.geometry.dispose();
    this.lines.material.dispose();
  }
}
