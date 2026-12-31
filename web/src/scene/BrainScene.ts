import * as THREE from "three";
import {
  type Catalogue,
  type Concept,
  type ConceptRef,
  conceptKey,
  depthStage,
  type Focus,
} from "../catalogue";
import { linksOf } from "../links";
import type { ActiveConcept, Frame, Link } from "../think";
import { stageStart, WORD_STAGE } from "../timeline";
import type { Overview } from "../wholeAnswer";
import { CameraRig } from "./CameraRig";
import { DotCloud } from "./DotCloud";
import { LinkThreads } from "./LinkThreads";
import { LinkTubes } from "./LinkTubes";
import { depthColor } from "./palette";
import { pickDot } from "./pickDot";
import { type Obstacle, SceneLabels } from "./SceneLabels";

const CENTRE = new THREE.Vector3();
// Below this width only the newest concepts are named, or the names would hide the network.
const ROOM_FOR_ALL_LABELS = 600;
const BALL_PIXELS = 34;
// With more balls than this, each shrinks so that together they cover no more of the network.
const FULL_SIZE_BALLS = 30;
const WORD_LABEL = "word";
const HOVER_LABEL = "hovered";
const OPENED_LABEL = "opened";
const ABOVE_DOT = new THREE.Vector3(0, 0.06, 0);
// How far the view turns from the centre toward the concepts now lighting up.
const FOLLOW = 0.4;

type Marker = THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;

interface LitConcept {
  concept: ActiveConcept;
  at: THREE.Vector3;
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  appears: number;
}

/** The 3D network. `show` sets the current word, `setProgress` how far into it playback is. */
export class BrainScene {
  private readonly scene = new THREE.Scene();
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private readonly rig: CameraRig;
  private readonly timer = new THREE.Timer();
  private readonly labels = new SceneLabels();
  private readonly dots: DotCloud;
  private readonly links: LinkTubes;
  private readonly threads = new LinkThreads();
  private readonly ball = new THREE.SphereGeometry(1, 20, 14);
  private readonly placed = new Map<string, { concept: Concept; dot: number }>();
  private readonly resizeObserver: ResizeObserver;
  private readonly moves = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  private lit: LitConcept[] = [];
  private frame: Frame | undefined;
  private playhead = 0;
  /** Has no playback of its own, so everything in it shows at once. */
  private overview: Overview | null = null;
  private stageLit = -1;
  private drawnLinks: Link[] = [];
  private traced: string | null = null;
  private readonly regionBounds: { centre: THREE.Vector3; radius: number; bottom: number }[];
  private pressedAt = { x: 0, y: 0 };
  private pointer: { x: number; y: number } | null = null;
  private hovered: Concept | null = null;
  private opened: Concept | null = null;
  private explored: number | null = null;
  private readonly hoverMarker = this.createMarker();
  private readonly openedMarker = this.createMarker();

  constructor(
    private readonly container: HTMLElement,
    /** The part of the page the network should sit in, clear of panels. */
    private readonly clearArea: HTMLElement,
    private readonly catalogue: Catalogue,
    private readonly onOpen: (concept: ConceptRef) => void,
    private readonly onOpenRegion: (region: number) => void,
  ) {
    for (const [dot, concept] of catalogue.concepts.entries())
      this.placed.set(conceptKey(concept), { concept, dot });
    this.scene.background = new THREE.Color("#0b0d14");
    container.append(this.renderer.domElement, this.labels.element);
    this.rig = new CameraRig(this.renderer.domElement, this.moves);

    this.dots = new DotCloud(catalogue);
    this.links = new LinkTubes(this.moves);
    this.scene.add(this.dots.points, this.links.group, this.threads.lines);
    this.regionBounds = catalogue.regions.map((_, region) => this.measureRegion(region));
    this.labelRegions();

    this.renderer.domElement.addEventListener("pointerdown", this.rememberPress);
    this.renderer.domElement.addEventListener("click", this.pick);
    this.renderer.domElement.addEventListener("pointermove", this.trackPointer);
    this.renderer.domElement.addEventListener("pointerleave", this.forgetPointer);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resizeObserver.observe(clearArea);
    this.renderer.setAnimationLoop((time) => this.render(time));
  }

  show(frame: Frame | undefined): void {
    this.overview = null;
    this.light(frame);
  }

