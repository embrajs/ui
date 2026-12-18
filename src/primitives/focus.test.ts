import { trackLeaks } from "@embra/disposable/debug";
import { el } from "@embra/dom";
import { flush } from "@embra/reactivity";
import { afterEach, describe, expect, it, vi } from "vitest";
import { focusTrap, getDeepActiveElement, getFocusableElements, rovingFocus } from "./focus";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("focus utilities", () => {
  it("finds focusable elements excluding hidden, inert, disabled, and negative tabindex", () => {
    const container = el(
      "div",
      el("button", "one"),
      el("button", { disabled: true }, "disabled"),
      el("div", { hidden: true }, el("button", "in-hidden")),
      el("div", { attrs: { inert: "" } }, el("a", { href: "#x" }, "in-inert")),
      el("span", { tabIndex: -1 }, "neg"),
      el("span", { tabIndex: 0 }, "two"),
      el("input", { type: "hidden" }),
    );
    document.body.append(container);
    const list = getFocusableElements(container);
    expect(list.map((n) => n.textContent)).toEqual(["one", "two"]);
  });

  it("traverses open shadow roots in getDeepActiveElement", () => {
    const host = el("div");
    const shadow = host.attachShadow({ mode: "open" });
    const btn = el("button", "inside");
    shadow.append(btn);
    document.body.append(host);
    btn.focus();
    expect(getDeepActiveElement()).toBe(btn);
  });

  it("traps Tab and Shift+Tab inside container and restores focus", () => {
    const report = trackLeaks(() => {
      const outside = el("button", "outside");
      const first = el("button", "first");
      const last = el("button", "last");
      const dialog = el("div", { tabIndex: -1 }, first, last);
      document.body.append(outside, dialog);

      outside.focus();
      expect(document.activeElement).toBe(outside);

      const stop = focusTrap(dialog);
      expect(document.activeElement).toBe(first);

      // Non-Tab key ignored
      dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

      // Shift+Tab on first wraps to last
      const shiftTab = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
      dialog.dispatchEvent(shiftTab);
      expect(shiftTab.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(last);

      // Tab on last wraps to first
      const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      dialog.dispatchEvent(tab);
      expect(tab.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(first);

      // Regular Tab from first and Shift+Tab from last do not prevent default
      const midTab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      dialog.dispatchEvent(midTab);
      expect(midTab.defaultPrevented).toBe(false);

      last.focus();
      const midShiftTab = new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      dialog.dispatchEvent(midShiftTab);
      expect(midShiftTab.defaultPrevented).toBe(false);

      // Focus outside container gets pulled back in on Tab / Shift+Tab
      outside.focus();
      dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(first);

      outside.focus();
      dialog.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }),
      );
      expect(document.activeElement).toBe(last);

      // Shift+Tab from container itself wraps to last
      dialog.focus();
      dialog.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }),
      );
      expect(document.activeElement).toBe(last);

      stop();
      expect(document.activeElement).toBe(outside);
    });
    expect(report.total).toBe(0);
  });

  it("handles empty container, autoFocus options, and restoreFocus options", () => {
    const fallback = el("button", "fallback");
    const emptyFocusable = el("div", { tabIndex: 0 });
    const emptyUnfocusable = el("div");
    document.body.append(fallback, emptyFocusable, emptyUnfocusable);

    const stop1 = focusTrap(emptyFocusable, { restoreFocus: fallback });
    expect(document.activeElement).toBe(emptyFocusable);
    const e1 = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    emptyFocusable.dispatchEvent(e1);
    expect(e1.defaultPrevented).toBe(true);
    stop1();
    expect(document.activeElement).toBe(fallback);

    const stop2 = focusTrap(emptyUnfocusable, { autoFocus: true, restoreFocus: false });
    const e2 = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    emptyUnfocusable.dispatchEvent(e2);
    expect(e2.defaultPrevented).toBe(true);
    stop2();

    const target = el("button", "custom");
    emptyUnfocusable.append(target);
    const stop3 = focusTrap(emptyUnfocusable, { autoFocus: () => target, restoreFocus: false });
    expect(document.activeElement).toBe(target);
    stop3();

    const stop4 = focusTrap(emptyUnfocusable, { autoFocus: target, restoreFocus: false });
    expect(document.activeElement).toBe(target);
    stop4();

    const stop5 = focusTrap(emptyUnfocusable, { autoFocus: false, restoreFocus: true });
    target.remove();
    stop5();
  });
});

