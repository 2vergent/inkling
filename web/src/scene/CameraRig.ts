import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { fitView, type Rect } from "./viewFit";

const CENTRE = new THREE.Vector3();
const HOME = new THREE.Vector3(0, 0.4, 4.7);
const CONCEPT_DISTANCE = 1.7;
const DISTANCE_PER_RADIUS = 4;

/** The camera: visitor controls, flights between places, and framing beside the panels. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 50);
  private readonly controls: OrbitControls;
  private readonly watching = new THREE.Vector3();
  private flight: { position: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private atHome = true;
  private size = { width: 1, height: 1 };
  private framing: ReturnType<typeof fitView> | null = null;
  private wanted = { x: 0, y: 0, zoom: 1 };

  constructor(
    canvas: HTMLCanvasElement,
    private readonly moves: boolean,
  ) {
    this.camera.position.copy(HOME);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 9;
    this.controls.autoRotate = moves;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.addEventListener("start", () => (this.flight = null));
  }

  goHome(): void {
    this.fly(CENTRE, HOME, true);
  }

  goToConcept(at: THREE.Vector3): void {
    const offset = this.camera.position.clone().sub(at);
    this.fly(at, offset.clampLength(this.controls.minDistance, CONCEPT_DISTANCE), false);
  }

  /** Leans toward the outside of the network, so other regions are less in the way. */
  goToRegion(centre: THREE.Vector3, radius: number): void {
    const offset = this.camera.position.clone().sub(centre).normalize();
    offset.add(centre.clone().normalize()).setLength(radius * DISTANCE_PER_RADIUS);
    this.fly(centre, offset, false);
  }

  /** The point to drift toward while the whole network is in view. */
  watch(point: THREE.Vector3): void {
    this.watching.copy(point);
  }

  fit(width: number, height: number, clear: Rect): void {
    this.size = { width, height };
    this.camera.aspect = width / height;
    this.wanted = fitView(this.size, clear);
    if (!this.framing || !this.moves) this.framing = { ...this.wanted };
  }

  update(seconds: number): void {
    if (this.flight) {
      const ease = 1 - Math.exp(-3.5 * seconds);
      this.camera.position.lerp(this.flight.position, ease);
      this.controls.target.lerp(this.flight.target, ease);
      if (this.camera.position.distanceTo(this.flight.position) < 0.01) this.flight = null;
    } else if (this.moves && this.atHome) {
      this.controls.target.lerp(this.watching, 1 - Math.exp(-1.2 * seconds));
    }
    if (this.framing) {
      const ease = 1 - Math.exp(-6 * seconds);
      this.framing.x += (this.wanted.x - this.framing.x) * ease;
      this.framing.y += (this.wanted.y - this.framing.y) * ease;
      this.framing.zoom += (this.wanted.zoom - this.framing.zoom) * ease;
      const { width, height } = this.size;
      this.camera.zoom = this.framing.zoom;
      // Also refreshes the projection for the new zoom.
      this.camera.setViewOffset(width, height, this.framing.x, this.framing.y, width, height);
    }
    this.controls.update();
  }

  dispose(): void {
    this.controls.dispose();
  }

  private fly(target: THREE.Vector3, offset: THREE.Vector3, home: boolean): void {
    this.atHome = home;
    this.controls.autoRotate = this.moves && home;
    const position = target.clone().add(offset);
    if (this.moves) {
      this.flight = { position, target: target.clone() };
    } else {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
    }
  }
}