  /** Lights the main concepts of a whole answer together, without links, which would tangle. */
  showOverview(overview: Overview): void {
    this.overview = overview;
    const { concepts } = overview;
    this.light({
      phase: "answering",
      text: "",
      pieces: [],
      seen: 0,
      guesses: [],
      concepts,
      links: [],
      also_active: [],
      side_links: [],
      other_links: [],
      coverage: { shown: 0, extracted: 0 },
      question_word: null,
      leaned_on: [],
    });
  }

  private light(frame: Frame | undefined): void {
    this.clearWord();
    this.frame = frame;
    this.stageLit = -1;
    if (!frame) {
      this.dots.light(null);
      this.markDots();
      return;
    }
    this.lit = frame.concepts.map((concept) => {
      const at = this.locate([concept.layer, concept.index]);
      const mesh = new THREE.Mesh(
        this.ball,
        new THREE.MeshBasicMaterial({ color: depthColor(concept.layer), transparent: true }),
      );
      mesh.position.copy(at);
      this.scene.add(mesh);
      const appears = stageStart(depthStage(concept.layer));
      return { concept, at, mesh, appears };
    });
    const action = new THREE.Vector3();
    for (const { at } of this.lit) action.addScaledVector(at, FOLLOW / this.lit.length);
    this.rig.watch(action);
    this.links.show(frame.links, this.locateEnd);
    this.showThreads();
    this.markDots();
  }

  private markDots(): void {
    this.mark(HOVER_LABEL, this.hoverMarker, this.hovered);
    this.mark(OPENED_LABEL, this.openedMarker, this.opened);
  }

  setProgress(progress: number): void {
    this.playhead = progress;
  }

  private get progress(): number {
    return this.overview ? 1 : this.playhead;
  }

  /** Keeps only this concept's links bright. */
  trace(concept: ConceptRef | null): void {
    this.traced = concept && conceptKey(concept);
    this.emphasiseThreads();
  }

  /** One hairline per minor concept, plus every link of the opened one. */
  private showThreads(): void {
    if (!this.frame) return;
    const drawn = [...this.frame.links, ...this.frame.side_links];
    const extra = this.opened ? linksOf(this.frame, this.opened).filter((link) => !drawn.includes(link)) : [];
    this.drawnLinks = [...drawn, ...extra];
    this.threads.show([...this.frame.side_links, ...extra], this.locateEnd);
    this.emphasiseThreads();
  }

  private emphasiseThreads(): void {
    this.threads.emphasise((link) => (!this.traced ? 0.22 : this.isTraced(link) ? 0.9 : 0.05));
  }

  /** Flies to a region or concept, or back to the whole network. */
  flyTo(focus: Focus | null): void {
    this.opened = focus?.concept ?? null;
    this.mark(OPENED_LABEL, this.openedMarker, this.opened);
    this.showThreads();
    this.explored = focus?.region ?? null;
    this.dots.explore(this.explored);
    if (this.opened) this.rig.goToConcept(new THREE.Vector3(...this.opened.at));
    else if (focus) {
      const { centre, radius } = this.regionBounds[focus.region]!;
      this.rig.goToRegion(centre, radius);
    } else this.rig.goHome();
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.rig.dispose();
    this.clearWord();
    this.links.dispose();
    this.threads.dispose();
    this.dots.dispose();
    this.hoverMarker.material.dispose();
    this.openedMarker.material.dispose();
    this.ball.dispose();
    this.renderer.dispose();
    this.container.replaceChildren();
  }

  private render(time: number): void {
    this.timer.update(time);
    const seconds = Math.min(0.1, this.timer.getDelta());
    this.lightStage();
    this.dots.update(seconds);
    this.links.update(this.progress, this.timer.getElapsed(), (link) => this.isTraced(link));
    this.threads.update(this.progress);
    const crowding = Math.min(1, Math.sqrt(FULL_SIZE_BALLS / this.lit.length));
    for (const { concept, mesh, appears } of this.lit) {
      const grown = THREE.MathUtils.smoothstep(this.progress, appears - 0.001, appears + 0.07);
      mesh.scale.setScalar(Math.max(1e-4, grown * crowding * (0.026 + 0.045 * concept.intensity)));
      mesh.material.opacity = this.isNearTrace(conceptKey(concept)) ? 1 : 0.2;
    }
    this.rig.update(seconds);
    const { clientWidth: width, clientHeight: height } = this.container;
    const { camera } = this.rig;
    this.dots.resize(height * this.renderer.getPixelRatio() * camera.zoom, camera.fov);
    this.hover();
    this.renderer.render(this.scene, camera);
    this.labels.update(camera, width, height, this.obstacles());
  }

