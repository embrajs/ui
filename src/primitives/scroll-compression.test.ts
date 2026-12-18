import { describe, expect, it } from "vitest";
import {
  computeScrollCompression,
  DEFAULT_MAX_PHYSICAL_SIZE,
  logicalToPhysical,
  physicalToLogical,
} from "./scroll-compression";

describe("ScrollCompression", () => {
  it("stays uncompressed 1:1 below maxPhysicalSize", () => {
    const m = computeScrollCompression(50_000, 500);
    expect(m.compressed).toBe(false);
    expect(m.physicalSize).toBe(50_000);
    expect(m.maxLogicalScroll).toBe(49_500);
    expect(m.maxPhysicalScroll).toBe(49_500);
    expect(m.ratio).toBe(1);
    expect(DEFAULT_MAX_PHYSICAL_SIZE).toBe(1_000_000);

    expect(physicalToLogical(-10, m)).toBe(0);
    expect(physicalToLogical(1234, m)).toBe(1234);
    expect(physicalToLogical(99_999, m)).toBe(49_500);
    expect(logicalToPhysical(-10, m)).toBe(0);
    expect(logicalToPhysical(1234, m)).toBe(1234);
    expect(logicalToPhysical(99_999, m)).toBe(49_500);
  });

  it("compresses huge logical heights cleanly while anchoring top and bottom boundaries", () => {
    // 1,000,000 rows * 28px = 28,000,000px logical height
    const m = computeScrollCompression(28_000_000, 500, 1_000_000);
    expect(m.compressed).toBe(true);
    expect(m.physicalSize).toBe(1_000_000);
    expect(m.maxPhysicalScroll).toBe(999_500);
    expect(m.maxLogicalScroll).toBe(27_999_500);
    expect(m.ratio).toBeCloseTo(27_999_500 / 999_500, 6);

    expect(physicalToLogical(0, m)).toBe(0);
    expect(physicalToLogical(m.maxPhysicalScroll, m)).toBe(m.maxLogicalScroll);
    expect(logicalToPhysical(0, m)).toBe(0);
    expect(logicalToPhysical(m.maxLogicalScroll, m)).toBe(m.maxPhysicalScroll);

    const midLogical = 14_000_000;
    const midPhysical = logicalToPhysical(midLogical, m);
    expect(physicalToLogical(midPhysical, m)).toBeCloseTo(midLogical, 3);
  });

  it("handles degenerate zero/negative sizes and viewport >= maxPhysicalSize", () => {
    const empty = computeScrollCompression(-10, -5);
    expect(empty.compressed).toBe(false);
    expect(empty.maxLogicalScroll).toBe(0);
    expect(physicalToLogical(10, empty)).toBe(0);
    expect(logicalToPhysical(10, empty)).toBe(0);

    const hugeViewport = computeScrollCompression(2000, 1000, 500);
    expect(hugeViewport.compressed).toBe(true);
    expect(hugeViewport.maxPhysicalScroll).toBe(0);
    expect(hugeViewport.ratio).toBe(0);
  });
});
