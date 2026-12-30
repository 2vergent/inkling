import * as THREE from "three";
import type { Link } from "../think";
import { depthStage } from "../catalogue";
import { stageStart, WORD_STAGE } from "../timeline";
import { linkColor, linkCurve } from "./linkShape";

const PULSES_PER_LINK = 3;
const FADED = 0.07;

interface Tube {
  link: Link;
  curve: THREE.QuadraticBezierCurve3;
  mesh: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
  pulses: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[];
  departs: number;
  arrives: number;
}

/** Measured links as curves: thicker means stronger, and pulses show which way it flows. */
export class LinkTubes {
  readonly group = new THREE.Group();
  private readonly pulseShape = new THREE.SphereGeometry(1, 10, 8);
  private tubes: Tube[] = [];

  constructor(private readonly animate: boolean) {}

  show(links: Link[], locate: (end: Link["target"]) => THREE.Vector3): void {
    this.clear();
    this.tubes = links.map((link) => {
      const from = locate(link.source);
      const to = locate(link.target);
      const strength = Math.abs(link.effect);
      const curve = linkCurve(from, to);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, 0.002 + 0.006 * strength, 6),
        new THREE.MeshBasicMaterial({ color: linkColor(link), transparent: true, depthWrite: false }),
      );
      const pulses = Array.from({ length: this.animate ? PULSES_PER_LINK : 0 }, () => {
        const pulse = new THREE.Mesh(
          this.pulseShape,
          new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true }),
        );
        pulse.scale.setScalar(0.008 + 0.009 * strength);
        return pulse;
      });
      this.group.add(mesh, ...pulses);
      return {
        link,
        curve,
        mesh,
        pulses,
        departs: stageStart(depthStage(link.source[0])),
        arrives: stageStart(link.target ? depthStage(link.target[0]) : WORD_STAGE),
      };
    });
  }

  /** `emphasised` decides which links stay bright; the rest fade. */
  update(progress: number, elapsed: number, emphasised: (link: Link) => boolean): void {
    for (const tube of this.tubes) {
      const grown = THREE.MathUtils.clamp(
        (progress - tube.departs) / (tube.arrives - tube.departs),
        0,
        1,
      );
      const bright = emphasised(tube.link);
      const index = tube.mesh.geometry.index!;
      // Whole triangles only: 6 sides, 2 triangles each, 3 corners per triangle.
      tube.mesh.geometry.setDrawRange(0, Math.floor((grown * index.count) / 36) * 36);
      tube.mesh.material.opacity = bright ? 0.75 : FADED;
      tube.pulses.forEach((pulse, i) => {
        const along = (elapsed * 0.45 + i / PULSES_PER_LINK) % 1;
        pulse.visible = bright && along <= grown;
        if (pulse.visible) tube.curve.getPoint(along, pulse.position);
      });
    }
  }

  dispose(): void {
    this.clear();
    this.pulseShape.dispose();
  }

  private clear(): void {
    for (const { mesh, pulses } of this.tubes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      for (const pulse of pulses) pulse.material.dispose();
    }
    this.group.clear();
    this.tubes = [];
  }
}
