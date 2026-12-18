import { trackLeaks } from "@embra/disposable/debug";
import { mount } from "@embra/dom";
import { flush, writable } from "@embra/reactivity";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makePointerEvent } from "../../test/helpers";
import { Scrollbar, type ScrollbarVisibility } from "./scrollbar.view";
import {
  computeScrollbarMetrics,
  scrollPositionFromThumbDelta,
  scrollPositionFromTrackOffset,
  scrollPositionFromTrackPage,
} from "./scrollbar-state";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("scrollbar-state", () => {
  it("computes metrics and inverse scroll mappings cleanly", () => {
    const notNeeded = computeScrollbarMetrics({ visibleSize: 200, scrollSize: 100, scrollPosition: 0 });
    expect(notNeeded.needed).toBe(false);
    expect(scrollPositionFromThumbDelta(0, 10, notNeeded)).toBe(0);
    expect(scrollPositionFromTrackOffset(50, notNeeded)).toBe(0);
    expect(scrollPositionFromTrackPage(0, 200, 50, notNeeded)).toBe(0);

    const zero = computeScrollbarMetrics({ visibleSize: -10, scrollSize: -5, scrollPosition: 0 });
    expect(zero.needed).toBe(false);

    const m = computeScrollbarMetrics({
      visibleSize: 200,
      scrollSize: 1000,
      scrollPosition: 400,
      oppositeSize: 10,
      minThumbSize: 20,
    });
    expect(m.needed).toBe(true);
    expect(m.trackSize).toBe(190);
    expect(m.thumbSize).toBe(38);
    expect(m.maxScroll).toBe(800);
    expect(m.thumbPosition).toBe(76);

    // Clamping out-of-range scrollPosition
    expect(computeScrollbarMetrics({ visibleSize: 200, scrollSize: 1000, scrollPosition: -50 }).thumbPosition).toBe(0);
    expect(computeScrollbarMetrics({ visibleSize: 200, scrollSize: 1000, scrollPosition: 9999 }).thumbPosition).toBe(
      160,
    );

    // Thumb drag delta
    expect(scrollPositionFromThumbDelta(400, 38, m)).toBeCloseTo(600, 2);
    expect(scrollPositionFromThumbDelta(400, -1000, m)).toBe(0);
    expect(scrollPositionFromThumbDelta(400, 1000, m)).toBe(800);

    // Track offset jump
    expect(scrollPositionFromTrackOffset(0, m)).toBe(0);
    expect(scrollPositionFromTrackOffset(190, m)).toBe(800);
    expect(scrollPositionFromTrackOffset(95, m)).toBeCloseTo(400, 2);

    // Track page jump
    expect(scrollPositionFromTrackPage(400, 200, 10, m)).toBe(200);
    expect(scrollPositionFromTrackPage(400, 200, 150, m)).toBe(600);
    expect(scrollPositionFromTrackPage(50, 200, 0, m)).toBe(0);
    expect(scrollPositionFromTrackPage(700, 200, 180, m)).toBe(800);

    // Tiny track where thumbSize === trackSize => ratio === 0
    const tiny = computeScrollbarMetrics({ visibleSize: 15, scrollSize: 100, scrollPosition: 0, minThumbSize: 20 });
    expect(tiny.ratio).toBe(0);
    expect(scrollPositionFromThumbDelta(0, 5, tiny)).toBe(0);
    expect(scrollPositionFromTrackOffset(5, tiny)).toBe(0);
  });
});

