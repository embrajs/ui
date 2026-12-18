import { trackLeaks } from "@embra/disposable/debug";
import { el, mount, view } from "@embra/dom";
import { flush } from "@embra/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver, MockResizeObserver, makePointerEvent } from "../test/helpers";
import { SplitView } from "./split-view.view";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
});

describe("SplitView", () => {
  it("lays out panes, handles drag, snap collapse/restore, Alt symmetric drag, keyboard, and zero leaks", () => {
    const report = trackLeaks(() => {
      const onResize = vi.fn();
      const onLayout0 = vi.fn();

      const split = SplitView({
        orientation: "horizontal",
        initialSize: 600,
        proportionalLayout: true,
        className: "my-split",
        onResize,
        panes: [
          {
            view: view((s) => s.h("div", "Left")),
            size: 150,
            minSize: 100,
            maxSize: 300,
            snap: true,
            proportional: false,
            className: "left-pane",
            onLayout: onLayout0,
          },
          {
            el: el("div", "Center"),
            minSize: 100,
            priority: "high",
          },
          {
            el: el("div", "Right"),
            size: 150,
            minSize: 80,
            maxSize: 250,
            snap: true,
            priority: "low",
          },
        ],
      });

      const unmount = mount(document.body, split);
      flush();

      expect(split.sizes$.value).toEqual([150, 300, 150]);
      expect(onLayout0).toHaveBeenCalledWith(150, 0);

      // Drag sash 0 right by +50 -> [200, 250, 150]
      const sashes = split.el.querySelectorAll("[data-embra-sash]");
      expect(sashes.length).toBe(2);
      const sash0 = sashes[0] as HTMLElement;
      const sash1 = sashes[1] as HTMLElement;

      sash0.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 1, buttons: 1, clientX: 150 }));
      sash0.dispatchEvent(makePointerEvent("pointermove", { pointerId: 1, buttons: 1, clientX: 200 }));
      expect(split.sizes$.peek()).toEqual([200, 250, 150]);

      // Toggle Alt key mid-drag (keydown / keyup including no-op keys where altKey unchanged)
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", altKey: false }));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Alt", altKey: true }));
      sash0.dispatchEvent(makePointerEvent("pointermove", { pointerId: 1, buttons: 1, clientX: 220, altKey: true }));
      document.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", altKey: true }));
      document.dispatchEvent(new KeyboardEvent("keyup", { key: "Alt", altKey: false }));
      sash0.dispatchEvent(makePointerEvent("pointerup", { pointerId: 1, buttons: 0 }));

      // Snap-collapse left pane and end drag while collapsed, then start a new drag to snap-restore it!
      sash0.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 2, buttons: 1, clientX: 200 }));
      sash0.dispatchEvent(makePointerEvent("pointermove", { pointerId: 2, buttons: 1, clientX: 0 }));
      expect(split.isPaneVisible(0)).toBe(false);
      expect(split.sizes$.peek()[0]).toBe(0);
      sash0.dispatchEvent(makePointerEvent("pointerup", { pointerId: 2, buttons: 0 }));

      sash0.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 20, buttons: 1, clientX: 0 }));
      sash0.dispatchEvent(makePointerEvent("pointermove", { pointerId: 20, buttons: 1, clientX: 160 }));
      expect(split.isPaneVisible(0)).toBe(true);
      sash0.dispatchEvent(makePointerEvent("pointerup", { pointerId: 20, buttons: 0 }));

      // Snap-collapse right pane via sash 1, end drag, then start a new drag to snap-restore right pane!
      sash1.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 3, buttons: 1, clientX: 450 }));
      sash1.dispatchEvent(makePointerEvent("pointermove", { pointerId: 3, buttons: 1, clientX: 620 }));
      expect(split.isPaneVisible(2)).toBe(false);
      sash1.dispatchEvent(makePointerEvent("pointerup", { pointerId: 3, buttons: 0 }));

      sash1.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 30, buttons: 1, clientX: 600 }));
      sash1.dispatchEvent(makePointerEvent("pointermove", { pointerId: 30, buttons: 1, clientX: 480 }));
      expect(split.isPaneVisible(2)).toBe(true);
      sash1.dispatchEvent(makePointerEvent("pointerup", { pointerId: 30, buttons: 0 }));

      // Alt-drag on last sash (sash 1)
      sash1.dispatchEvent(
        makePointerEvent("pointerdown", { button: 0, pointerId: 4, buttons: 1, clientX: 480, altKey: true }),
      );
      sash1.dispatchEvent(makePointerEvent("pointermove", { pointerId: 4, buttons: 1, clientX: 460, altKey: true }));
      sash1.dispatchEvent(makePointerEvent("pointerup", { pointerId: 4, buttons: 0 }));

      // Keyboard stepping on sash
      sash0.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));

      // Double-click distributes flexible panes
      sash0.dispatchEvent(new MouseEvent("dblclick"));

      // Imperative APIs & bounds checks
      split.resizePane(-1, 50);
      split.resizePane(0, 120);
      expect(split.sizes$.peek()[0]).toBe(120);
      split.setPaneVisible(-1, false);
      split.setPaneVisible(0, true); // already visible no-op
      split.setPaneVisible(0, false);
      expect(split.isPaneVisible(0)).toBe(false);
      expect(split.isPaneVisible(99)).toBe(false);
      split.setPaneVisible(0, true);

      // Container resize scales proportional panes while keeping fixed proportional:false pane clamped
      MockResizeObserver.triggerAll(split.el, 800, 400);
      MockResizeObserver.triggerAll(split.el, 800, 400); // unchanged no-op
      flush();
      expect(split.sizes$.peek().reduce((a, b) => a + b, 0)).toBe(800);

      unmount();
    });

    expect(report.total).toBe(0);
  });

  it("supports vertical orientation, non-proportional priority layout, locked sashes, custom onSashReset, and empty panes", () => {
    const onSashReset = vi.fn();
    const split = SplitView({
      orientation: "vertical",
      proportionalLayout: false,
      onSashReset,
      panes: [
        { size: 80, minSize: 80, maxSize: 80 }, // rigid pane 0
        { size: 80, minSize: 80, maxSize: 80 }, // rigid pane 1 -> sash 0 is disabled
        { size: 80, minSize: 40, maxSize: 200 }, // flexible pane 2
        { visible: false, minSize: 40, maxSize: 200 }, // hidden flexible pane 3
      ],
    });

    const unmount = mount(document.body, split);
    flush();

    // Sash 0 between two rigid panes is disabled
    const sashes = split.el.querySelectorAll("[data-embra-sash]");
    expect(sashes[0].getAttribute("data-state")).toBe("disabled");
    split.distribute();

    // Layout grows vertical split from initial 0 -> 360 and shows pane 3
    MockResizeObserver.triggerAll(split.el, 400, 360);
    split.setPaneVisible(3, true);
    expect(split.sizes$.peek()[3]).toBeGreaterThan(0);

    // Drag vertical sash 2 (between flexible panes 2 & 3) & trigger custom onSashReset
    const sash2 = sashes[2] as HTMLElement;
    sash2.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 1, buttons: 1, clientY: 260 }));
    sash2.dispatchEvent(makePointerEvent("pointermove", { pointerId: 1, buttons: 1, clientY: 240 }));
    sash2.dispatchEvent(makePointerEvent("pointerup", { pointerId: 1, buttons: 0 }));
    sash2.dispatchEvent(new MouseEvent("dblclick"));
    expect(onSashReset).toHaveBeenCalledWith(2);

    unmount();

    // All-rigid distribute() is a safe no-op; default minSize + initial hidden pane with initialSize > 0
    const allRigid = SplitView({
      initialSize: 100,
      panes: [{ size: 100, minSize: 100, maxSize: 100 }, { visible: false }],
    });
    allRigid.distribute();
    allRigid.setPaneVisible(0, false); // contentSize === 0 -> saveProportions early return
    allRigid.dispose();

    // Limit cursor states: min and max
    const limits = SplitView({
      initialSize: 200,
      panes: [
        { size: 50, minSize: 50, maxSize: 150 },
        { size: 150, minSize: 50, maxSize: 150 },
      ],
    });
    const uLimits = mount(document.body, limits);
    flush();
    expect(limits.el.querySelector("[data-embra-sash]")?.getAttribute("data-state")).toBe("min");
    limits.resizePane(0, 150);
    flush();
    expect(limits.el.querySelector("[data-embra-sash]")?.getAttribute("data-state")).toBe("max");
    uLimits();

    // Empty SplitView
    const empty = SplitView({ panes: [], initialSize: 0 });
    empty.layout(200);
    expect(empty.sizes$.peek()).toEqual([]);
    empty.dispose();
  });
});
