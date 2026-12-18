/**
 * Default maximum physical scroll dimension in CSS pixels before compression engages.
 * Stays safely below all browser layout caps (Chromium ~16.7M, Firefox ~17.8M, Safari ~33.5M).
 */
export const DEFAULT_MAX_PHYSICAL_SIZE = 1_000_000;

/** Coordinate mapping metrics between logical and physical scroll space. */
export interface ScrollCompressionMetrics {
  /** `true` when `logicalSize` exceeds `maxPhysicalSize`. */
  readonly compressed: boolean;
  /** Logical total content size in CSS pixels. */
  readonly logicalSize: number;
  /** Viewport size in CSS pixels. */
  readonly viewportSize: number;
  /** Safe physical spacer size in CSS pixels. */
  readonly physicalSize: number;
  /** Maximum valid logical scroll offset (`max(0, logicalSize - viewportSize)`). */
  readonly maxLogicalScroll: number;
  /** Maximum valid physical scroll offset (`max(0, physicalSize - viewportSize)`). */
  readonly maxPhysicalScroll: number;
  /** Logical-to-physical scroll ratio (`1` when uncompressed). */
  readonly ratio: number;
}

/**
 * Compute mapping metrics between a potentially massive logical virtual space and a safe physical scroll space.
 */
export function computeScrollCompression(
  logicalSize: number,
  viewportSize: number,
  maxPhysicalSize: number = DEFAULT_MAX_PHYSICAL_SIZE,
): ScrollCompressionMetrics {
  const safeLogical = Math.max(logicalSize, 0);
  const safeViewport = Math.max(viewportSize, 0);
  const maxLogicalScroll = Math.max(0, safeLogical - safeViewport);

  if (safeLogical <= maxPhysicalSize || maxLogicalScroll === 0) {
    return {
      compressed: false,
      logicalSize: safeLogical,
      viewportSize: safeViewport,
      physicalSize: safeLogical,
      maxLogicalScroll,
      maxPhysicalScroll: maxLogicalScroll,
      ratio: 1,
    };
  }

  const physicalSize = Math.max(safeViewport, maxPhysicalSize);
  const maxPhysicalScroll = Math.max(0, physicalSize - safeViewport);
  const ratio = maxPhysicalScroll > 0 ? maxLogicalScroll / maxPhysicalScroll : 0;

  return {
    compressed: true,
    logicalSize: safeLogical,
    viewportSize: safeViewport,
    physicalSize,
    maxLogicalScroll,
    maxPhysicalScroll,
    ratio,
  };
}

/** Map a physical DOM scroll offset to its corresponding logical virtual scroll offset. */
export function physicalToLogical(physicalScroll: number, metrics: ScrollCompressionMetrics): number {
  if (physicalScroll <= 0 || metrics.maxLogicalScroll === 0) return 0;
  if (physicalScroll >= metrics.maxPhysicalScroll) return metrics.maxLogicalScroll;
  return metrics.compressed ? physicalScroll * metrics.ratio : physicalScroll;
}

/** Map a logical virtual scroll offset to its corresponding physical DOM scroll offset. */
export function logicalToPhysical(logicalScroll: number, metrics: ScrollCompressionMetrics): number {
  if (logicalScroll <= 0 || metrics.maxPhysicalScroll === 0) return 0;
  if (logicalScroll >= metrics.maxLogicalScroll) return metrics.maxPhysicalScroll;
  return metrics.compressed ? logicalScroll / metrics.ratio : logicalScroll;
}
