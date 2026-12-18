import { trackLeaks } from "@embra/disposable/debug";
import { el, view } from "@embra/dom";
import { flush, writable } from "@embra/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver, makePointerEvent, mockRect } from "../test/helpers";
import { HoverGroup, Tooltip } from "./tooltip";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("Tooltip & HoverGroup", () => {
  it("opens after delay, wires aria-describedby, supports warm HoverGroup handoff, focus, and zero leaks", () => {
    vi.useFakeTimers();
    const report = trackLeaks(() => {
      const btnA = el("button", { attrs: { "aria-describedby": "existing-desc" } }, "Save");
      const btnB = el("button", "Format");
      document.body.append(btnA, btnB);
      mockRect(btnA, { top: 100, left: 100, width: 60, height: 28 });
      mockRect(btnB, { top: 100, left: 170, width: 60, height: 28 });

      const group = HoverGroup({ openDelay: 300, closeDelay: 100, warmupTimeout: 250 });
      const label$ = writable("Save file");

      const tipA = Tooltip(btnA, { content: label$, group, className: "custom-tip" });
      const tipB = Tooltip(btnB, { content: "Format document", group, showArrow: false });

      // Closed initially -> zero DOM surface created
      expect(tipA.overlay.el).toBeNull();
      expect(tipB.overlay.el).toBeNull();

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
      expect(tipA.overlay.el).not.toBeNull();
      const tipAEl = tipA.overlay.el as HTMLDivElement;
      expect(btnA.getAttribute("aria-describedby")).toContain("existing-desc");
      expect(btnA.getAttribute("aria-describedby")).toContain(tipAEl.id);

      // Re-entering while already open cancels pending close timer
      btnA.dispatchEvent(new Event("pointerleave"));
      btnA.dispatchEvent(new Event("pointerenter"));
      vi.advanceTimersByTime(200);
      expect(tipA.open$.peek()).toBe(true);

      // Moving to sibling trigger B in same warm group opens IMMEDIATELY (0ms) and closes tipA
      btnB.dispatchEvent(new Event("pointerenter"));
      flush();
      expect(tipA.open$.peek()).toBe(false);
      expect(tipA.overlay.el).toBeNull();
      expect(tipB.open$.peek()).toBe(true);
      expect(btnA.getAttribute("aria-describedby")).toBe("existing-desc");
      expect(btnB.getAttribute("aria-describedby")).toBe(tipB.overlay.el?.id);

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

      const tip = Tooltip(trigger, {
        interactive: true,
        openDelay: 0,
        closeDelay: 0,
        side: "right",
        content: () => view((sub) => sub.h("div", sub.h("button", { className: "action" }, "Copy"))),
      });

      // Opens immediately (openDelay === 0)
      trigger.dispatchEvent(new Event("pointerenter"));
      flush();
      expect(tip.open$.peek()).toBe(true);
      const surface = tip.overlay.el as HTMLDivElement;
      mockRect(surface, { top: 80, left: 100, width: 120, height: 60 });

      // pointerdown on interactive trigger keeps it open
      trigger.dispatchEvent(new Event("pointerdown"));
      expect(tip.open$.peek()).toBe(true);

      // Pointer leaves trigger at (70, 112) heading towards overlay at left=100, top=80..140
      trigger.dispatchEvent(makePointerEvent("pointerleave", { clientX: 70, clientY: 112 }));
      // Inside SafeTriangle corridor -> stays open!
      window.dispatchEvent(makePointerEvent("pointermove", { clientX: 85, clientY: 110 }));
      expect(tip.open$.peek()).toBe(true);

      // Keyboard focus moving from trigger into overlay (while pointer is NOT in surface) keeps tooltip open
      const insideBtn = surface.querySelector(".action") as HTMLElement;
      trigger.dispatchEvent(new FocusEvent("focusout", { relatedTarget: insideBtn }));
      expect(tip.open$.peek()).toBe(true);

      // Enters overlay -> clears pending corridor + fallback timer
      surface.dispatchEvent(new Event("pointerenter"));
      window.dispatchEvent(makePointerEvent("pointermove", { clientX: 120, clientY: 110 }));
      vi.advanceTimersByTime(500);
      expect(tip.open$.peek()).toBe(true);

      // Clicking/selecting non-focusable text inside interactive surface blurs trigger with relatedTarget=null -> stays open!
      surface.dispatchEvent(makePointerEvent("pointerdown"));
      trigger.dispatchEvent(new FocusEvent("focusout", { relatedTarget: null }));
      expect(tip.open$.peek()).toBe(true);

      // Clicking/selecting non-focusable text inside surface while focus was inside surface stays open
      surface.dispatchEvent(new FocusEvent("focusin"));
      surface.dispatchEvent(new FocusEvent("focusout", { relatedTarget: null }));
      expect(tip.open$.peek()).toBe(true);

      // Focus moving within overlay / back to trigger stays open
      surface.dispatchEvent(new FocusEvent("focusout", { relatedTarget: trigger }));
      expect(tip.open$.peek()).toBe(true);

      // Tabbing from trigger to an outside control closes even if pointer is over surface
      const external = el("button", "External");
      document.body.append(external);
      trigger.dispatchEvent(new FocusEvent("focusout", { relatedTarget: external }));
      expect(tip.open$.peek()).toBe(false);

      // Reopen via keyboard focus -> Tabbing out of surface to outside control closes
      tip.open();
      const s2 = tip.overlay.el as HTMLDivElement;
      s2.dispatchEvent(new FocusEvent("focusin"));
      s2.dispatchEvent(new FocusEvent("focusout", { relatedTarget: external }));
      expect(tip.open$.peek()).toBe(false);

      // Reopen without pointer inside surface -> blur with relatedTarget=null closes
      tip.open();
      const s3 = tip.overlay.el as HTMLDivElement;
      s3.dispatchEvent(new FocusEvent("focusout", { relatedTarget: null }));
      expect(tip.open$.peek()).toBe(false);

      // Clicking outside an interactive tooltip dismisses it
      tip.open();
      document.body.dispatchEvent(makePointerEvent("pointerdown"));
      expect(tip.open$.peek()).toBe(false);

      // Leaving trigger and moving OUTSIDE SafeTriangle closes
      tip.open();
      mockRect(tip.overlay.el as HTMLDivElement, { top: 80, left: 100, width: 120, height: 60 });
      trigger.dispatchEvent(makePointerEvent("pointerleave", { clientX: 70, clientY: 112 }));
      window.dispatchEvent(makePointerEvent("pointermove", { clientX: 10, clientY: 10 }));
      expect(tip.open$.peek()).toBe(false);

      // Leaving trigger without moving triggers fallback timeout
      tip.open();
      mockRect(tip.overlay.el as HTMLDivElement, { top: 80, left: 100, width: 120, height: 60 });
      trigger.dispatchEvent(makePointerEvent("pointerleave", { clientX: 70, clientY: 112 }));
      vi.advanceTimersByTime(300);
      expect(tip.open$.peek()).toBe(false);

      // Leaving overlay closes
      tip.open();
      const reopenedSurface = tip.overlay.el as HTMLDivElement;
      reopenedSurface.dispatchEvent(new Event("pointerenter"));
      reopenedSurface.dispatchEvent(new Event("pointerleave"));
      expect(tip.open$.peek()).toBe(false);

      tip.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("supports shorthand string content, openOnFocus=false, warmupTimeout=0, and plain Node factory", () => {
    const btn = el("button", "Short");
    document.body.append(btn);

    const defaultGroup = HoverGroup();
    expect(defaultGroup.openDelay).toBe(400);
    defaultGroup.dispose();

    const group = HoverGroup({ warmupTimeout: 0 });
    const tip1 = Tooltip(btn, "Simple tip");
    tip1.open();
    expect(tip1.overlay.el?.textContent).toBe("Simple tip");
    // Escape dismisses via Overlay onClose
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(tip1.open$.peek()).toBe(false);
    // Window blur dismisses
    tip1.open();
    window.dispatchEvent(new Event("blur"));
    expect(tip1.open$.peek()).toBe(false);
    tip1.dispose();

    const tip2 = Tooltip(btn, {
      content: (s) => s.h("strong", "Bold"),
      openOnFocus: false,
      group,
    });
    btn.dispatchEvent(new FocusEvent("focusin"));
    expect(tip2.open$.peek()).toBe(false);
    tip2.open();
    const id = (tip2.overlay.el as HTMLDivElement).id;
    tip2.close();
    // warmupTimeout: 0 -> next hover stays cold (does not open synchronously)
    btn.dispatchEvent(new Event("pointerenter"));
    expect(tip2.open$.peek()).toBe(false);
    btn.dispatchEvent(new Event("pointerleave"));

    // Duplicate describedby token handling & missing attribute cleanup
    btn.setAttribute("aria-describedby", id);
    tip2.open();
    expect(btn.getAttribute("aria-describedby")).toBe(id);
    btn.removeAttribute("aria-describedby");
    tip2.close();

    tip2.dispose();
    group.dispose();
  });

  it("supports reactive showArrow$, disposed HoverGroup resilience, and render-throw rollback", () => {
    const report = trackLeaks(() => {
      const btn = el("button", "Reactive Arrow");
      document.body.append(btn);
      mockRect(btn, { top: 100, left: 100, width: 80, height: 30 });

      const showArrow$ = writable(true);
      const tip = Tooltip(btn, { content: "Tip", showArrow: showArrow$, side: "bottom" });
      tip.open();
      const surface = tip.overlay.el as HTMLDivElement;
      expect(surface.querySelector("[data-embra-tooltip-arrow]")).not.toBeNull();
      expect(tip.overlay.placement$.peek()?.top).toBe(138); // default 8px offset with arrow

      // Toggling showArrow$ removes arrow and adjusts default offset (8 -> 6) without remounting
      showArrow$.set(false);
      flush();
      expect(tip.overlay.el).toBe(surface);
      expect(surface.querySelector("[data-embra-tooltip-arrow]")).toBeNull();
      expect(tip.overlay.placement$.peek()?.top).toBe(136);

      showArrow$.set(true);
      flush();
      expect(surface.querySelector("[data-embra-tooltip-arrow]")).not.toBeNull();
      expect(tip.overlay.placement$.peek()?.top).toBe(138);
      tip.dispose();
      showArrow$.dispose();

      // Disposing HoverGroup before Tooltip closes or reopens must not crash
      const group = HoverGroup({ warmupTimeout: 200 });
      const orphan = Tooltip(btn, { content: "Orphan", group });
      orphan.open();
      group.dispose();
      expect(orphan.open$.peek()).toBe(false);
      orphan.open();
      expect(orphan.open$.peek()).toBe(true);
      orphan.close();
      expect(orphan.open$.peek()).toBe(false);
      orphan.dispose();

      // Render throw during open() rolls back open$, aria-describedby, and HoverGroup cleanly
      const errGroup = HoverGroup();
      const broken = Tooltip(btn, {
        group: errGroup,
        content: () => {
          throw new Error("tip boom");
        },
      });
      expect(() => broken.open()).toThrow("tip boom");
      expect(broken.open$.peek()).toBe(false);
      expect(btn.getAttribute("aria-describedby")).toBeNull();
      broken.dispose();
      errGroup.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("mounts inside ShadowRoot by default and handles detached documents cleanly", () => {
    vi.useFakeTimers();
    const report = trackLeaks(() => {
      const hostEl = el("div");
      document.body.append(hostEl);
      const shadow = hostEl.attachShadow({ mode: "open" });
      const trigger = el("button", "Info");
      shadow.append(trigger);
      mockRect(trigger, { top: 40, left: 40, width: 20, height: 20 });

      const tip = Tooltip(trigger, { content: "Component intent", openDelay: 0 });
      tip.open();
      expect(tip.overlay.el?.getRootNode()).toBe(shadow);
      expect(trigger.getAttribute("aria-describedby")).toBe(tip.overlay.el?.id);
      tip.dispose();

      // Detached HTMLDocument (defaultView === null) interactive leave fallback
      const detached = document.implementation.createHTMLDocument("detached-tip");
      const detachedBtn = detached.createElement("button");
      detached.body.append(detachedBtn);
      const detachedTip = Tooltip(detachedBtn, {
        content: "Detached",
        interactive: true,
        openDelay: 0,
        closeDelay: 50,
      });
      detachedTip.open();
      detachedBtn.dispatchEvent(makePointerEvent("pointerleave", { clientX: 0, clientY: 0 }));
      vi.advanceTimersByTime(300);
      expect(detachedTip.open$.peek()).toBe(false);
      detachedTip.dispose();
    });

    expect(report.total).toBe(0);
  });
});