  private obstacles(): Obstacle[] {
    const obstacles = this.lit
      .filter(({ appears }) => this.progress >= appears)
      .map(({ at }) => ({ at, size: BALL_PIXELS }));
    if (this.explored === null) return obstacles;
    const { centre, radius } = this.regionBounds[this.explored]!;
    const { camera } = this.rig;
    const viewHeight =
      (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(centre)) /
      camera.zoom;
    // A square inside the round region, so its own name below stays.
    const size = (1.5 * radius * this.container.clientHeight) / viewHeight;
    return [...obstacles, { at: centre, size }];
  }

  /** Lights dots, their surroundings and labels for every stage playback has reached. */
  private lightStage(): void {
    if (!this.frame) return;
    // Rewinding replays from an unlit state, because `show` runs again for each new word.
    const reached = this.frame.concepts.filter((_, i) => this.progress >= this.lit[i]!.appears);
    const wordLands = this.frame.phase === "reading" || this.progress >= stageStart(WORD_STAGE);
    const stage = reached.length + (wordLands ? 100 : 0);
    if (stage === this.stageLit) return;
    this.stageLit = stage;

    const deepest = Math.max(-1, ...reached.map((concept) => depthStage(concept.layer)));
    const dotOf = (concept: ActiveConcept) => this.placed.get(conceptKey(concept))!.dot;
    this.dots.light([
      ...reached.map((concept) => ({
        dot: dotOf(concept),
        spark: 0.35 + 0.65 * concept.intensity,
        strength: 0.9 + 0.1 * concept.intensity,
      })),
      ...this.frame.also_active
        .filter((concept) => depthStage(concept.layer) <= deepest)
        .map((concept) => ({
          dot: dotOf(concept),
          spark: 0.2 + 0.3 * concept.intensity,
          strength: 0.45 + 0.35 * concept.intensity,
        })),
    ]);
    const roomy = this.container.clientWidth >= ROOM_FOR_ALL_LABELS;
    // An answer has dozens of concepts, so only its themes are named.
    const themes = this.overview && new Set(this.overview.themes.map((theme) => conceptKey(theme.concept)));
    for (const [i, { concept, at }] of this.lit.entries()) {
      const id = conceptKey(concept);
      const named = themes ? themes.has(id) : roomy || depthStage(concept.layer) === deepest;
      if (!reached.includes(concept) || !named) {
        this.labels.remove(id);
        continue;
      }
      this.labels.set(id, concept.label, "lit-label", at.clone().add(new THREE.Vector3(0, 0.15, 0)), {
        priority: 10 + i,
        movable: true,
      });
    }
    const word = this.frame.text.trim();
    if (wordLands && word) {
      this.labels.set(WORD_LABEL, word, `word-label ${this.frame.phase}`, CENTRE, {
        priority: 0,
        movable: false,
      });
    } else this.labels.remove(WORD_LABEL);
  }

  private isTraced(link: Link): boolean {
    if (!this.traced) return true;
    return [link.source, link.target].some((end) => end?.join(":") === this.traced);
  }

  private isNearTrace(key: string): boolean {
    if (!this.traced || this.traced === key) return true;
    return Boolean(
      this.drawnLinks.some(
        (link) => this.isTraced(link) && [link.source, link.target].some((end) => end?.join(":") === key),
      ),
    );
  }

  private readonly locateEnd = (end: Link["target"]) => (end ? this.locate(end) : CENTRE);

  private locate([layer, index]: [number, number]): THREE.Vector3 {
    const found = this.placed.get(`${layer}:${index}`);
    if (!found) throw new Error(`Concept #${index} of layer ${layer} is missing from the concept map`);
    return new THREE.Vector3(...found.concept.at);
  }

  private clearWord(): void {
    for (const { concept, mesh } of this.lit) {
      this.scene.remove(mesh);
      mesh.material.dispose();
      this.labels.remove(conceptKey(concept));
    }
    this.lit = [];
    this.labels.remove(WORD_LABEL);
    this.links.show([], () => CENTRE);
    this.threads.show([], () => CENTRE);
  }