describe("Scrollbar view", () => {
  it("handles thumb drag, track page/direct click, hover/visibility, wheel, and zero leaks", () => {
    const report = trackLeaks(() => {
      const visibleSize$ = writable(200);
      const scrollSize$ = writable(1000);
      const scrollPosition$ = writable(200);
      const visibility$ = writable<ScrollbarVisibility>("auto");
      const active$ = writable(false);
      const onScrollTo = vi.fn((pos: number) => scrollPosition$.set(pos));
      const onWheel = vi.fn();
      const onDragStateChange = vi.fn();

      const bar = Scrollbar({
        orientation: "vertical",
        visibleSize$,
        scrollSize$,
        scrollPosition$,
        visibility$,
        active$,
        controlsId: "list-1",
        className: "custom-bar",
        onScrollTo,
        onWheel,
        onDragStateChange,
      });

      const unmount = mount(document.body, bar);
      flush();

      expect(bar.el.getAttribute("role")).toBe("scrollbar");
      expect(bar.el.getAttribute("aria-controls")).toBe("list-1");
      expect(bar.el.getAttribute("data-visible")).toBe("false");

      // Hover reveals auto scrollbar
      bar.el.dispatchEvent(new Event("pointerenter"));
      flush();
      expect(bar.el.getAttribute("data-visible")).toBe("true");
      bar.el.dispatchEvent(new Event("pointerleave"));
      flush();
      expect(bar.el.getAttribute("data-visible")).toBe("false");

      // Visibility modes
      visibility$.set("visible");
      flush();
      expect(bar.el.getAttribute("data-visible")).toBe("true");
      visibility$.set("hidden");
      flush();
      expect(bar.el.getAttribute("data-visible")).toBe("false");
      visibility$.set("auto");
      active$.set(true);
      flush();
      expect(bar.el.getAttribute("data-visible")).toBe("true");

      // Track click (page down & Alt direct jump)
      vi.spyOn(bar.el, "getBoundingClientRect").mockReturnValue({
        top: 0,
        left: 0,
        right: 10,
        bottom: 200,
        width: 10,
        height: 200,
        x: 0,
        y: 0,
        toJSON: () => {},
      });
      bar.el.dispatchEvent(makePointerEvent("pointerdown", { button: 2, clientY: 150 }));
      expect(onScrollTo).not.toHaveBeenCalled();

      bar.el.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientY: 150 }));
      expect(onScrollTo).toHaveBeenCalledWith(400, true);

      bar.el.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientY: 100, altKey: true }));
      expect(onScrollTo).toHaveBeenLastCalledWith(400, true);

      // Thumb pointer drag
      const thumb = bar.el.querySelector("[data-embra-scrollbar-thumb]") as HTMLElement;
      // Right-click ignored
      thumb.dispatchEvent(makePointerEvent("pointerdown", { button: 2, pointerId: 1, clientY: 50 }));
      expect(onDragStateChange).not.toHaveBeenCalled();

      thumb.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 1, buttons: 1, clientY: 80 }));
      flush();
      expect(onDragStateChange).toHaveBeenCalledWith(true);
      expect(bar.el.getAttribute("data-dragging")).toBe("true");

      thumb.dispatchEvent(makePointerEvent("pointermove", { pointerId: 1, buttons: 1, clientY: 100 }));
      expect(onScrollTo).toHaveBeenLastCalledWith(500, false);

      thumb.dispatchEvent(makePointerEvent("pointerup", { pointerId: 1, buttons: 0 }));
      flush();
      expect(onDragStateChange).toHaveBeenLastCalledWith(false);

      // Wheel forwarding
      bar.el.dispatchEvent(new WheelEvent("wheel", { deltaY: 30, bubbles: true, cancelable: true }));
      expect(onWheel).toHaveBeenCalledTimes(1);

      // Not needed state ignores track click
      scrollSize$.set(100);
      flush();
      expect(bar.el.getAttribute("data-needed")).toBe("false");
      onScrollTo.mockClear();
      bar.el.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientY: 50 }));
      expect(onScrollTo).not.toHaveBeenCalled();

      unmount();
      visibleSize$.dispose();
      scrollSize$.dispose();
      scrollPosition$.dispose();
      visibility$.dispose();
      active$.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("supports horizontal orientation and direct jump mode", () => {
    const visibleSize$ = writable(200);
    const scrollSize$ = writable(600);
    const scrollPosition$ = writable(0);
    const onScrollTo = vi.fn((pos: number) => scrollPosition$.set(pos));

    const bar = Scrollbar({
      orientation: "horizontal",
      visibleSize$,
      scrollSize$,
      scrollPosition$,
      pageJumpOnTrackClick: false,
      onScrollTo,
    });
    const unmount = mount(document.body, bar);
    flush();

    vi.spyOn(bar.el, "getBoundingClientRect").mockReturnValue({
      top: 0,
      left: 0,
      right: 200,
      bottom: 10,
      width: 200,
      height: 10,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    bar.el.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientX: 100 }));
    expect(onScrollTo).toHaveBeenCalled();

    const thumb = bar.el.querySelector("[data-embra-scrollbar-thumb]") as HTMLElement;
    thumb.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 2, buttons: 1, clientX: 10 }));
    thumb.dispatchEvent(makePointerEvent("pointermove", { pointerId: 2, buttons: 1, clientX: 40 }));
    thumb.dispatchEvent(makePointerEvent("pointerup", { pointerId: 2, buttons: 0 }));
    expect(onScrollTo).toHaveBeenCalled();

    unmount();
    visibleSize$.dispose();
    scrollSize$.dispose();
    scrollPosition$.dispose();
  });
});
