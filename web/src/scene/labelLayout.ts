export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Lower numbers claim their spot first. */
  priority: number;
  /** Labels that may not move are hidden when their spot is taken. */
  movable: boolean;
}

const GAP = 3;

/** Finds a vertical offset for each label so none overlap; null means there was no room. */
export function layOutLabels(boxes: LabelBox[], maxShift: number): (number | null)[] {
  const offsets: (number | null)[] = boxes.map(() => null);
  const taken: { x: number; y: number; width: number; height: number }[] = [];
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a]!.priority - boxes[b]!.priority);
  for (const i of order) {
    const box = boxes[i]!;
    const step = box.height + GAP;
    const tries = [0];
    if (box.movable) {
      for (let shift = step / 2; shift <= maxShift; shift += step / 2) tries.push(-shift, shift);
    }
    const free = tries.find((shift) => !taken.some((other) => overlap({ ...box, y: box.y + shift }, other)));
    if (free === undefined) continue;
    offsets[i] = free;
    taken.push({ ...box, y: box.y + free });
  }
  return offsets;
}

type Rect = Pick<LabelBox, "x" | "y" | "width" | "height">;

const overlap = (a: Rect, b: Rect) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + GAP &&
  Math.abs(a.y - b.y) < (a.height + b.height) / 2 + GAP;