  private measureRegion(region: number) {
    const box = new THREE.Box3();
    for (const concept of this.catalogue.concepts) {
      if (concept.region === region) box.expandByPoint(new THREE.Vector3(...concept.at));
    }
    const size = box.getSize(new THREE.Vector3());
    return {
      centre: box.getCenter(new THREE.Vector3()),
      radius: Math.max(size.x, size.y, size.z) / 2,
      bottom: box.min.y,
    };
  }

  private labelRegions(): void {
    this.catalogue.regions.forEach((name, region) => {
      const { centre, bottom } = this.regionBounds[region]!;
      this.labels.set(`region ${region}`, name, "region-label", centre.clone().setY(bottom - 0.06), {
        priority: 100,
        movable: false,
        onClick: () => this.onOpenRegion(region),
      });
    });
  }

  private readonly rememberPress = (event: PointerEvent) => {
    this.pressedAt = { x: event.clientX, y: event.clientY };
  };

  private readonly pick = (event: MouseEvent) => {
    const dragged = Math.hypot(event.clientX - this.pressedAt.x, event.clientY - this.pressedAt.y) > 5;
    if (dragged) return;
    const concept = this.conceptAt(event.offsetX, event.offsetY);
    if (concept) this.onOpen(concept);
  };

  private readonly trackPointer = (event: PointerEvent) => {
    // Touch has no hover, and a held button means the view is being turned.
    const hovering = event.pointerType !== "touch" && event.buttons === 0;
    this.pointer = hovering ? { x: event.offsetX, y: event.offsetY } : null;
  };

  private readonly forgetPointer = () => {
    this.pointer = null;
  };

  private conceptAt(x: number, y: number): Concept | null {
    const { clientWidth: width, clientHeight: height } = this.container;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), this.rig.camera);
    const hit = ray.intersectObjects(this.lit.map((lit) => lit.mesh))[0];
    const lit = this.lit.find(({ mesh }) => mesh === hit?.object);
    if (lit) return this.placed.get(conceptKey(lit.concept))!.concept;
    const view = new THREE.Matrix4().multiplyMatrices(
      this.rig.camera.projectionMatrix,
      this.rig.camera.matrixWorldInverse,
    );
    const dot = pickDot(this.dots.positions, view.elements, { x, y, width, height });
    return dot === null ? null : this.catalogue.concepts[dot]!;
  }

  /** Names the dot under the pointer. Runs every frame because the view turns by itself. */
  private hover(): void {
    const concept = this.pointer && this.conceptAt(this.pointer.x, this.pointer.y);
    if (concept === this.hovered) return;
    this.hovered = concept;
    this.renderer.domElement.style.cursor = concept ? "pointer" : "";
    this.mark(HOVER_LABEL, this.hoverMarker, concept);
  }

  /** Marks and names a dot, unless the current word already shows it as a ball. */
  private mark(id: string, marker: Marker, concept: Concept | null): void {
    this.labels.remove(id);
    const key = concept && conceptKey(concept);
    marker.visible = concept !== null && !this.lit.some((lit) => conceptKey(lit.concept) === key);
    if (!concept || !marker.visible) return;
    marker.position.set(...concept.at);
    marker.material.color.copy(depthColor(concept.layer));
    this.labels.set(id, concept.label, `lit-label ${id}`, marker.position.clone().add(ABOVE_DOT), {
      priority: id === HOVER_LABEL ? 1 : 2,
      movable: true,
    });
  }

  private createMarker(): Marker {
    const marker = new THREE.Mesh(this.ball, new THREE.MeshBasicMaterial());
    marker.scale.setScalar(0.022);
    marker.visible = false;
    this.scene.add(marker);
    return marker;
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (!width || !height) return;
    const canvas = this.renderer.domElement;
    // Resizing blanks the canvas, so a panel changing size must not trigger it.
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.renderer.setSize(width, height);
    }
    const page = this.container.getBoundingClientRect();
    const clear = this.clearArea.getBoundingClientRect();
    this.rig.fit(width, height, {
      left: clear.left - page.left,
      top: clear.top - page.top,
      width: clear.width,
      height: clear.height,
    });
  }
}
