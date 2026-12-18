import type { Rect } from "./layout";

function sign(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  return (px - bx) * (ay - by) - (ax - bx) * (py - by);
}

/** Return whether `(px, py)` lies inside or on the boundary of triangle `(a, b, c)`. */
export function isPointInTriangle(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): boolean {
  const d1 = sign(px, py, ax, ay, bx, by);
  const d2 = sign(px, py, bx, by, cx, cy);
  const d3 = sign(px, py, cx, cy, ax, ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/**
 * Grace corridor connecting a pointer origin to a floating target rectangle.
 * Prevents premature hover/submenu dismissal during diagonal pointer travel.
 */
export class SafeTriangle {
  readonly #ox: number;
  readonly #oy: number;
  readonly #left: number;
  readonly #top: number;
  readonly #right: number;
  readonly #bottom: number;

  constructor(originX: number, originY: number, target: Rect, slop = 0) {
    this.#ox = originX;
    this.#oy = originY;
    this.#left = target.left - slop;
    this.#top = target.top - slop;
    this.#right = target.left + target.width + slop;
    this.#bottom = target.top + target.height + slop;
  }

  /** Return whether pointer `(x, y)` lies inside the target rect or its safe corridor. */
  contains(x: number, y: number): boolean {
    const l = this.#left;
    const t = this.#top;
    const r = this.#right;
    const b = this.#bottom;

    if (x >= l && x <= r && y >= t && y <= b) {
      return true;
    }

    const ox = this.#ox;
    const oy = this.#oy;
    // Clockwise perimeter edges (TL->TR, TR->BR, BR->BL, BL->TL) cover the exact convex hull with origin.
    return (
      isPointInTriangle(x, y, ox, oy, l, t, r, t) ||
      isPointInTriangle(x, y, ox, oy, r, t, r, b) ||
      isPointInTriangle(x, y, ox, oy, r, b, l, b) ||
      isPointInTriangle(x, y, ox, oy, l, b, l, t)
    );
  }
}
