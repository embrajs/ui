import { trackLeaks } from "@embra/disposable/debug";
import { el, view } from "@embra/dom";
import { batch, flush, writable } from "@embra/reactivity";
import type { PlacementAlign, PlacementSide, Rect } from "@embra/ui/primitives";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver, MockResizeObserver, makePointerEvent, mockRect } from "../test/helpers";
import { Overlay, Popover } from "./overlay";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
});

describe("Overlay & Popover", () => {
  it("mounts lazily in Top Layer, positions synchronously with layout2d, coalesces rAF, and cleans up with zero leaks", () => {
    const showPop = vi.fn(function (this: HTMLElement) {
      // jsdom hides [popover] without implementing :popover-open; strip attr after verifying call
      this.removeAttribute("popover");
    });
    const hidePop = vi.fn();
    const origShow = HTMLElement.prototype.showPopover;
    const origHide = HTMLElement.prototype.hidePopover;
    HTMLElement.prototype.showPopover = showPop;
    HTMLElement.prototype.hidePopover = hidePop;

    try {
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
          render: (_s, surface) => {
            renderSpy();
            mockRect(surface, { top: 0, left: 0, width: 120, height: 40 });
            return view((sub) => sub.h("button", "Inside"));
          },
        });

        // Closed initially -> zero DOM surface allocated, lazy render not called, reposition no-op
        expect(overlay.el).toBeNull();
        expect(renderSpy).not.toHaveBeenCalled();
        overlay.reposition();
        expect(overlay.placement$.peek()).toBeNull();

        anchor.focus();
        open$.set(true);

        // Placement and attributes are applied synchronously on open (zero (0,0) microtask flash)
        expect(renderSpy).toHaveBeenCalledTimes(1);
        expect(showPop).toHaveBeenCalledTimes(1);
        expect(overlay.el).not.toBeNull();
        const surface = overlay.el as HTMLDivElement;
        expect(surface.getAttribute("data-state")).toBe("open");
        expect(surface.getAttribute("data-side")).toBe("bottom");
        expect(surface.style.top).toBe("136px");
        expect(overlay.placement$.peek()?.top).toBe(136);
        expect(document.activeElement?.textContent).toBe("Inside");

        // Anchor near bottom edge flips bottom -> top synchronously
        mockRect(anchor, { top: window.innerHeight - 20, left: 100, width: 80, height: 20 });
        overlay.reposition();
        expect(surface.getAttribute("data-flipped")).toBe("true");
        expect(surface.getAttribute("data-side")).toBe("top");

        // Resize observer triggers reposition
        MockResizeObserver.triggerAll(surface, 120, 50);

        // Scroll / resize coalesce into a single rAF per frame
        let rafCb: FrameRequestCallback | null = null;
        const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
          rafCb = cb;
          return 7;
        });
        const cafSpy = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
        window.dispatchEvent(new Event("resize"));
        window.dispatchEvent(new Event("scroll"));
        expect(rafSpy).toHaveBeenCalledTimes(1);
        const pending = rafCb as FrameRequestCallback | null;
        pending?.(0);

        // Closing while a rAF is pending cancels it
        window.dispatchEvent(new Event("scroll"));
        expect(rafSpy).toHaveBeenCalledTimes(2);

        // Pointerdown inside overlay or anchor does not close
        surface.firstElementChild?.dispatchEvent(makePointerEvent("pointerdown"));
        anchor.dispatchEvent(makePointerEvent("pointerdown"));
        expect(onClose).not.toHaveBeenCalled();

        // Pointerdown outside closes, cancels pending rAF, unmounts surface, restores focus
        outside.dispatchEvent(makePointerEvent("pointerdown"));
        expect(onClose).toHaveBeenCalledWith("outside-click");
        expect(cafSpy).toHaveBeenCalledWith(7);
        expect(hidePop).toHaveBeenCalled();
        expect(surface.isConnected).toBe(false);
        expect(overlay.el).toBeNull();
        expect(overlay.placement$.peek()).toBeNull();
        expect(document.activeElement).toBe(anchor);
        rafSpy.mockRestore();
        cafSpy.mockRestore();

        // Reopen and close via Escape (non-Escape ignored)
        open$.set(true);
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
        expect(onClose).toHaveBeenCalledTimes(1);
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        expect(onClose).toHaveBeenLastCalledWith("escape");

        // Popover throw fallback (e.g. already open/closed)
        HTMLElement.prototype.showPopover = () => {
          throw new Error("pop err");
        };
        HTMLElement.prototype.hidePopover = () => {
          throw new Error("hide err");
        };
        open$.set(true);
        open$.set(false);

        overlay.dispose();
        open$.dispose();
      });

      expect(report.total).toBe(0);
    } finally {
      HTMLElement.prototype.showPopover = origShow;
      HTMLElement.prototype.hidePopover = origHide;
    }
  });

  it("supports virtual rect anchor, detached anchor, render-throw cleanup, and Popover class", () => {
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
      expect(overlay.placement$.peek()).not.toBeNull();

      // Null virtual rect clears placement cleanly and stays no-op on repeat
      rect = null;
      overlay.reposition();
      expect(overlay.placement$.peek()).toBeNull();
      overlay.reposition();

      open$.set(false);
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

      // Render throw during initial open disposes Overlay cleanly with zero leaks
      const openErr$ = writable(true);
      expect(() =>
        Overlay({
          anchor: () => ({ top: 0, left: 0, width: 10, height: 10 }),
          open$: openErr$,
          render: (s) => {
            s.use(() => {});
            throw new Error("boom");
          },
        }),
      ).toThrow("boom");
      openErr$.dispose();

      // Popover controller
      const trigger = el("button", "Menu");
      document.body.append(trigger);
      mockRect(trigger, { top: 20, left: 20, width: 60, height: 24 });

      const onOpenChange = vi.fn();
      const pop = Popover({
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

      // Popover render throw during defaultOpen cleans up ARIA and scope cleanly
      expect(() =>
        Popover({
          trigger,
          defaultOpen: true,
          render: () => {
            throw new Error("pop boom");
          },
        }),
      ).toThrow("pop boom");
      expect(trigger.getAttribute("aria-expanded")).toBeNull();
      expect(trigger.getAttribute("aria-controls")).toBeNull();

      // Popover with toggleOnClick: false
      const pop2 = Popover({
        trigger,
        toggleOnClick: false,
        defaultOpen: true,
        render: (s) => s.h("div", "Manual"),
      });
      trigger.click();
      expect(pop2.open$.peek()).toBe(true);
      pop2.dispose();
      expect(trigger.getAttribute("aria-expanded")).toBeNull();
    });

    expect(report.total).toBe(0);
  });

  it("derives placement reactively from Readable anchor, layout signals, and anchor ResizeObserver without remounting", () => {
    const report = trackLeaks(() => {
      const open$ = writable(false);
      const anchor$ = writable<Rect | null>({ top: 100, left: 100, width: 80, height: 30 });
      const side$ = writable<PlacementSide>("bottom");
      const align$ = writable<PlacementAlign>("start");
      const offset$ = writable(6);
      const padding$ = writable(8);
      const flip$ = writable(true);
      const shift$ = writable(true);
      const onClose = vi.fn();
      const renderSpy = vi.fn();

      const overlay = Overlay({
        anchor: anchor$,
        open$,
        side: side$,
        align: align$,
        offset: offset$,
        padding: padding$,
        flip: flip$,
        shift: shift$,
        onClose,
        render: (_s, surface) => {
          renderSpy();
          mockRect(surface, { top: 0, left: 0, width: 120, height: 40 });
          return el("div", "Reactive");
        },
      });

      const placementSpy = vi.fn();
      const stopSub = overlay.placement$.subscribe(placementSpy, { sync: true });
      expect(placementSpy).toHaveBeenCalledTimes(1);
      expect(placementSpy).toHaveBeenLastCalledWith(null);

      // While closed, upstream signal updates do not trigger placement$ or render()
      anchor$.set({ top: 120, left: 100, width: 80, height: 30 });
      side$.set("top");
      offset$.set(10);
      expect(placementSpy).toHaveBeenCalledTimes(1);
      expect(renderSpy).not.toHaveBeenCalled();

      // Open once -> surface mounts & positions synchronously
      side$.set("bottom");
      offset$.set(6);
      anchor$.set({ top: 100, left: 100, width: 80, height: 30 });
      open$.set(true);
      expect(renderSpy).toHaveBeenCalledTimes(1);
      const surface = overlay.el as HTMLDivElement;
      expect(surface.style.top).toBe("136px");
      expect(surface.style.left).toBe("100px");
      expect(surface.getAttribute("data-side")).toBe("bottom");
      expect(surface.getAttribute("data-align")).toBe("start");
      const callsAfterOpen = placementSpy.mock.calls.length;

      // Updating layout signals repositions in place without remounting or re-rendering
      const setAttrSpy = vi.spyOn(surface, "setAttribute");
      offset$.set(14);
      expect(overlay.el).toBe(surface);
      expect(renderSpy).toHaveBeenCalledTimes(1);
      expect(surface.style.top).toBe("144px");
      // Only top + maxHeight changed -> data-side/data-align/data-flipped were not rewritten
      expect(setAttrSpy).not.toHaveBeenCalled();

      align$.set("end");
      expect(surface.getAttribute("data-align")).toBe("end");
      expect(surface.style.left).toBe("60px");

      // Changing padding changes maxWidth/maxHeight while keeping top/left identical
      padding$.set(20);
      expect(surface.style.getPropertyValue("--embra-overlay-max-width")).toBe(`${window.innerWidth - 40}px`);

      // Anchor moves horizontally (changes arrowOffset & left) and vertically via Readable without reposition()
      anchor$.set({ top: 100, left: 140, width: 80, height: 30 });
      expect(surface.style.left).toBe("100px");

      // Anchor near bottom edge flips when flip$ is true, unflips when flip$ toggles false
      anchor$.set({ top: window.innerHeight - 20, left: 100, width: 80, height: 20 });
      expect(surface.getAttribute("data-side")).toBe("top");
      expect(surface.getAttribute("data-flipped")).toBe("true");
      flip$.set(false);
      expect(surface.getAttribute("data-side")).toBe("bottom");
      expect(surface.getAttribute("data-flipped")).toBe("false");

      // Shifting along cross axis toggles with shift$
      anchor$.set({ top: 100, left: window.innerWidth - 30, width: 20, height: 30 });
      align$.set("start");
      const shiftedLeft = Number.parseInt(surface.style.left, 10);
      shift$.set(false);
      expect(Number.parseInt(surface.style.left, 10)).toBeGreaterThan(shiftedLeft);

      // Sub-pixel change with identical rounded placement is deduplicated by placementEqual
      const beforeNoop = placementSpy.mock.calls.length;
      anchor$.set({ top: 100.1, left: window.innerWidth - 30, width: 20, height: 30 });
      expect(placementSpy).toHaveBeenCalledTimes(beforeNoop);

      // Batch updates coalesce into a single placement$ emission
      const beforeBatch = placementSpy.mock.calls.length;
      batch(() => {
        shift$.set(true);
        flip$.set(true);
        padding$.set(8);
        side$.set("top");
        align$.set("center");
        offset$.set(8);
        anchor$.set({ top: 200, left: 200, width: 80, height: 30 });
      });
      expect(placementSpy).toHaveBeenCalledTimes(beforeBatch + 1);
      expect(surface.getAttribute("data-side")).toBe("top");
      expect(surface.getAttribute("data-align")).toBe("center");

      // Same top/left/maxWidth/maxHeight, only arrowOffset changes (anchor width shifts while clamped at left edge)
      align$.set("start");
      side$.set("bottom");
      anchor$.set({ top: 200, left: 0, width: 40, height: 30 });
      const prevArrow = surface.style.getPropertyValue("--embra-arrow-offset");
      anchor$.set({ top: 200, left: 0, width: 60, height: 30 });
      expect(surface.style.getPropertyValue("--embra-arrow-offset")).not.toBe(prevArrow);

      // reposition() on Readable anchor refreshes surface/viewport without errors
      overlay.reposition();

      // Readable anchor transitioning to null hides surface cleanly, then restores
      anchor$.set(null);
      expect(overlay.placement$.peek()).toBeNull();
      expect(surface.style.visibility).toBe("hidden");
      anchor$.set({ top: 200, left: 200, width: 80, height: 30 });
      expect(overlay.placement$.peek()).not.toBeNull();
      expect(surface.style.visibility).toBe("");

      // Outside click with Readable anchor (no element anchor) triggers onClose
      document.body.dispatchEvent(makePointerEvent("pointerdown"));
      expect(onClose).toHaveBeenCalledWith("outside-click");
      expect(callsAfterOpen).toBeGreaterThan(1);

      // Closing detaches upstream signal dependencies cleanly
      open$.set(false);
      expect(overlay.placement$.peek()).toBeNull();
      const callsAfterClose = placementSpy.mock.calls.length;
      side$.set("left");
      anchor$.set({ top: 300, left: 300, width: 50, height: 50 });
      expect(placementSpy).toHaveBeenCalledTimes(callsAfterClose);

      stopSub();
      overlay.dispose();
      open$.dispose();
      anchor$.dispose();
      side$.dispose();
      align$.dispose();
      offset$.dispose();
      padding$.dispose();
      flip$.dispose();
      shift$.dispose();

      // Element anchor ResizeObserver automatically updates placement without reposition()
      const anchorEl = el("button", "Resizable Anchor");
      document.body.append(anchorEl);
      mockRect(anchorEl, { top: 100, left: 100, width: 80, height: 30 });
      const elOpen$ = writable(true);
      const elOverlay = Overlay({
        anchor: anchorEl,
        open$: elOpen$,
        align: "center",
        render: (_s, surf) => {
          mockRect(surf, { top: 0, left: 0, width: 120, height: 40 });
          return el("div", "Body");
        },
      });
      const elSub = vi.fn();
      const stopElSub = elOverlay.placement$.subscribe(elSub, { sync: true });
      expect(elOverlay.placement$.peek()?.left).toBe(80);

      // Identical anchor rect is skipped by rectEqual
      MockResizeObserver.triggerAll(anchorEl, 80, 30);
      expect(elSub).toHaveBeenCalledTimes(1);

      // Anchor grows wider -> ResizeObserver updates anchorRect$ -> placement$ updates automatically
      mockRect(anchorEl, { top: 100, left: 100, width: 160, height: 30 });
      MockResizeObserver.triggerAll(anchorEl, 160, 30);
      expect(elOverlay.placement$.peek()?.left).toBe(120);
      expect(elSub).toHaveBeenCalledTimes(2);

      // Anchor height changes (width same)
      mockRect(anchorEl, { top: 100, left: 100, width: 160, height: 50 });
      MockResizeObserver.triggerAll(anchorEl, 160, 50);
      expect(elOverlay.placement$.peek()?.top).toBe(156);

      // Surface height changes (width same) -> sizeEqual detects height diff
      const elSurface = elOverlay.el as HTMLDivElement;
      mockRect(elSurface, { top: 0, left: 0, width: 120, height: 60 });
      MockResizeObserver.triggerAll(elSurface, 120, 60);
      // Surface width changes -> sizeEqual detects width diff
      mockRect(elSurface, { top: 0, left: 0, width: 140, height: 60 });
      MockResizeObserver.triggerAll(elSurface, 140, 60);
      expect(elOverlay.placement$.peek()?.left).toBe(110);

      stopElSub();
      elOverlay.dispose();
      elOpen$.dispose();

      // Re-emitting true on an { equal: false } open$ is a no-op (zero duplicate surface/scope leaks)
      const dupOpen$ = writable(true, { equal: false });
      const dupRender = vi.fn(() => el("div", "Once"));
      const dupOverlay = Overlay({
        anchor: anchorEl,
        open$: dupOpen$,
        render: dupRender,
      });
      const firstSurface = dupOverlay.el;
      dupOpen$.set(true);
      expect(dupOverlay.el).toBe(firstSurface);
      expect(dupRender).toHaveBeenCalledTimes(1);
      dupOverlay.dispose();
      dupOpen$.dispose();

      // Popover.open() render throw resets open$ and aria-expanded cleanly without firing onOpenChange
      const errChange = vi.fn();
      const errPop = Popover({
        trigger: anchorEl,
        onOpenChange: errChange,
        render: () => {
          throw new Error("late boom");
        },
      });
      expect(() => errPop.open()).toThrow("late boom");
      expect(errPop.open$.peek()).toBe(false);
      expect(anchorEl.getAttribute("aria-expanded")).toBe("false");
      expect(errChange).not.toHaveBeenCalled();
      errPop.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("mounts into the anchor's ShadowRoot by default, respects composedPath outside clicks, and handles detached documents", () => {
    const report = trackLeaks(() => {
      const hostEl = el("div");
      document.body.append(hostEl);
      const shadow = hostEl.attachShadow({ mode: "open" });
      const scroller = el("div");
      const anchor = el("button", "Shadow Trigger");
      const outside = el("button", "Light Outside");
      scroller.append(anchor);
      shadow.append(scroller);
      document.body.append(outside);
      mockRect(anchor, { top: 60, left: 40, width: 80, height: 28 });

      const pop = Popover({
        trigger: anchor,
        render: () => el("button", "Shadow Inner"),
      });
      pop.open();

      const surface = pop.overlay.el as HTMLDivElement;
      expect(surface.getRootNode()).toBe(shadow);
      expect(shadow.contains(surface)).toBe(true);

      // Scrolling a container inside the ShadowRoot (non-composed event) repositions the overlay
      const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
        cb(0);
        return 1;
      });
      mockRect(anchor, { top: 120, left: 40, width: 80, height: 28 });
      scroller.dispatchEvent(new Event("scroll"));
      expect(pop.overlay.placement$.peek()?.top).toBe(154);
      rafSpy.mockRestore();

      // Clicking inside shadow surface or anchor must not close
      surface.firstElementChild?.dispatchEvent(makePointerEvent("pointerdown"));
      anchor.dispatchEvent(makePointerEvent("pointerdown"));
      expect(pop.open$.peek()).toBe(true);

      // Clicking light DOM outside closes
      outside.dispatchEvent(makePointerEvent("pointerdown"));
      expect(pop.open$.peek()).toBe(false);
      pop.dispose();

      // Light DOM anchor projected into a Shadow DOM scroller via <slot> still repositions on shadow scroll
      const slotHost = el("div");
      document.body.append(slotHost);
      const slotShadow = slotHost.attachShadow({ mode: "open" });
      const slotScroller = el("div");
      const slotEl = document.createElement("slot");
      slotScroller.append(slotEl);
      slotShadow.append(slotScroller);
      const slottedAnchor = el("button", "Slotted Trigger");
      slotHost.append(slottedAnchor);
      mockRect(slottedAnchor, { top: 40, left: 40, width: 80, height: 28 });

      const slottedPop = Popover({
        trigger: slottedAnchor,
        render: () => el("div", "Slotted Content"),
      });
      slottedPop.open();
      const slotRafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
        cb(0);
        return 1;
      });
      mockRect(slottedAnchor, { top: 100, left: 40, width: 80, height: 28 });
      slotScroller.dispatchEvent(new Event("scroll"));
      expect(slottedPop.overlay.placement$.peek()?.top).toBe(134);
      slotRafSpy.mockRestore();
      slottedPop.dispose();

      // Closed ShadowRoot: composedPath() at document hides shadow internals, so inside clicks stay open
      // while sibling clicks inside closed shadow and light DOM outside clicks still close
      const closedHost = el("div");
      document.body.append(closedHost);
      const closedShadow = closedHost.attachShadow({ mode: "closed" });
      const closedAnchor = el("button", "Closed Trigger");
      const closedSibling = el("button", "Closed Sibling");
      closedShadow.append(closedAnchor, closedSibling);
      mockRect(closedAnchor, { top: 60, left: 40, width: 80, height: 28 });

      const closedPop = Popover({
        trigger: closedAnchor,
        render: () => el("button", "Closed Inner"),
      });
      closedPop.open();
      const closedSurface = closedPop.overlay.el as HTMLDivElement;
      expect(closedSurface.getRootNode()).toBe(closedShadow);

      // Inside closed surface & anchor stay open
      closedSurface.firstElementChild?.dispatchEvent(makePointerEvent("pointerdown"));
      closedAnchor.dispatchEvent(makePointerEvent("pointerdown"));
      expect(closedPop.open$.peek()).toBe(true);

      // Sibling inside same closed shadow closes
      closedSibling.dispatchEvent(makePointerEvent("pointerdown"));
      expect(closedPop.open$.peek()).toBe(false);

      // Reopen -> clicking light DOM outside closes in capture phase
      closedPop.open();
      outside.dispatchEvent(makePointerEvent("pointerdown"));
      expect(closedPop.open$.peek()).toBe(false);

      // Reopen -> clicking closed host itself closes
      closedPop.open();
      closedHost.dispatchEvent(makePointerEvent("pointerdown"));
      expect(closedPop.open$.peek()).toBe(false);
      closedPop.dispose();

      // Virtual rect anchor mounted inside closed shadow (elementAnchor === null)
      const vOpen$ = writable(true);
      const vOverlay = Overlay({
        anchor: () => ({ top: 20, left: 20, width: 40, height: 20 }),
        open$: vOpen$,
        host: closedShadow,
        onClose: () => vOpen$.set(false),
        render: () => el("button", "Virtual Closed"),
      });
      vOverlay.el?.firstElementChild?.dispatchEvent(makePointerEvent("pointerdown"));
      expect(vOpen$.peek()).toBe(true);
      outside.dispatchEvent(makePointerEvent("pointerdown"));
      expect(vOpen$.peek()).toBe(false);
      vOverlay.dispose();
      vOpen$.dispose();

      // Detached HTMLDocument (defaultView === null) falls back to global window cleanly
      const detached = document.implementation.createHTMLDocument("detached");
      const detachedAnchor = detached.createElement("button");
      detached.body.append(detachedAnchor);
      const detachedOpen$ = writable(true);
      const detachedOverlay = Overlay({
        anchor: detachedAnchor,
        open$: detachedOpen$,
        render: () => detached.createElement("div"),
      });
      expect(detached.body.contains(detachedOverlay.el)).toBe(true);
      detachedOverlay.dispose();
      detachedOpen$.dispose();

      // Element anchor inside a local [data-theme] / [data-density] island mounts inside that island
      // so Top Layer overlays inherit subtree CSS tokens without escaping to document.body
      const themeIsland = el("div", { attrs: { "data-theme": "dark" } });
      const themeBtn = el("button", "Themed Trigger");
      themeIsland.append(themeBtn);
      document.body.append(themeIsland);
      mockRect(themeBtn, { top: 40, left: 40, width: 80, height: 28 });
      const themePop = Popover({
        trigger: themeBtn,
        defaultOpen: true,
        render: () => el("div", "Dark Island Popover"),
      });
      expect(themePop.overlay.el?.parentElement).toBe(themeIsland);
      themePop.dispose();

      const densityIsland = el("div", { attrs: { "data-density": "compact" } });
      const densityBtn = el("button", "Compact Trigger");
      densityIsland.append(densityBtn);
      document.body.append(densityIsland);
      mockRect(densityBtn, { top: 40, left: 40, width: 80, height: 28 });
      const densityPop = Popover({
        trigger: densityBtn,
        defaultOpen: true,
        render: () => el("div", "Compact Popover"),
      });
      expect(densityPop.overlay.el?.parentElement).toBe(densityIsland);
      densityPop.dispose();
    });

    expect(report.total).toBe(0);
  });
});
