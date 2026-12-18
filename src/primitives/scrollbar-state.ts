/** Default minimum thumb length in CSS pixels so very long lists remain grabbable. */
export const DEFAULT_MIN_THUMB_SIZE = 20;

/** Input geometry for {@link computeScrollbarMetrics}. */
export interface ScrollbarInput {
  /** Viewport size along the scroll axis. */
  readonly visibleSize: number;
  /** Total scrollable content size along the scroll axis. */
  readonly scrollSize: number;
  /** Current scroll position along the scroll axis. */
  readonly scrollPosition: number;
  /** Thickness reserved for the perpendicular scrollbar at the corner. Defaults to `0`. */
  readonly oppositeSize?: number;
  /** Minimum thumb length in pixels. Defaults to `20`. */
  readonly minThumbSize?: number;
}

/** Computed geometry for a single scrollbar axis. */
export interface ScrollbarMetrics {
  /** Whether content overflows viewport (`scrollSize > visibleSize`). */
  readonly needed: boolean;
  /** Available track length after subtracting `oppositeSize`. */
  readonly trackSize: number;
  /** Thumb length in pixels. */
  readonly thumbSize: number;
  /** Thumb offset in pixels from track start. */
  readonly thumbPosition: number;
  /** Ratio mapping scroll position delta to thumb position delta. */
  readonly ratio: number;
  /** Maximum valid scroll position (`max(0, scrollSize - visibleSize)`). */
  readonly maxScroll: number;
}

/**
 * Pure geometry calculator for a scrollbar track and thumb (inspired by VS Code `ScrollbarState`).
 */
export function computeScrollbarMetrics(input: ScrollbarInput): ScrollbarMetrics {
  const visible = Math.max(input.visibleSize, 0);
  const scroll = Math.max(input.scrollSize, 0);
  const opposite = input.oppositeSize ?? 0;
  const minThumb = input.minThumbSize ?? DEFAULT_MIN_THUMB_SIZE;

  const trackSize = Math.max(0, Math.round(visible - opposite));
  const maxScroll = Math.max(0, scroll - visible);
  const needed = scroll > 0 && maxScroll > 0 && trackSize > 0;

  if (!needed) {
    return {
      needed: false,
      trackSize,
      thumbSize: trackSize,
      thumbPosition: 0,
      ratio: 0,
      maxScroll: 0,
    };
  }

  const rawThumb = Math.floor((visible * trackSize) / scroll);
  const thumbSize = Math.min(trackSize, Math.max(minThumb, rawThumb));
  const thumbTravel = Math.max(0, trackSize - thumbSize);
  const ratio = thumbTravel / maxScroll;
  const clampedPos = input.scrollPosition < 0 ? 0 : Math.min(input.scrollPosition, maxScroll);
  const thumbPosition = Math.round(clampedPos * ratio);

  return {
    needed: true,
    trackSize,
    thumbSize,
    thumbPosition,
    ratio,
    maxScroll,
  };
}

/** Compute desired scroll position after dragging the thumb by `thumbDelta` pixels. */
export function scrollPositionFromThumbDelta(
  startScrollPosition: number,
  thumbDelta: number,
  metrics: ScrollbarMetrics,
): number {
  if (!metrics.needed || metrics.ratio === 0) return 0;
  const next = startScrollPosition + thumbDelta / metrics.ratio;
  return next < 0 ? 0 : Math.min(next, metrics.maxScroll);
}

/** Compute desired scroll position to center the thumb on `trackOffset`. */
export function scrollPositionFromTrackOffset(trackOffset: number, metrics: ScrollbarMetrics): number {
  if (!metrics.needed || metrics.ratio === 0) return 0;
  const desiredThumb = trackOffset - metrics.thumbSize / 2;
  const next = desiredThumb / metrics.ratio;
  return next < 0 ? 0 : Math.min(next, metrics.maxScroll);
}

/** Compute desired scroll position for a page jump before or after the current thumb. */
export function scrollPositionFromTrackPage(
  currentScrollPosition: number,
  visibleSize: number,
  trackOffset: number,
  metrics: ScrollbarMetrics,
): number {
  if (!metrics.needed) return 0;
  const delta = trackOffset < metrics.thumbPosition ? -visibleSize : visibleSize;
  const next = currentScrollPosition + delta;
  return next < 0 ? 0 : Math.min(next, metrics.maxScroll);
}
