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
export interface SafeTriangle {
  /** Return whether pointer `(x, y)` lies inside the target rect or its safe corridor. */
  contains(x: number, y: number): boolean;
}

class SafeTriangleImpl implements SafeTriangle {
  readonly ox_: number;
  readonly oy_: number;
  readonly left_: number;
  readonly top_: number;
  readonly right_: number;
  readonly bottom_: number;

  constructor(originX: number, originY: number, target: Rect, slop = 0) {
    this.ox_ = originX;
    this.oy_ = originY;
    this.left_ = target.left - slop;
    this.top_ = target.top - slop;
    this.right_ = target.left + target.width + slop;
    this.bottom_ = target.top + target.height + slop;
  }

  contains(x: number, y: number): boolean {
    const l = this.left_;
    const t = this.top_;
    const r = this.right_;
    const b = this.bottom_;

    if (x >= l && x <= r && y >= t && y <= b) {
      return true;
    }

    const ox = this.ox_;
    const oy = this.oy_;
    // Clockwise perimeter edges (TL->TR, TR->BR, BR->BL, BL->TL) cover the exact convex hull with origin.
    return (
      isPointInTriangle(x, y, ox, oy, l, t, r, t) ||
      isPointInTriangle(x, y, ox, oy, r, t, r, b) ||
      isPointInTriangle(x, y, ox, oy, r, b, l, b) ||
      isPointInTriangle(x, y, ox, oy, l, b, l, t)
    );
  }
}

/**
 * Create a grace corridor connecting a pointer origin to a floating target rectangle.
 * Prevents premature hover/submenu dismissal during diagonal pointer travel.
 */
export function safeTriangle(originX: number, originY: number, target: Rect, slop = 0): SafeTriangle {
  return new SafeTriangleImpl(originX, originY, target, slop);
}
