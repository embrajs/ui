import { trackLeaks } from "@embra/disposable/debug";
import { mount } from "@embra/dom";
import { flush, writable } from "@embra/reactivity";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makePointerEvent } from "../../test/helpers";
import { Sash, type SashState } from "./sash.view";

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("Sash", () => {
  it("supports drag, hover delay, double-click reset, keyboard step, states, and zero leaks", () => {
    vi.useFakeTimers();
    const report = trackLeaks(() => {
      const pos$ = writable(100);
      const state$ = writable<SashState>("enabled");
      const onStart = vi.fn();
      const onChange = vi.fn();
      const onEnd = vi.fn();
      const onReset = vi.fn();
      const onStep = vi.fn();

      const sash = Sash({
        orientation: "vertical",
        position$: pos$,
        state$,
        hoverDelay: 100,
        ariaLabel: "Resize sidebar",
        className: "my-sash",
        onStart,
        onChange,
        onEnd,
        onReset,
        onStep,
      });

      const unmount = mount(document.body, sash);
      flush();

      expect(sash.el.getAttribute("role")).toBe("separator");
      expect(sash.el.style.left).toBe("98px");
      expect(sash.el.style.cursor).toBe("col-resize");

      // Hover delay
      sash.el.dispatchEvent(new Event("pointerenter"));
      flush();
      expect(sash.el.getAttribute("data-hover")).toBe("false");
      vi.advanceTimersByTime(100);
      flush();
      expect(sash.el.getAttribute("data-hover")).toBe("true");
      sash.el.dispatchEvent(new Event("pointerleave"));
      flush();
      expect(sash.el.getAttribute("data-hover")).toBe("false");

      // Blur clears hover when not dragging
      sash.forwarder.setHover(true);
      flush();
      expect(sash.el.getAttribute("data-hover")).toBe("true");
      sash.el.dispatchEvent(new FocusEvent("blur"));
      flush();
      expect(sash.el.getAttribute("data-hover")).toBe("false");

      // Pointer drag (non-primary ignored)
      sash.el.dispatchEvent(makePointerEvent("pointerdown", { button: 2, pointerId: 1, clientX: 100 }));
      expect(onStart).not.toHaveBeenCalled();

      sash.el.dispatchEvent(
        makePointerEvent("pointerdown", { button: 0, pointerId: 1, buttons: 1, clientX: 100, clientY: 50 }),
      );
      flush();
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(sash.el.getAttribute("data-dragging")).toBe("true");

      // Blur during drag does not clear hover
      sash.el.dispatchEvent(new FocusEvent("blur"));

      sash.el.dispatchEvent(
        makePointerEvent("pointermove", { pointerId: 1, buttons: 1, clientX: 130, clientY: 60, altKey: true }),
      );
      expect(onChange).toHaveBeenLastCalledWith({
        startX: 100,
        startY: 50,
        currentX: 130,
        currentY: 60,
        deltaX: 30,
        deltaY: 10,
        altKey: true,
      });

      sash.el.dispatchEvent(makePointerEvent("pointerup", { pointerId: 1, buttons: 0 }));
      flush();
      expect(onEnd).toHaveBeenCalledTimes(1);
      expect(sash.el.getAttribute("data-dragging")).toBe("false");

      // Double click reset
      sash.el.dispatchEvent(new MouseEvent("dblclick"));
      expect(onReset).toHaveBeenCalledTimes(1);

      // Keyboard navigation
      sash.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(onStep).toHaveBeenLastCalledWith(-20);
      sash.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true, cancelable: true }));
      expect(onStep).toHaveBeenLastCalledWith(100);
      sash.el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
      expect(onReset).toHaveBeenCalledTimes(2);
      sash.el.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));

      // Cursor states
      state$.set("min");
      flush();
      expect(sash.el.style.cursor).toBe("e-resize");
      state$.set("max");
      flush();
      expect(sash.el.style.cursor).toBe("w-resize");
      state$.set("disabled");
      flush();
      expect(sash.el.style.cursor).toBe("default");
      expect(sash.el.tabIndex).toBe(-1);

      // Disabled ignores interactions & forwarder calls
      sash.el.dispatchEvent(new MouseEvent("dblclick"));
      sash.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      sash.el.dispatchEvent(makePointerEvent("pointerdown", { button: 0, pointerId: 2, buttons: 1, clientX: 100 }));
      sash.forwarder.startDrag(makePointerEvent("pointerdown", { clientX: 0 }));
      sash.forwarder.moveDrag(makePointerEvent("pointermove", { clientX: 10 }));
      sash.forwarder.endDrag();
      expect(onReset).toHaveBeenCalledTimes(2);
      expect(onStart).toHaveBeenCalledTimes(1);

      unmount();
      pos$.dispose();
      state$.dispose();
    });
    expect(report.total).toBe(0);
  });

  it("supports horizontal orientation and orthogonal corner forwarding", () => {
    const posV$ = writable(100);
    const posH$ = writable(100);
    const stateH$ = writable<SashState>("enabled");
    const onChangeV = vi.fn();
    const onChangeH = vi.fn();
    const onStepH = vi.fn();

    const vSash = Sash({ orientation: "vertical", position$: posV$, hoverDelay: 0, onChange: onChangeV });
    const hSash = Sash({
      orientation: "horizontal",
      position$: posH$,
      state$: stateH$,
      hoverDelay: 0,
      orthogonalStart: vSash.forwarder,
      orthogonalEnd: vSash.forwarder,
      onChange: onChangeH,
      onStep: onStepH,
    });
    const vWithCorners = Sash({
      orientation: "vertical",
      position$: posV$,
      orthogonalStart: hSash.forwarder,
      orthogonalEnd: hSash.forwarder,
      onChange: onChangeV,
    });

    const u1 = mount(document.body, vSash);
    const u2 = mount(document.body, hSash);
    const u3 = mount(document.body, vWithCorners);
    flush();

    expect(hSash.el.style.cursor).toBe("row-resize");
    stateH$.set("min");
    flush();
    expect(hSash.el.style.cursor).toBe("s-resize");
    stateH$.set("max");
    flush();
    expect(hSash.el.style.cursor).toBe("n-resize");
    stateH$.set("enabled");
    flush();

    // Instant hover when hoverDelay === 0
    hSash.el.dispatchEvent(new Event("pointerenter"));
    flush();
    expect(hSash.el.getAttribute("data-hover")).toBe("true");

    // Keyboard up/down
    hSash.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true }));
    expect(onStepH).toHaveBeenLastCalledWith(-20);
    hSash.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
    expect(onStepH).toHaveBeenLastCalledWith(20);

    // Corner hover & drag forwards to orthogonal sash
    const corner = hSash.el.querySelector('[data-embra-sash-corner="start"]') as HTMLElement;
    corner.dispatchEvent(new Event("pointerenter"));
    flush();
    expect(vSash.el.getAttribute("data-hover")).toBe("true");
    corner.dispatchEvent(new Event("pointerleave"));
    flush();
    expect(vSash.el.getAttribute("data-hover")).toBe("false");

    corner.dispatchEvent(
      makePointerEvent("pointerdown", { button: 0, pointerId: 3, buttons: 1, clientX: 50, clientY: 50 }),
    );
    hSash.el.dispatchEvent(makePointerEvent("pointermove", { pointerId: 3, buttons: 1, clientX: 80, clientY: 90 }));
    hSash.el.dispatchEvent(makePointerEvent("pointerup", { pointerId: 3, buttons: 0 }));
    expect(onChangeH).toHaveBeenCalled();
    expect(onChangeV).toHaveBeenCalled();

    u1();
    u2();
    u3();
    posV$.dispose();
    posH$.dispose();
    stateH$.dispose();
  });
});
