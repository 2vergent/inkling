import * as THREE from "three";
import type { Catalogue } from "../catalogue";
import { type ActiveDot, glowAround } from "./glow";
import { depthColor } from "./palette";

const VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute float region;
  attribute float spark;
  attribute float glowBefore;
  attribute float glowAfter;
  uniform float blend;
  uniform float explored;
  uniform float exploredGlow;
  uniform float pixels;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float lit = mix(glowBefore, glowAfter, blend);
    if (abs(region - explored) < 0.5) lit = max(lit, exploredGlow);
    // 0 for the unused floor, 1 from about half lit: how much of the glow's colour a dot shows.
    float glowing = smoothstep(0.15, 0.55, lit);
    // A fully lit dot shows its depth's colour as it is: brightening it further washed it towards white.
    vec3 color = tint * (0.45 + 0.55 * lit);
    // Half-lit dots are dim and see-through, so on black they read as grey: lift their colour and
    // opacity, and push the colour away from grey, so the patch around a concept shows its depth.
    color *= 1.0 + 0.4 * glowing * (1.0 - lit);
    color = clamp(mix(vec3(dot(color, vec3(0.299, 0.587, 0.114))), color, 1.0 + 0.7 * glowing), 0.0, 1.0);
    // Only the strongest concepts whiten at the core; weaker ones keep their depth's colour.
    vColor = mix(color, vec3(1.0), 0.45 * smoothstep(0.5, 1.0, spark));
    vAlpha = clamp(0.08 + 0.8 * lit + 0.25 * glowing * (1.0 - lit) + spark, 0.0, 1.0);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = pixels * (0.010 + 0.012 * lit + 0.025 * spark) / -view.z;
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float edge = 1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(vColor, vAlpha * edge);
  }
`;

/** Brightness while no word is on screen, and of a region being explored. */
const RESTING_GLOW = 0.4;
// Enough to keep the shape of the unused parts visible.
const UNUSED_GLOW = 0.14;
const EXPLORED_GLOW = 0.5;

export interface Spark extends ActiveDot {
  /** 0–1: size of the dot itself; above 0.5 it also whitens. */
  spark: number;
}

/** Every concept as a dot. Active dots spark and light up the patch of dots around them. */
export class DotCloud {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** x, y, z per dot, in catalogue order. */
  readonly positions: Float32Array;
  private readonly spark: THREE.BufferAttribute;
  private readonly glowBefore: THREE.BufferAttribute;
  private readonly glowAfter: THREE.BufferAttribute;
  private blend = 1;
  private sparking: number[] = [];
  private exploring = false;
  private exploredGlow = 0;

  constructor(catalogue: Catalogue) {
    const count = catalogue.concepts.length;
    const position = new Float32Array(count * 3);
    const tint = new Float32Array(count * 3);
    const region = new Float32Array(count);
    catalogue.concepts.forEach((concept, i) => {
      position.set(concept.at, i * 3);
      tint.set(depthColor(concept.layer).toArray(), i * 3);
      region[i] = concept.region;
    });
    this.positions = position;
    this.spark = new THREE.BufferAttribute(new Float32Array(count), 1);
    this.glowBefore = new THREE.BufferAttribute(new Float32Array(count).fill(RESTING_GLOW), 1);
    this.glowAfter = new THREE.BufferAttribute(new Float32Array(count).fill(RESTING_GLOW), 1);
    const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.BufferAttribute(position, 3))
      .setAttribute("tint", new THREE.BufferAttribute(tint, 3))
      .setAttribute("region", new THREE.BufferAttribute(region, 1))
      .setAttribute("spark", this.spark)
      .setAttribute("glowBefore", this.glowBefore)
      .setAttribute("glowAfter", this.glowAfter);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        blend: { value: 1 },
        explored: { value: -1 },
        exploredGlow: { value: 0 },
        pixels: { value: 1 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
  }

  /** Null means no word is on screen, so the whole network glows softly. */
  light(sparks: Spark[] | null): void {
    // The new glow fades in from whatever is on screen now.
    const before = this.glowBefore.array;
    const after = this.glowAfter.array;
    for (let i = 0; i < before.length; i++) before[i]! += (after[i]! - before[i]!) * this.blend;
    if (sparks) {
      const glow = glowAround(this.positions, sparks);
      for (let i = 0; i < after.length; i++) after[i] = Math.max(UNUSED_GLOW, glow[i]!);
    } else after.fill(RESTING_GLOW);
    this.blend = 0;
    this.glowBefore.needsUpdate = true;
    this.glowAfter.needsUpdate = true;

    for (const dot of this.sparking) this.spark.setX(dot, 0);
    this.sparking = (sparks ?? []).map(({ dot }) => dot);
    for (const { dot, spark } of sparks ?? []) this.spark.setX(dot, spark);
    this.spark.needsUpdate = true;
  }

  /** Keeps a region bright enough to look around in, however quiet it is. */
  explore(region: number | null): void {
    this.exploring = region !== null;
    // Leaving a region keeps its number, so that it can fade out.
    if (region !== null) this.points.material.uniforms.explored!.value = region;
  }

  update(seconds: number): void {
    const ease = 1 - Math.exp(-5 * seconds);
    this.blend += (1 - this.blend) * ease;
    this.exploredGlow += ((this.exploring ? EXPLORED_GLOW : 0) - this.exploredGlow) * ease;
    this.points.material.uniforms.blend!.value = this.blend;
    this.points.material.uniforms.exploredGlow!.value = this.exploredGlow;
  }

  resize(viewportHeight: number, fieldOfView: number): void {
    const scale = viewportHeight / (2 * Math.tan(THREE.MathUtils.degToRad(fieldOfView / 2)));
    this.points.material.uniforms.pixels!.value = scale;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
