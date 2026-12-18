import { describe, expect, it } from "vitest";
import { RangeMap } from "./range-map";

describe("RangeMap", () => {
  it("handles empty state and paddingTop", () => {
    const map = new RangeMap(10);
    expect(map.count).toBe(0);
    expect(map.totalSize).toBe(10);
    expect(map.paddingTop).toBe(10);
    expect(map.indexAt(0)).toBe(-1);
    expect(map.indexAt(-5)).toBe(-1);
    expect(map.indexAfter(0)).toBe(0);
    expect(map.positionAt(0)).toBe(-1);
    expect(map.sizeAt(0)).toBe(-1);
    expect(map.range(0, 100)).toEqual({ start: 0, end: 0 });

    map.paddingTop = 10; // no-op
    map.paddingTop = 20;
    expect(map.totalSize).toBe(20);
  });

  it("supports O(1) uniform reset and queries", () => {
    const map = new RangeMap(8);
    map.resetUniform(100_000, 28);
    expect(map.count).toBe(100_000);
    expect(map.totalSize).toBe(8 + 2_800_000);
    expect(map.positionAt(0)).toBe(8);
    expect(map.positionAt(1000)).toBe(8 + 28_000);
    expect(map.sizeAt(500)).toBe(28);
    expect(map.indexAt(0)).toBe(0);
    expect(map.indexAt(8)).toBe(0);
    expect(map.indexAt(35)).toBe(0);
    expect(map.indexAt(36)).toBe(1);
    expect(map.indexAt(map.totalSize)).toBe(100_000);
    expect(map.indexAfter(map.totalSize)).toBe(100_000);
    expect(map.range(8, 8 + 28 * 3)).toEqual({ start: 0, end: 3 });

    map.paddingTop = 0;
    expect(map.positionAt(0)).toBe(0);

    map.resetUniform(0, 28);
    expect(map.count).toBe(0);
    expect(map.totalSize).toBe(0);
  });

  it("handles variable sizes, splice consolidation, setSize, and zero-size items", () => {
    const map = new RangeMap();
    map.splice(0, 0, [20, 20, 40, 0, 30, 30]);
    expect(map.count).toBe(6);
    expect(map.totalSize).toBe(140);
    expect(map.positionAt(0)).toBe(0);
    expect(map.positionAt(2)).toBe(40);
    expect(map.positionAt(3)).toBe(80);
    expect(map.positionAt(4)).toBe(80);
    expect(map.positionAt(5)).toBe(110);
    expect(map.positionAt(-1)).toBe(-1);
    expect(map.positionAt(6)).toBe(-1);

    // Zero-size item at index 3 skipped cleanly by binary search without NaN
    expect(map.indexAt(79)).toBe(2);
    expect(map.indexAt(80)).toBe(4);
    expect(map.indexAt(110)).toBe(5);
    expect(map.indexAt(139)).toBe(5);

    // setSize fast-path & out-of-bounds
    expect(map.setSize(-1, 10)).toBe(false);
    expect(map.setSize(6, 10)).toBe(false);
    expect(map.setSize(2, 40)).toBe(false);
    expect(map.setSize(2, 20)).toBe(true);
    expect(map.sizeAt(2)).toBe(20);
    expect(map.totalSize).toBe(120);

    // Splice deleting across groups & clamping negative/overflow args
    map.splice(-5, -2);
    map.splice(100, 5, [50]);
    expect(map.count).toBe(7);
    expect(map.sizeAt(6)).toBe(50);

    map.splice(1, 3, [15]);
    expect(map.count).toBe(5);
    expect([0, 1, 2, 3, 4].map((i) => map.sizeAt(i))).toEqual([20, 15, 30, 30, 50]);

    // Range edge cases
    expect(map.range(50, 50)).toEqual({ start: 0, end: 0 });
    expect(map.range(1000, 1200)).toEqual({ start: 0, end: 0 });
    expect(map.range(-10, 25)).toEqual({ start: 0, end: 2 });
  });
});
