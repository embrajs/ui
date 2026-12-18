import { trackLeaks } from "@embra/disposable/debug";
import { el, view } from "@embra/dom";
import { flush, writable } from "@embra/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver, makePointerEvent } from "../test/helpers";
import { attachTooltip, createHoverGroup } from "./tooltip";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
  vi.useRealTimers();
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

describe("Tooltip & HoverGroup", () => {
  it("opens after delay, wires aria-describedby, supports warm HoverGroup handoff, focus, and zero leaks", () => {
    vi.useFakeTimers();
    const report = trackLeaks(() => {
      const btnA = el("button", { attrs: { "aria-describedby": "existing-desc" } }, "Save");
      const btnB = el("button", "Format");
      document.body.append(btnA, btnB);
      mockRect(btnA, { top: 100, left: 100, width: 60, height: 28 });
      mockRect(btnB, { top: 100, left: 170, width: 60, height: 28 });

      const group = createHoverGroup({ openDelay: 300, closeDelay: 100, warmupTimeout: 250 });
      const label$ = writable("Save file");

      const tipA = attachTooltip(btnA, { content: label$, group, className: "custom-tip" });
      const tipB = attachTooltip(btnB, { content: "Format document", group, showArrow: false });

      // Leave before openDelay cancels open
      btnA.dispatchEvent(new Event("pointerenter"));
      vi.advanceTimersByTime(100);
      btnA.dispatchEvent(new Event("pointerleave"));
      vi.advanceTimersByTime(300);
      expect(tipA.open$.peek()).toBe(false);

      // Full openDelay opens tipA and preserves existing aria-describedby
      btnA.dispatchEvent(new Event("pointerenter"));
      vi.advanceTimersByTime(300);
      flush();
      expect(tipA.open$.value).toBe(true);
      expect(btnA.getAttribute("aria-describedby")).toContain("existing-desc");
      expect(btnA.getAttribute("aria-describedby")).toContain(tipA.overlay.el.id);

      // Re-entering while already open cancels pending close timer
      btnA.dispatchEvent(new Event("pointerleave"));
      btnA.dispatchEvent(new Event("pointerenter"));
      vi.advanceTimersByTime(200);
      expect(tipA.open$.peek()).toBe(true);

      // Moving to sibling trigger B in same warm group opens IMMEDIATELY (0ms) and closes tipA
      btnB.dispatchEvent(new Event("pointerenter"));
      flush();
      expect(tipA.open$.peek()).toBe(false);
      expect(tipB.open$.peek()).toBe(true);
      expect(btnA.getAttribute("aria-describedby")).toBe("existing-desc");
      expect(btnB.getAttribute("aria-describedby")).toBe(tipB.overlay.el.id);

      // Leaving B closes after closeDelay, and warm window expires after warmupTimeout
      btnB.dispatchEvent(new Event("pointerleave"));
      vi.advanceTimersByTime(100);
      expect(tipB.open$.peek()).toBe(false);
      expect(btnB.getAttribute("aria-describedby")).toBeNull();
      vi.advanceTimersByTime(250);

      // Cold again -> requires full openDelay
      btnB.dispatchEvent(new Event("pointerenter"));
      expect(tipB.open$.peek()).toBe(false);
      vi.advanceTimersByTime(300);
      expect(tipB.open$.peek()).toBe(true);

      // pointerdown on non-interactive trigger closes immediately
      btnB.dispatchEvent(new Event("pointerdown"));
      expect(tipB.open$.peek()).toBe(false);

      // Focus opens immediately, blur closes
      btnB.dispatchEvent(new FocusEvent("focusin"));
      expect(tipB.open$.peek()).toBe(true);
      btnB.dispatchEvent(new FocusEvent("focusout"));
      expect(tipB.open$.peek()).toBe(false);

      // group.hideAll closes active tooltip
      tipA.open();
      tipA.open(); // idempotent
      group.hideAll();
      expect(tipA.open$.peek()).toBe(false);
      tipA.close(); // idempotent

      tipA.dispose();
      tipB.dispose();
      group.dispose();
      label$.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("supports interactive hover cards with SafeTriangle corridor, focus retention, and rich View content", () => {
    vi.useFakeTimers();
    const report = trackLeaks(() => {
      const trigger = el("button", "Info");
      document.body.append(trigger);
      mockRect(trigger, { top: 100, left: 20, width: 50, height: 24 });

      const tip = attachTooltip(trigger, {
        interactive: true,
        openDelay: 0,
        closeDelay: 0,
        side: "right",
        content: () => view((sub) => sub.h("div", sub.h("button", { className: "action" }, "Copy"))),
      });

      mockRect(tip.overlay.el, { top: 80, left: 100, width: 120, height: 60 });

      // Opens immediately (openDelay === 0)
      trigger.dispatchEvent(new Event("pointerenter"));
      flush();
      expect(tip.open$.peek()).toBe(true);

      // pointerdown on interactive trigger keeps it open
      trigger.dispatchEvent(new Event("pointerdown"));
      expect(tip.open$.peek()).toBe(true);

      // Pointer leaves trigger at (70, 112) heading towards overlay at left=100, top=80..140
      trigger.dispatchEvent(makePointerEvent("pointerleave", { clientX: 70, clientY: 112 }));
      // Inside SafeTriangle corridor -> stays open!
      window.dispatchEvent(makePointerEvent("pointermove", { clientX: 85, clientY: 110 }));
      expect(tip.open$.peek()).toBe(true);

      // Enters overlay -> pointerInOverlay keeps it open even past fallback timeout
      tip.overlay.el.dispatchEvent(new Event("pointerenter"));
      window.dispatchEvent(makePointerEvent("pointermove", { clientX: 120, clientY: 110 }));
      vi.advanceTimersByTime(500);
      expect(tip.open$.peek()).toBe(true);

      // Focus moving from trigger into overlay keeps tooltip open
      const insideBtn = tip.overlay.el.querySelector(".action") as HTMLElement;
      trigger.dispatchEvent(new FocusEvent("focusout", { relatedTarget: insideBtn }));
      expect(tip.open$.peek()).toBe(true);

      tip.overlay.el.dispatchEvent(new FocusEvent("focusin"));
      // Focus moving within overlay stays open
      tip.overlay.el.dispatchEvent(new FocusEvent("focusout", { relatedTarget: trigger }));
      expect(tip.open$.peek()).toBe(true);
      // Focus leaving overlay to outside closes (closeDelay === 0)
      tip.overlay.el.dispatchEvent(new FocusEvent("focusout", { relatedTarget: null }));
      expect(tip.open$.peek()).toBe(false);

      // Leaving trigger and moving OUTSIDE SafeTriangle closes
      tip.open();
      flush();
      trigger.dispatchEvent(makePointerEvent("pointerleave", { clientX: 70, clientY: 112 }));
      window.dispatchEvent(makePointerEvent("pointermove", { clientX: 10, clientY: 10 }));
      expect(tip.open$.peek()).toBe(false);

      // Leaving trigger without moving triggers fallback timeout
      tip.open();
      flush();
      trigger.dispatchEvent(makePointerEvent("pointerleave", { clientX: 70, clientY: 112 }));
      vi.advanceTimersByTime(300);
      expect(tip.open$.peek()).toBe(false);

      // Leaving overlay closes
      tip.open();
      flush();
      tip.overlay.el.dispatchEvent(new Event("pointerenter"));
      tip.overlay.el.dispatchEvent(new Event("pointerleave"));
      expect(tip.open$.peek()).toBe(false);

      tip.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("supports shorthand string content, openOnFocus=false, warmupTimeout=0, and plain Node factory", () => {
    const btn = el("button", "Short");
    document.body.append(btn);

    const defaultGroup = createHoverGroup();
    expect(defaultGroup.openDelay).toBe(400);
    defaultGroup.dispose();

    const group = createHoverGroup({ warmupTimeout: 0 });
    const tip1 = attachTooltip(btn, "Simple tip");
    tip1.open();
    expect(tip1.overlay.el.textContent).toBe("Simple tip");
    // Window blur dismisses
    window.dispatchEvent(new Event("blur"));
    expect(tip1.open$.peek()).toBe(false);
    tip1.dispose();

    const tip2 = attachTooltip(btn, {
      content: (s) => s.h("strong", "Bold"),
      openOnFocus: false,
      group,
    });
    btn.dispatchEvent(new FocusEvent("focusin"));
    expect(tip2.open$.peek()).toBe(false);
    tip2.open();
    tip2.close();
    expect(group._isWarm()).toBe(false);

    // Duplicate describedby token handling & missing attribute cleanup
    btn.setAttribute("aria-describedby", tip2.overlay.el.id);
    tip2.open();
    expect(btn.getAttribute("aria-describedby")).toBe(tip2.overlay.el.id);
    btn.removeAttribute("aria-describedby");
    tip2.close();

    tip2.dispose();
    group.dispose();
  });
});
