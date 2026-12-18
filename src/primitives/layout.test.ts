import { describe, expect, it } from "vitest";
import { layout1d, layout2d } from "./layout";
import { isPointInTriangle, SafeTriangle } from "./safe-triangle";

describe("layout1d", () => {
  it("lays out after anchor, flips before, or overlaps when viewport too small", () => {
    expect(layout1d(200, 50, { offset: 20, size: 30, position: "before" })).toEqual({
      position: 50,
      result: "ok",
    });
    expect(layout1d(200, 80, { offset: 150, size: 20, position: "before" })).toEqual({
      position: 70,
      result: "flipped",
    });
    expect(layout1d(100, 90, { offset: 40, size: 20, position: "before" })).toEqual({
      position: 10,
      result: "overlap",
    });
    expect(layout1d(50, 90, { offset: 20, size: 10, position: "before" })).toEqual({
      position: 0,
      result: "overlap",
    });
  });

  it("handles position='after' and align mode", () => {
    expect(layout1d(200, 50, { offset: 100, size: 20, position: "after" })).toEqual({
      position: 50,
      result: "ok",
    });
    expect(layout1d(200, 80, { offset: 10, size: 20, position: "after" })).toEqual({
      position: 30,
      result: "flipped",
    });
    expect(layout1d(200, 80, { offset: 60, size: 20, position: "after" })).toEqual({
      position: 0,
      result: "overlap",
    });
    expect(layout1d(200, 50, { offset: 20, size: 30, position: "before", mode: "align" })).toEqual({
      position: 20,
      result: "ok",
    });
    expect(layout1d(200, 50, { offset: 170, size: 20, position: "before", mode: "align" })).toEqual({
      position: 140,
      result: "flipped",
    });
  });
});

describe("layout2d", () => {
  const viewport = { top: 0, left: 0, width: 400, height: 300 };

  it("places below/above with alignment, flip, shift, and arrowOffset", () => {
    const anchor = { top: 100, left: 150, width: 80, height: 30 };
    const r1 = layout2d(viewport, { width: 100, height: 40 }, anchor);
    expect(r1).toMatchObject({ top: 130, left: 150, side: "bottom", align: "start", flipped: false });
    expect(r1.arrowOffset).toBe(40);

    const rCenter = layout2d(viewport, { width: 100, height: 40 }, anchor, { align: "center", offset: 6 });
    expect(rCenter.top).toBe(136);
    expect(rCenter.left).toBe(140);
    expect(rCenter.arrowOffset).toBe(50);

    const rEnd = layout2d(viewport, { width: 100, height: 40 }, anchor, { side: "top", align: "end", offset: 4 });
    expect(rEnd.top).toBe(56);
    expect(rEnd.left).toBe(130);

    // Flip bottom -> top near bottom edge
    const bottomAnchor = { top: 260, left: 10, width: 60, height: 24 };
    const flippedUp = layout2d(viewport, { width: 100, height: 60 }, bottomAnchor, { side: "bottom", offset: 4 });
    expect(flippedUp.side).toBe("top");
    expect(flippedUp.flipped).toBe(true);
    expect(flippedUp.top).toBe(196);

    // Flip top -> bottom near top edge
    const topAnchor = { top: 10, left: 360, width: 30, height: 20 };
    const flippedDown = layout2d(viewport, { width: 100, height: 60 }, topAnchor, { side: "top", offset: 4 });
    expect(flippedDown.side).toBe("bottom");
    expect(flippedDown.flipped).toBe(true);
    // Shifted inside viewport right padding
    expect(flippedDown.left).toBe(296);

    // Without flip/shift
    const raw = layout2d(viewport, { width: 100, height: 60 }, topAnchor, {
      side: "top",
      flip: false,
      shift: false,
      padding: 0,
    });
    expect(raw.side).toBe("top");
    expect(raw.left).toBe(360);
  });

  it("places left/right with flip and shift", () => {
    const rightAnchor = { top: 100, left: 340, width: 40, height: 30 };
    const flippedLeft = layout2d(viewport, { width: 100, height: 50 }, rightAnchor, { side: "right", offset: 6 });
    expect(flippedLeft.side).toBe("left");
    expect(flippedLeft.flipped).toBe(true);
    expect(flippedLeft.left).toBe(234);

    const leftAnchor = { top: 270, left: 10, width: 40, height: 20 };
    const flippedRight = layout2d(viewport, { width: 100, height: 80 }, leftAnchor, { side: "left", offset: 6 });
    expect(flippedRight.side).toBe("right");
    expect(flippedRight.flipped).toBe(true);
    expect(flippedRight.left).toBe(56);
    expect(flippedRight.top).toBe(216);

    const leftFits = layout2d(viewport, { width: 80, height: 50 }, rightAnchor, { side: "left", offset: 6 });
    expect(leftFits.side).toBe("left");
    expect(leftFits.flipped).toBe(false);

    const noShift = layout2d(viewport, { width: 100, height: 80 }, leftAnchor, {
      side: "right",
      flip: false,
      shift: false,
    });
    expect(noShift.top).toBe(270);
  });
});

describe("SafeTriangle", () => {
  it("contains points inside target rect and inside diagonal corridor, excludes outside", () => {
    expect(isPointInTriangle(5, 5, 0, 0, 10, 0, 0, 10)).toBe(true);
    expect(isPointInTriangle(9, 9, 0, 0, 10, 0, 0, 10)).toBe(false);

    const target = { left: 100, top: 50, width: 100, height: 100 };
    const tri = new SafeTriangle(20, 100, target, 4);

    // Inside target
    expect(tri.contains(150, 100)).toBe(true);
    // On corridor from (20, 100) towards target
    expect(tri.contains(60, 100)).toBe(true);
    expect(tri.contains(70, 80)).toBe(true);
    expect(tri.contains(70, 120)).toBe(true);
    // Outside corridor (behind origin or far above/below)
    expect(tri.contains(10, 100)).toBe(false);
    expect(tri.contains(50, 10)).toBe(false);
    expect(tri.contains(50, 190)).toBe(false);
  });

  it("works with default slop and origin above target", () => {
    const target = { left: 50, top: 100, width: 100, height: 40 };
    const tri = new SafeTriangle(100, 40, target);
    expect(tri.contains(100, 70)).toBe(true);
    expect(tri.contains(100, 200)).toBe(false);
  });
});
