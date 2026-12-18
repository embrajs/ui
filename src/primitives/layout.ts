/** Two-dimensional size in CSS pixels. */
export interface Size {
  /** Width in CSS pixels. */
  readonly width: number;
  /** Height in CSS pixels. */
  readonly height: number;
}

/** Axis-aligned rectangle in viewport coordinates. */
export interface Rect extends Size {
  /** Top edge coordinate in viewport pixels. */
  readonly top: number;
  /** Left edge coordinate in viewport pixels. */
  readonly left: number;
}

/** Anchor placement mode for {@link layout1d}. */
export type Layout1DMode = "avoid" | "align";

/** One-dimensional anchor specification for {@link layout1d}. */
export interface Layout1DAnchor {
  /** Anchor offset along the axis relative to viewport start. */
  readonly offset: number;
  /** Anchor size along the axis. */
  readonly size: number;
  /** `"before"` places view after anchor; `"after"` places view before anchor. */
  readonly position: "before" | "after";
  /** `"avoid"` (default) places adjacent to anchor; `"align"` aligns edges with anchor. */
  readonly mode?: Layout1DMode;
}

/** Result of {@link layout1d}. */
export interface Layout1DResult {
  /** Computed start offset in pixels along the axis. */
  readonly position: number;
  /** Placement outcome: preferred side fit (`"ok"`), flipped opposite (`"flipped"`), or clamped (`"overlap"`). */
  readonly result: "ok" | "flipped" | "overlap";
}

/**
 * Lay out a one-dimensional view next to an anchor within a viewport.
 * Falls back to flipping sides, then overlapping clamped within bounds.
 */
export function layout1d(viewportSize: number, viewSize: number, anchor: Layout1DAnchor): Layout1DResult {
  const afterBoundary = anchor.mode === "align" ? anchor.offset : anchor.offset + anchor.size;
  const beforeBoundary = anchor.mode === "align" ? anchor.offset + anchor.size : anchor.offset;

  if (anchor.position === "before") {
    if (viewSize <= viewportSize - afterBoundary) {
      return { position: afterBoundary, result: "ok" };
    }
    if (viewSize <= beforeBoundary) {
      return { position: beforeBoundary - viewSize, result: "flipped" };
    }
    return { position: Math.max(viewportSize - viewSize, 0), result: "overlap" };
  }

  if (viewSize <= beforeBoundary) {
    return { position: beforeBoundary - viewSize, result: "ok" };
  }
  if (viewSize <= viewportSize - afterBoundary && beforeBoundary < viewSize / 2) {
    return { position: afterBoundary, result: "flipped" };
  }
  return { position: 0, result: "overlap" };
}

/** Preferred side relative to the anchor for {@link layout2d}. */
export type PlacementSide = "top" | "bottom" | "left" | "right";

/** Cross-axis alignment relative to the anchor for {@link layout2d}. */
export type PlacementAlign = "start" | "center" | "end";

/** Options for {@link layout2d}. */
export interface Layout2DOptions {
  /** Preferred side relative to the anchor. Defaults to `"bottom"`. */
  readonly side?: PlacementSide;
  /** Cross-axis alignment. Defaults to `"start"`. */
  readonly align?: PlacementAlign;
  /** Gap in pixels between anchor and floating view. Defaults to `0`. */
  readonly offset?: number;
  /** Minimum margin from viewport edges. Defaults to `4`. */
  readonly padding?: number;
  /** Flip to opposite side when overflowing the preferred side. Defaults to `true`. */
  readonly flip?: boolean;
  /** Shift along the cross axis to stay inside viewport bounds. Defaults to `true`. */
  readonly shift?: boolean;
}