describe("rovingFocus", () => {
  it("navigates vertically, horizontally, RTL, Home/End, loop/no-loop, and syncs focusin", () => {
    const report = trackLeaks(() => {
      const a = el("button", "A");
      const b = el("button", "B");
      const c = el("button", "C");
      const hidden = el("button", { hidden: true }, "H");
      const list = el("div", a, b, hidden, c);
      document.body.append(list);

      const onActiveChange = vi.fn();
      const ctrl = rovingFocus(list, { orientation: "both", onActiveChange });
      expect(a.tabIndex).toBe(0);
      expect(b.tabIndex).toBe(-1);
      expect(c.tabIndex).toBe(-1);

      list.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      flush();
      expect(ctrl.activeIndex$.value).toBe(1);
      expect(document.activeElement).toBe(b);
      expect(onActiveChange).toHaveBeenCalledWith(1, b);

      list.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }));
      expect(ctrl.activeIndex$.peek()).toBe(2);

      // Loop forward wraps to 0
      list.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
      expect(ctrl.activeIndex$.peek()).toBe(0);

      // Loop backward wraps to last
      list.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      expect(ctrl.activeIndex$.peek()).toBe(2);

      list.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }));
      expect(ctrl.activeIndex$.peek()).toBe(0);

      list.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
      expect(ctrl.activeIndex$.peek()).toBe(2);

      // Clicking / focusing item updates activeIndex$
      b.focus();
      expect(ctrl.activeIndex$.peek()).toBe(1);

      // Focusin on non-item / unrelated key does not change
      list.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      list.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(ctrl.activeIndex$.peek()).toBe(1);

      ctrl.focus(0);
      expect(ctrl.activeIndex$.peek()).toBe(0);
      ctrl.sync();
      ctrl.dispose();
    });
    expect(report.total).toBe(0);
  });

  it("supports RTL, non-looping bounds, empty list, and custom getItems", () => {
    const a = el("button", "A");
    const b = el("button", "B");
    const box = el("div", a, b);
    document.body.append(box);

    let rtlFlag = true;
    const ctrl = rovingFocus(box, {
      orientation: "horizontal",
      loop: false,
      rtl: () => rtlFlag,
    });
    // In RTL, ArrowLeft advances forward (0 -> 1), ArrowRight goes back (1 -> 0)
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(ctrl.activeIndex$.peek()).toBe(1);
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(ctrl.activeIndex$.peek()).toBe(1); // clamped
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(ctrl.activeIndex$.peek()).toBe(0);
    rtlFlag = false;
    ctrl.dispose();

    // Boolean rtl on non-empty container + empty container
    const ctrlBoolRtl = rovingFocus(box, { orientation: "horizontal", rtl: true });
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(ctrlBoolRtl.activeIndex$.peek()).toBe(1);
    ctrlBoolRtl.dispose();

    const empty = el("div");
    document.body.append(empty);
    const ctrl2 = rovingFocus(empty, { orientation: "horizontal", rtl: true, getItems: () => [] });
    expect(ctrl2.activeIndex$.peek()).toBe(-1);
    ctrl2.focus(0);
    ctrl2.sync();
    empty.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(ctrl2.activeIndex$.peek()).toBe(-1);
    ctrl2.dispose();

    // Empty initially then populated via sync
    let items: HTMLElement[] = [];
    const ctrl3 = rovingFocus(empty, { getItems: () => items });
    expect(ctrl3.activeIndex$.peek()).toBe(-1);
    items = [a];
    empty.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(ctrl3.activeIndex$.peek()).toBe(0);
    ctrl3.dispose();
  });
});
