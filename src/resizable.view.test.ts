import { trackLeaks } from "@embra/disposable/debug";
import { el, mount } from "@embra/dom";
import { flush } from "@embra/reactivity";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makePointerEvent } from "../test/helpers";
import { Resizable } from "./resizable.view";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Resizable", () => {
  it("resizes via all 4 edges, diagonal corners, double-click preferred reset, keyboard, and zero leaks", () => {
    const report = trackLeaks(() => {
      const onResize = vi.fn();
      const box = Resizable(
        {
          width: 200,
          height: 150,
          minWidth: 100,
          minHeight: 80,
          maxWidth: 400,
          maxHeight: 300,
          preferredWidth: 240,
          preferredHeight: 180,
          edges: { north: true, east: true, south: true, west: true },
          className: "my-box",
          onResize,
        },
        el("div", "Content"),
      );

      const unmount = mount(document.body, box);
      flush();

      expect(box.size$.value).toEqual({ width: 200, height: 150 });
      expect(box.el.style.width).toBe("200px");
      expect(box.el.style.height).toBe("150px");

      const west = box.el.querySelector('[aria-label="Resize left edge"]') as HTMLElement;
      const east = box.el.querySelector('[aria-label="Resize right edge"]') as HTMLElement;
      const north = box.el.querySelector('[aria-label="Resize top edge"]') as HTMLElement;
      const south = box.el.querySelector('[aria-label="Resize bottom edge"]') as HTMLElement;

      // Drag east (+50)
      east.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 1, buttons: 1, clientX: 200 }));
      east.dispatchEvent(makePointerEvent("pointermove", { pointerId: 1, buttons: 1, clientX: 250 }));
      east.dispatchEvent(makePointerEvent("pointerup", { pointerId: 1, buttons: 0 }));
      flush();
      expect(box.size$.value).toEqual({ width: 250, height: 150 });
      expect(onResize).toHaveBeenLastCalledWith({ width: 250, height: 150, done: true });

      // Drag west (-30 => +30 width)
      west.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 2, buttons: 1, clientX: 100 }));
      west.dispatchEvent(makePointerEvent("pointermove", { pointerId: 2, buttons: 1, clientX: 70 }));
      west.dispatchEvent(makePointerEvent("pointerup", { pointerId: 2, buttons: 0 }));
      expect(box.size$.peek().width).toBe(280);

      // Drag north (-20 => +20 height)
      north.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 3, buttons: 1, clientY: 100 }));
      north.dispatchEvent(makePointerEvent("pointermove", { pointerId: 3, buttons: 1, clientY: 80 }));
      north.dispatchEvent(makePointerEvent("pointerup", { pointerId: 3, buttons: 0 }));
      expect(box.size$.peek().height).toBe(170);

      // Drag south (+30 => +30 height)
      south.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 4, buttons: 1, clientY: 170 }));
      south.dispatchEvent(makePointerEvent("pointermove", { pointerId: 4, buttons: 1, clientY: 200 }));
      south.dispatchEvent(makePointerEvent("pointerup", { pointerId: 4, buttons: 0 }));
      expect(box.size$.peek().height).toBe(200);

      // Diagonal corner drag on south-east corner changes BOTH width and height simultaneously!
      const seCorner = south.querySelector('[data-embra-sash-corner="end"]') as HTMLElement;
      seCorner.dispatchEvent(
        makePointerEvent("pointerdown", { button: 0, pointerId: 5, buttons: 1, clientX: 280, clientY: 200 }),
      );
      south.dispatchEvent(makePointerEvent("pointermove", { pointerId: 5, buttons: 1, clientX: 310, clientY: 240 }));
      south.dispatchEvent(makePointerEvent("pointerup", { pointerId: 5, buttons: 0 }));
      expect(box.size$.peek()).toEqual({ width: 310, height: 240 });

      // Double-click resets width / height to preferredSize
      east.dispatchEvent(new MouseEvent("dblclick"));
      expect(box.size$.peek().width).toBe(240);
      expect(onResize).toHaveBeenLastCalledWith({ width: 240, height: 240, done: true, reset: "width" });

      south.dispatchEvent(new MouseEvent("dblclick"));
      expect(box.size$.peek().height).toBe(180);
      expect(onResize).toHaveBeenLastCalledWith({ width: 240, height: 180, done: true, reset: "height" });

      // Keyboard steps on all 4 edges
      east.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      expect(box.size$.peek().width).toBe(260);
      west.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(box.size$.peek().width).toBe(280);
      south.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
      expect(box.size$.peek().height).toBe(200);
      north.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true }));
      expect(box.size$.peek().height).toBe(220);

      // Imperative setSize clamping & setEdges toggling
      box.setSize(999, 10);
      expect(box.size$.peek()).toEqual({ width: 400, height: 80 });

      box.setEdges({ east: true });
      flush();
      expect(west.getAttribute("data-state")).toBe("disabled");
      expect(east.getAttribute("data-state")).toBe("enabled");
      expect(north.getAttribute("data-state")).toBe("disabled");
      expect(south.getAttribute("data-state")).toBe("disabled");

      box.setEdges({ north: true, south: true, west: true, east: false });
      flush();
      expect(west.getAttribute("data-state")).toBe("enabled");
      expect(east.getAttribute("data-state")).toBe("disabled");
      expect(north.getAttribute("data-state")).toBe("enabled");
      expect(south.getAttribute("data-state")).toBe("enabled");

      unmount();
    });

    expect(report.total).toBe(0);
  });

  it("handles defaults without preferredWidth/Height and all-disabled edges", () => {
    const box = Resizable({ width: 120, height: 100 });
    const unmount = mount(document.body, box);
    flush();

    const east = box.el.querySelector('[aria-label="Resize right edge"]') as HTMLElement;
    const south = box.el.querySelector('[aria-label="Resize bottom edge"]') as HTMLElement;
    east.dispatchEvent(new MouseEvent("dblclick"));
    south.dispatchEvent(new MouseEvent("dblclick"));
    expect(box.size$.peek()).toEqual({ width: 120, height: 100 });

    unmount();

    const locked = Resizable({ width: 100, height: 100, edges: {} });
    const uLocked = mount(document.body, locked);
    flush();
    expect(locked.el.querySelector('[aria-label="Resize right edge"]')?.getAttribute("data-state")).toBe("disabled");
    expect(locked.el.querySelector('[aria-label="Resize bottom edge"]')?.getAttribute("data-state")).toBe("disabled");
    uLocked();
  });
});