/** Computed placement returned by {@link layout2d}. */
export interface Layout2DResult {
  /** Final top coordinate in viewport pixels. */
  readonly top: number;
  /** Final left coordinate in viewport pixels. */
  readonly left: number;
  /** Resolved side after optional flip. */
  readonly side: PlacementSide;
  /** Applied cross-axis alignment. */
  readonly align: PlacementAlign;
  /** `true` when flipped to the opposite side due to overflow. */
  readonly flipped: boolean;
  /** Available width on the chosen side within viewport padding. */
  readonly maxWidth: number;
  /** Available height on the chosen side within viewport padding. */
  readonly maxHeight: number;
  /** Distance from floating view's cross-axis start edge to anchor center. */
  readonly arrowOffset: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : Math.min(v, max);
}

function alignStart(anchorStart: number, anchorSize: number, viewSize: number, align: PlacementAlign): number {
  if (align === "center") return anchorStart + (anchorSize - viewSize) / 2;
  if (align === "end") return anchorStart + anchorSize - viewSize;
  return anchorStart;
}

/**
 * Compute collision-aware 2D coordinates for a floating view anchored to a target rect.
 */
export function layout2d(viewport: Rect, view: Size, anchor: Rect, options?: Layout2DOptions): Layout2DResult {
  let side = options?.side ?? "bottom";
  const align = options?.align ?? "start";
  const offset = options?.offset ?? 0;
  const padding = options?.padding ?? 4;
  const allowFlip = options?.flip ?? true;
  const allowShift = options?.shift ?? true;

  const minLeft = viewport.left + padding;
  const maxRight = viewport.left + viewport.width - padding;
  const minTop = viewport.top + padding;
  const maxBottom = viewport.top + viewport.height - padding;
  const availW = Math.max(0, maxRight - minLeft);
  const availH = Math.max(0, maxBottom - minTop);

  let flipped = false;
  let top: number;
  let left: number;
  let maxWidth = availW;
  let maxHeight = availH;
  let arrowOffset: number;

  if (side === "top" || side === "bottom") {
    const spaceAbove = Math.max(0, anchor.top - offset - minTop);
    const spaceBelow = Math.max(0, maxBottom - (anchor.top + anchor.height + offset));

    if (allowFlip) {
      if (side === "bottom" && view.height > spaceBelow && spaceAbove > spaceBelow) {
        side = "top";
        flipped = true;
      } else if (side === "top" && view.height > spaceAbove && spaceBelow > spaceAbove) {
        side = "bottom";
        flipped = true;
      }
    }

    maxHeight = side === "bottom" ? spaceBelow : spaceAbove;
    const rawTop = side === "bottom" ? anchor.top + anchor.height + offset : anchor.top - offset - view.height;
    top = clamp(rawTop, minTop, Math.max(minTop, maxBottom - view.height));

    const rawLeft = alignStart(anchor.left, anchor.width, view.width, align);
    left = allowShift ? clamp(rawLeft, minLeft, Math.max(minLeft, maxRight - view.width)) : rawLeft;
    arrowOffset = clamp(anchor.left + anchor.width / 2 - left, 0, view.width);
  } else {
    const spaceLeft = Math.max(0, anchor.left - offset - minLeft);
    const spaceRight = Math.max(0, maxRight - (anchor.left + anchor.width + offset));

    if (allowFlip) {
      if (side === "right" && view.width > spaceRight && spaceLeft > spaceRight) {
        side = "left";
        flipped = true;
      } else if (side === "left" && view.width > spaceLeft && spaceRight > spaceLeft) {
        side = "right";
        flipped = true;
      }
    }

    maxWidth = side === "right" ? spaceRight : spaceLeft;
    const rawLeft = side === "right" ? anchor.left + anchor.width + offset : anchor.left - offset - view.width;
    left = clamp(rawLeft, minLeft, Math.max(minLeft, maxRight - view.width));

    const rawTop = alignStart(anchor.top, anchor.height, view.height, align);
    top = allowShift ? clamp(rawTop, minTop, Math.max(minTop, maxBottom - view.height)) : rawTop;
    arrowOffset = clamp(anchor.top + anchor.height / 2 - top, 0, view.height);
  }

  return { top, left, side, align, flipped, maxWidth, maxHeight, arrowOffset };
}
