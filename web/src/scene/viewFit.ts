export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

// The resting network spans about 0.7 of the view's height each way, so this leaves a small margin.
const FILL = 1.25;

/**
 * How to draw on a canvas that lies behind panels so the network sits in the part left clear.
 *
 * `x` and `y` shift the picture's centre in pixels; `zoom` scales it.
 */
export function fitView(canvas: { width: number; height: number }, clear: Rect) {
  return {
    x: canvas.width / 2 - (clear.left + clear.width / 2),
    y: canvas.height / 2 - (clear.top + clear.height / 2),
    zoom: Math.max(0.2, (FILL * Math.min(clear.width, clear.height)) / canvas.height),
  };
}
