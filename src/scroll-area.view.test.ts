import { trackLeaks } from "@embra/disposable/debug";
import { el, mount } from "@embra/dom";
import { flush } from "@embra/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver, MockResizeObserver, makePointerEvent } from "../test/helpers";
import { ScrollArea } from "./scroll-area.view";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function setScrollDims(
  node: HTMLElement,
  dims: { clientWidth: number; clientHeight: number; scrollWidth: number; scrollHeight: number },
): void {
  Object.defineProperties(node, {
    clientWidth: { configurable: true, value: dims.clientWidth },
    clientHeight: { configurable: true, value: dims.clientHeight },
    scrollWidth: { configurable: true, value: dims.scrollWidth },
    scrollHeight: { configurable: true, value: dims.scrollHeight },
  });
}

describe("ScrollArea", () => {
  it("syncs native scrolling, overlay scrollbars, scroll shadows, and auto-hide with zero leaks", () => {
    vi.useFakeTimers();
    const report = trackLeaks(() => {
      const onScroll = vi.fn();
      const area = ScrollArea(
        {
          vertical: "auto",
          horizontal: "auto",
          shadows: true,
          autoHideDelay: 200,
          viewportId: "sa-vp",
          className: "my-sa",
          onScroll,
        },
        el("div", "long content"),
      );

      const unmount = mount(document.body, area);
      setScrollDims(area.viewport, { clientWidth: 200, clientHeight: 150, scrollWidth: 500, scrollHeight: 800 });
      MockResizeObserver.triggerAll(area.viewport, 200, 150);
      flush();

      expect(area.el.getAttribute("data-shadow-top")).toBe("false");
      expect(area.el.getAttribute("data-shadow-bottom")).toBe("true");
      expect(area.el.getAttribute("data-shadow-left")).toBe("false");
      expect(area.el.getAttribute("data-shadow-right")).toBe("true");

      // Native scroll updates signals, shadows, and reveals scrollbars temporarily
      area.viewport.scrollTop = 100;
      area.viewport.scrollLeft = 50;
      area.viewport.dispatchEvent(new Event("scroll"));
      flush();

      expect(area.scrollTop$.value).toBe(100);
      expect(area.scrollLeft$.value).toBe(50);
      expect(area.el.getAttribute("data-shadow-top")).toBe("true");
      expect(area.el.getAttribute("data-shadow-left")).toBe("true");
      expect(onScroll).toHaveBeenCalledWith({ scrollTop: 100, scrollLeft: 50 });

      const vBar = area.el.querySelector('[data-orientation="vertical"]') as HTMLElement;
      const hBar = area.el.querySelector('[data-orientation="horizontal"]') as HTMLElement;
      expect(vBar.getAttribute("data-visible")).toBe("true");
      expect(hBar.getAttribute("data-visible")).toBe("true");

      // Subsequent scroll extends deadline via scrollReveal re-arm without churn
      vi.advanceTimersByTime(100);
      area.viewport.scrollTop = 120;
      area.viewport.dispatchEvent(new Event("scroll"));
      vi.advanceTimersByTime(100);
      flush();
      expect(vBar.getAttribute("data-visible")).toBe("true");

      // Auto-hide after extended delay elapses
      vi.advanceTimersByTime(100);
      flush();
      expect(vBar.getAttribute("data-visible")).toBe("false");

      // Hover reveals & leave hides
      area.el.dispatchEvent(new Event("pointerenter"));
      flush();
      expect(vBar.getAttribute("data-visible")).toBe("true");
      area.el.dispatchEvent(new Event("pointerleave"));
      flush();
      expect(vBar.getAttribute("data-visible")).toBe("false");

      // Scrollbar interaction updates viewport directly & smoothly
      const scrollToSpy = vi.fn(({ top, left }: ScrollToOptions) => {
        if (top !== undefined) area.viewport.scrollTop = top;
        if (left !== undefined) area.viewport.scrollLeft = left;
      });
      area.viewport.scrollTo = scrollToSpy as unknown as typeof area.viewport.scrollTo;

      vi.spyOn(vBar, "getBoundingClientRect").mockReturnValue({
        top: 0,
        left: 0,
        right: 10,
        bottom: 140,
        width: 10,
        height: 140,
        x: 0,
        y: 0,
        toJSON: () => {},
      });
      vBar.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientY: 120 }));
      expect(scrollToSpy).toHaveBeenCalled();

      vi.spyOn(hBar, "getBoundingClientRect").mockReturnValue({
        top: 0,
        left: 0,
        right: 190,
        bottom: 10,
        width: 190,
        height: 10,
        x: 0,
        y: 0,
        toJSON: () => {},
      });
      hBar.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientX: 150 }));
      expect(scrollToSpy).toHaveBeenCalledTimes(2);

      // Drag thumb triggers non-smooth direct scrollTop / scrollLeft assignment
      const vThumb = vBar.querySelector("[data-embra-scrollbar-thumb]") as HTMLElement;
      vThumb.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 1, buttons: 1, clientY: 10 }));
      vThumb.dispatchEvent(makePointerEvent("pointermove", { pointerId: 1, buttons: 1, clientY: 40 }));
      vThumb.dispatchEvent(makePointerEvent("pointerup", { pointerId: 1, buttons: 0 }));

      const hThumb = hBar.querySelector("[data-embra-scrollbar-thumb]") as HTMLElement;
      hThumb.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 2, buttons: 1, clientX: 10 }));
      hThumb.dispatchEvent(makePointerEvent("pointermove", { pointerId: 2, buttons: 1, clientX: 40 }));
      hThumb.dispatchEvent(makePointerEvent("pointerup", { pointerId: 2, buttons: 0 }));

      // Imperative scrollTo (smooth & instant)
      area.scrollTo({ top: 300, left: 100, smooth: true });
      expect(area.scrollTop$.peek()).toBe(300);
      area.scrollTo({ top: 10, left: 20 });
      expect(area.scrollTop$.peek()).toBe(10);
      expect(area.scrollLeft$.peek()).toBe(20);

      unmount();
    });
    expect(report.total).toBe(0);
  });

  it("supports defaults, hidden scrollbars, and shadows=false", () => {
    const defArea = ScrollArea({}, el("p", "default"));
    const uDef = mount(document.body, defArea);
    flush();
    uDef();

    const area = ScrollArea({ vertical: "hidden", horizontal: "hidden", shadows: false }, el("p", "plain"));
    const unmount = mount(document.body, area);
    flush();

    expect(area.el.querySelectorAll("[data-embra-scrollbar]").length).toBe(0);
    expect(area.el.querySelectorAll("[data-embra-scroll-shadow]").length).toBe(0);

    area.scrollTo({});
    unmount();
  });
});
