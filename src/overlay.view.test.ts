import { trackLeaks } from "@embra/disposable/debug";
import { el, view } from "@embra/dom";
import { flush, writable } from "@embra/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver, MockResizeObserver, makePointerEvent } from "../test/helpers";
import { createPopover, Overlay } from "./overlay.view";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
});

function mockRect(node: Element, rect: { top: number; left: number; width: number; height: number }): void {
  vi.spyOn(node, "getBoundingClientRect").mockReturnValue({
    ...rect,
    x: rect.left,
    y: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    toJSON: () => {},
  });
}

describe("Overlay", () => {
  it("opens in Top Layer, positions with layout2d, handles Escape/outside click/focusTrap, and cleans up with zero leaks", () => {
    const report = trackLeaks(() => {
      const anchor = el("button", "Trigger");
      const outside = el("button", "Outside");
      document.body.append(anchor, outside);
      mockRect(anchor, { top: 100, left: 100, width: 80, height: 30 });

      const open$ = writable(false);
      const onClose = vi.fn(() => open$.set(false));
      const renderSpy = vi.fn();

      const overlay = Overlay({
        anchor,
        open$,
        side: "bottom",
        align: "start",
        offset: 6,
        trapFocus: true,
        restoreFocus: true,
        className: "my-overlay",
        onClose,
        render: () => {
          renderSpy();
          return view((sub) => sub.h("button", "Inside"));
        },
      });

      const showPop = vi.fn();
      const hidePop = vi.fn();
      overlay.el.showPopover = () => {
        showPop();
        // jsdom sets display:none on [popover] without implementing :popover-open; strip attr after verifying call
        overlay.el.removeAttribute("popover");
      };
      overlay.el.hidePopover = hidePop;
      mockRect(overlay.el, { top: 0, left: 0, width: 120, height: 40 });

      // Closed initially -> lazy render not called, reposition no-op
      expect(renderSpy).not.toHaveBeenCalled();
      overlay.reposition();
      expect(overlay.placement$.peek()).toBeNull();

      anchor.focus();
      open$.set(true);
      flush();

      expect(renderSpy).toHaveBeenCalledTimes(1);
      expect(showPop).toHaveBeenCalledTimes(1);
      expect(overlay.el.hidden).toBe(false);
      expect(overlay.el.getAttribute("data-state")).toBe("open");
      expect(overlay.el.getAttribute("data-side")).toBe("bottom");
      expect(overlay.placement$.peek()?.top).toBe(136);
      expect(document.activeElement?.textContent).toBe("Inside");

      // Anchor near bottom edge flips bottom -> top
      mockRect(anchor, { top: window.innerHeight - 20, left: 100, width: 80, height: 20 });
      overlay.reposition();
      flush();
      expect(overlay.el.getAttribute("data-flipped")).toBe("true");
      expect(overlay.el.getAttribute("data-side")).toBe("top");

      // Resize observer triggers reposition
      MockResizeObserver.triggerAll(overlay.el, 120, 50);

      // Scroll / resize schedules RAF reposition
      let rafCb: FrameRequestCallback | null = null;
      const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
        rafCb = cb;
        return 7;
      });
      const cafSpy = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
      window.dispatchEvent(new Event("resize"));
      window.dispatchEvent(new Event("scroll"));
      const pending = rafCb as FrameRequestCallback | null;
      pending?.(0);
      rafSpy.mockRestore();
      cafSpy.mockRestore();

      // Pointerdown inside overlay or anchor does not close
      overlay.el.firstElementChild?.dispatchEvent(makePointerEvent("pointerdown"));
      anchor.dispatchEvent(makePointerEvent("pointerdown"));
      expect(onClose).not.toHaveBeenCalled();

      // Pointerdown outside closes
      outside.dispatchEvent(makePointerEvent("pointerdown"));
      flush();
      expect(onClose).toHaveBeenCalledWith("outside-click");
      expect(hidePop).toHaveBeenCalled();
      expect(overlay.el.isConnected).toBe(false);
      expect(document.activeElement).toBe(anchor);

      // Reopen and close via Escape (non-Escape ignored)
      open$.set(true);
      flush();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      expect(onClose).toHaveBeenCalledTimes(1);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      flush();
      expect(onClose).toHaveBeenLastCalledWith("escape");

      // Popover throw fallback (e.g. already open/closed)
      overlay.el.showPopover = () => {
        throw new Error("pop err");
      };
      overlay.el.hidePopover = () => {
        throw new Error("hide err");
      };
      open$.set(true);
      flush();
      open$.set(false);
      flush();

      overlay.dispose();
      open$.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("supports virtual rect anchor, detached anchor, disabled dismiss flags, and createPopover", () => {
    const report = trackLeaks(() => {
      const open$ = writable(true);
      let rect: { top: number; left: number; width: number; height: number } | null = {
        top: 50,
        left: 50,
        width: 20,
        height: 20,
      };
      const overlay = Overlay({
        anchor: () => rect,
        open$,
        closeOnEscape: false,
        closeOnOutsideClick: false,
        render: (s) => s.h("div", "Virtual"),
      });
      flush();
      expect(overlay.placement$.peek()).not.toBeNull();

      // Null virtual rect skips placement cleanly
      rect = null;
      overlay.reposition();

      // Closing while scheduleReposition called is no-op
      open$.set(false);
      flush();
      overlay.dispose();
      open$.dispose();

      // Detached anchor element skips placement cleanly
      const detached = el("button", "Detached");
      const open2$ = writable(true);
      const ov2 = Overlay({
        anchor: detached,
        open$: open2$,
        render: (s) => s.h("div", "Detached"),
      });
      expect(ov2.placement$.peek()).toBeNull();
      ov2.dispose();
      open2$.dispose();

      // createPopover controller
      const trigger = el("button", "Menu");
      document.body.append(trigger);
      mockRect(trigger, { top: 20, left: 20, width: 60, height: 24 });

      const onOpenChange = vi.fn();
      const pop = createPopover({
        trigger,
        onOpenChange,
        render: (s) => s.h("div", "Popover Body"),
      });
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(trigger.getAttribute("aria-controls")).toBeTruthy();

      trigger.click();
      flush();
      expect(pop.open$.value).toBe(true);
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(onOpenChange).toHaveBeenCalledWith(true);

      pop.open(); // idempotent
      expect(onOpenChange).toHaveBeenCalledTimes(1);

      pop.toggle();
      expect(pop.open$.peek()).toBe(false);
      pop.open();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(pop.open$.peek()).toBe(false);
      pop.close(); // idempotent

      pop.dispose();
      expect(trigger.getAttribute("aria-expanded")).toBeNull();
      expect(trigger.getAttribute("aria-controls")).toBeNull();

      // createPopover with toggleOnClick: false
      const pop2 = createPopover({
        trigger,
        toggleOnClick: false,
        defaultOpen: true,
        render: (s) => s.h("div", "Manual"),
      });
      trigger.click();
      expect(pop2.open$.peek()).toBe(true);
      pop2.dispose();
    });

    expect(report.total).toBe(0);
  });
});
