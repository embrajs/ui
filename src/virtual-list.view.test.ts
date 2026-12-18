import { trackLeaks } from "@embra/disposable/debug";
import { mount, view } from "@embra/dom";
import { derived, flush, writable } from "@embra/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver, MockResizeObserver, makePointerEvent } from "../test/helpers";
import { VirtualList } from "./virtual-list.view";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

interface RowItem {
  id: string;
  label: string;
  kind?: "header" | "item";
  height?: number;
}

describe("VirtualList", () => {
  it("virtualizes large lists, reuses pooled templates, handles selection, keyboard, reveal, and zero leaks", () => {
    vi.useFakeTimers();
    const report = trackLeaks(() => {
      const items$ = writable<RowItem[]>(
        Array.from({ length: 1000 }, (_, i) => ({ id: `id-${i}`, label: `Row ${i}` })),
      );
      const createdTemplates: number[] = [];
      const onActivate = vi.fn();

      const list = VirtualList<RowItem>({
        items$,
        itemHeight: 30,
        getKey: (item) => item.id,
        selectionMode: "multiple",
        overscan: 2,
        initialHeight: 150, // 5 visible rows + 2 overscan above/below
        ariaLabel: "Files",
        className: "custom-list",
        onActivate,
        renderRow: (s, { item$, index$ }) => {
          createdTemplates.push(createdTemplates.length);
          return s.h(
            "div",
            { className: "row-inner" },
            derived([item$, index$], (it, idx) => `${idx}:${it.label}`),
          );
        },
      });

      const unmount = mount(document.body, list);
      flush();

      expect(list.el.getAttribute("role")).toBe("listbox");
      expect(list.el.getAttribute("aria-multiselectable")).toBe("true");
      expect(list.logicalHeight$.value).toBe(30_000);
      expect(list.compressed$.value).toBe(false);

      const initialRows = list.el.querySelectorAll("[data-embra-list-row]");
      expect(initialRows.length).toBe(7); // 5 visible + 2 overscan below
      const initialCreated = createdTemplates.length;
      expect(initialCreated).toBe(7);

      // Native scroll reuses pooled DOM nodes without creating many new templates
      list.viewport.scrollTop = 300; // row 10 at top
      list.viewport.dispatchEvent(new Event("scroll"));
      flush();
      // Small scroll staying inside the same rendered window does zero row churn
      list.viewport.scrollTop = 304;
      list.viewport.dispatchEvent(new Event("scroll"));
      flush();
      list.viewport.scrollTop = 300;
      list.viewport.dispatchEvent(new Event("scroll"));
      flush();

      expect(list.scrollTop$.value).toBe(300);
      expect(createdTemplates.length).toBeLessThanOrEqual(11);
      const renderedIndices = [...list.el.querySelectorAll("[data-embra-list-row]")]
        .map((n) => Number(n.getAttribute("data-index")))
        .sort((a, b) => a - b);
      expect(renderedIndices[0]).toBe(8);
      expect(renderedIndices[renderedIndices.length - 1]).toBe(16);

      // Auto-hide timer completes cleanly
      vi.advanceTimersByTime(1000);

      // Click, Ctrl+Click, Shift+Click selection + dblclick activate
      const row10 = list.el.querySelector('[data-index="10"]') as HTMLElement;
      const row12 = list.el.querySelector('[data-index="12"]') as HTMLElement;
      const row14 = list.el.querySelector('[data-index="14"]') as HTMLElement;

      row10.click();
      flush();
      expect(list.focusedIndex$.value).toBe(10);
      expect([...list.selectedKeys$.value]).toEqual(["id-10"]);

      row12.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      flush();
      expect([...list.selectedKeys$.value]).toEqual(["id-10", "id-12"]);

      // Toggle off via ctrl+click
      row12.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      flush();
      expect([...list.selectedKeys$.value]).toEqual(["id-10"]);

      // Shift range select
      row14.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
      flush();
      expect([...list.selectedKeys$.value]).toEqual(["id-12", "id-13", "id-14"]);

      // Double click activates
      row14.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      expect(onActivate).toHaveBeenCalledTimes(1);
      expect(onActivate.mock.calls[0][1]).toBe(14);

      // Click / dblclick on background outside any row does nothing
      const rowsLayer = list.el.querySelector("[data-embra-list-rows]") as HTMLElement;
      rowsLayer.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      rowsLayer.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));

      // Hover enter/leave
      list.el.dispatchEvent(new Event("pointerenter"));
      list.el.dispatchEvent(new Event("pointerleave"));

      // Keyboard navigation: ArrowDown, ArrowUp, PageDown, PageUp, End, Home, Enter
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(15);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(14);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(19);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(14);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "End", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(999);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(0);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
      expect(onActivate).toHaveBeenCalledTimes(2);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));

      // Reveal alignments
      list.reveal(-1); // out of bounds no-op
      list.reveal(50, "top");
      expect(list.scrollTop$.peek()).toBe(1500);
      list.reveal(50, "bottom");
      expect(list.scrollTop$.peek()).toBe(1530 - 150);
      list.reveal(50, "center");
      expect(list.scrollTop$.peek()).toBe(1500 - 60);
      list.reveal(50, "auto"); // already visible -> no-op
      list.reveal(10, "auto"); // above viewport -> scroll up
      expect(list.scrollTop$.peek()).toBe(300);
      list.reveal(80, "auto"); // below viewport -> scroll down
      expect(list.scrollTop$.peek()).toBe(81 * 30 - 150);

      // Imperative APIs
      list.setFocusedIndex(5);
      expect(list.focusedIndex$.peek()).toBe(5);
      list.setFocusedIndex(-1);
      expect(list.focusedIndex$.peek()).toBe(-1);
      // Key navigation when focusedIndex === -1
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown", cancelable: true }));
      list.setFocusedIndex(-1);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", cancelable: true }));
      list.setFocusedIndex(-1);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(0);
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(0);

      list.setSelection(["id-1", "id-2"]);
      expect([...list.selectedKeys$.peek()]).toEqual(["id-1", "id-2"]);
      list.refresh();

      // Resize observer updates viewport height
      MockResizeObserver.triggerAll(list.viewport, 300, 300);
      MockResizeObserver.triggerAll(list.viewport, 300, 300); // same height no-op
      flush();

      // Overlay scrollbar interaction
      const vBar = list.el.querySelector("[data-embra-scrollbar]") as HTMLElement;
      vi.spyOn(vBar, "getBoundingClientRect").mockReturnValue({
        top: 0,
        left: 0,
        right: 10,
        bottom: 300,
        width: 10,
        height: 300,
        x: 0,
        y: 0,
        toJSON: () => {},
      });
      vBar.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientY: 200 }));

      // Shrinking items clamps focusedIndex AND anchorIndex (subsequent Shift+Click stays in bounds)
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "End", cancelable: true }));
      expect(list.focusedIndex$.peek()).toBe(999);
      items$.set([
        { id: "a", label: "Only A" },
        { id: "b", label: "Only B" },
      ]);
      flush();
      expect(list.focusedIndex$.peek()).toBe(1);
      const rowA = list.el.querySelector('[data-index="0"]') as HTMLElement;
      rowA.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
      flush();
      expect([...list.selectedKeys$.peek()]).toEqual(["a", "b"]);

      // Prepending preserves existing keyed DOM nodes instead of shifting content across wrappers
      const rowABefore = list.el.querySelector('[data-index="0"]') as HTMLElement;
      items$.set([
        { id: "pre", label: "Prepended" },
        { id: "a", label: "Only A" },
        { id: "b", label: "Only B" },
      ]);
      flush();
      expect(list.el.querySelector('[data-index="1"]')).toBe(rowABefore);

      // Empty items
      items$.set([]);
      flush();
      list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
      list.setFocusedIndex(0);
      expect(list.focusedIndex$.peek()).toBe(-1);

      unmount();
      items$.dispose();
    });

    expect(report.total).toBe(0);
  });

  it("engages compressed scrolling for 1,000,000 rows and handles virtual wheel scrolling", () => {
    const millionItems = new Array<number>(1_000_000);
    for (let i = 0; i < 1_000_000; i++) millionItems[i] = i;
    const items$ = writable<readonly number[]>(millionItems);

    const list = VirtualList<number>({
      items$,
      itemHeight: 28,
      maxPhysicalHeight: 100_000,
      initialHeight: 500,
      overscan: 1,
      smoothScrollDuration: 0,
      renderRow: (s, { item$ }) => s.h("span", derived(item$, String)),
    });

    const unmount = mount(document.body, list);
    flush();

    expect(list.logicalHeight$.value).toBe(28_000_000);
    expect(list.compressed$.value).toBe(true);
    const spacer = list.el.querySelector("[data-embra-list-spacer]") as HTMLElement;
    expect(spacer.style.height).toBe("100000px");

    // Wheel in pixel / line / page modes moves in exact logical pixels!
    const w1 = new WheelEvent("wheel", { deltaY: 28, deltaMode: 0, bubbles: true, cancelable: true });
    list.viewport.dispatchEvent(w1);
    expect(w1.defaultPrevented).toBe(true);
    expect(list.scrollTop$.peek()).toBe(28);

    const w2 = new WheelEvent("wheel", { deltaY: 2, deltaMode: 1, bubbles: true, cancelable: true });
    list.viewport.dispatchEvent(w2);
    expect(list.scrollTop$.peek()).toBe(84);

    const w3 = new WheelEvent("wheel", { deltaY: 1, deltaMode: 2, bubbles: true, cancelable: true });
    list.viewport.dispatchEvent(w3);
    expect(list.scrollTop$.peek()).toBe(584);

    // Jump to row 999,999 -> rendered with small viewport-local translate3d!
    list.reveal(999_999, "bottom");
    flush();
    const lastRow = list.el.querySelector('[data-index="999999"]') as HTMLElement;
    expect(lastRow).not.toBeNull();
    expect(lastRow.textContent).toBe("999999");

    // Shrinking below maxPhysicalHeight cleanly switches back from virtual layer to native flow
    items$.set([0, 1, 2]);
    flush();
    expect(list.compressed$.value).toBe(false);
    expect(list.el.querySelectorAll("[data-embra-list-row]").length).toBe(3);

    unmount();
    items$.dispose();
  });

  it("supports variable heights, updateItemHeight scroll anchoring, multi-templates, single/none selection, and error cleanup", () => {
    const items$ = writable<RowItem[]>([
      { id: "h1", label: "Header", kind: "header", height: 40 },
      { id: "i1", label: "Item 1", kind: "item", height: 24 },
      { id: "i2", label: "Item 2", kind: "item", height: 24 },
      { id: "i3", label: "Item 3", kind: "item", height: 24 },
    ]);

    const onKeyDown = vi.fn((e: KeyboardEvent) => e.key === "x");

    const list = VirtualList<RowItem>({
      items$,
      itemHeight: (it) => it.height ?? 24,
      getTemplateId: (it) => it.kind ?? "item",
      templates: {
        header: (_s, { item$ }) =>
          view((sub) =>
            sub.h(
              "strong",
              derived(item$, (i) => i.label),
            ),
          ),
        item: (s, { item$ }) =>
          s.h(
            "span",
            derived(item$, (i) => i.label),
          ),
      },
      selectionMode: "none",
      shadows: false,
      role: "list",
      scrollMode: "virtual",
      smoothScrollDuration: 100,
      initialHeight: 60,
      overscan: 0,
      getRowAttrs: (it) => ({
        "data-kind": it.kind,
        "data-header": it.label === "Header" ? "yes" : undefined,
      }),
      onKeyDown,
    });

    const unmount = mount(document.body, list);
    flush();

    expect(list.el.getAttribute("role")).toBe("list");
    expect(list.el.querySelector('[data-index="0"]')?.getAttribute("role")).toBe("listitem");
    expect(list.el.querySelector('[data-index="0"]')?.getAttribute("data-header")).toBe("yes");

    // Custom onKeyDown consumes 'x', ArrowDown moves focus without selecting when selectionMode="none"
    list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "x" }));
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    list.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
    expect(list.selectedKeys$.peek().size).toBe(0);

    // SelectionMode="none" ignores clicks for selection
    (list.el.querySelector('[data-index="0"]') as HTMLElement).click();
    expect(list.selectedKeys$.peek().size).toBe(0);

    // Scroll down past row 0, then resize row 0 -> anchors scrollTop by delta (+20)
    list.scrollTo(50, false);
    list.updateItemHeight(-1, 50); // out of bounds
    list.updateItemHeight(0, 40); // unchanged
    list.updateItemHeight(0, 60); // above viewport -> shifts scrollTop from 50 to 70!
    expect(list.scrollTop$.peek()).toBe(70);
    list.updateItemHeight(2, 48); // inside viewport -> does not shift scrollTop
    expect(list.scrollTop$.peek()).toBe(70);

    // Keep same templateId ("header") while removing data-header attribute on the existing row handle
    items$.set([
      { id: "h1", label: "Plain Header", kind: "header", height: 40 },
      { id: "i1", label: "Item 1", kind: "item", height: 40 },
      { id: "i2", label: "Item 2", kind: "item", height: 40 },
      { id: "i3", label: "Item 3", kind: "item", height: 40 },
    ]);
    list.scrollTo(0, false);
    flush();
    expect(list.el.querySelector('[data-index="0"]')?.getAttribute("data-header")).toBeNull();

    // Change templateId of index 0 from header -> item to test template swap
    items$.set([
      { id: "h1", label: "Now Item", kind: "item", height: 30 },
      { id: "i1", label: "Item 1", kind: "item", height: 30 },
      { id: "i2", label: "Item 2", kind: "item", height: 30 },
      { id: "i3", label: "Item 3", kind: "item", height: 30 },
    ]);
    flush();

    // Smooth scroll tick syncs native scrollTop (run 1 intermediate frame so inSmoothScrolling === true)
    let rafCb: FrameRequestCallback | null = null;
    const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      rafCb = cb;
      return 1;
    });
    const cafSpy = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {
      rafCb = null;
    });
    list.scrollTo(40, true);
    const pending = rafCb as FrameRequestCallback | null;
    rafCb = null;
    pending?.(0);
    list.viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 10, bubbles: true, cancelable: true }));
    // Echoed native scroll event matching lastSyncedPhysicalTop is ignored cleanly
    list.viewport.dispatchEvent(new Event("scroll"));
    rafSpy.mockRestore();
    cafSpy.mockRestore();

    // Emptying a virtual-mode list clears canvas cleanly (start === end === 0)
    const savedItems = items$.peek();
    items$.set([]);
    flush();
    expect(list.el.querySelectorAll("[data-embra-list-row]").length).toBe(0);
    items$.set(savedItems);
    flush();

    unmount();

    // Missing template renderer throws cleanly
    expect(() =>
      VirtualList({
        items$,
        itemHeight: 20,
        initialHeight: 100,
        templates: {},
        getTemplateId: () => "missing",
      }),
    ).toThrow(/no renderer found/);

    // Duplicate visible keys throw in __DEV__
    const dupItems$ = writable<RowItem[]>([
      { id: "dup", label: "A" },
      { id: "dup", label: "B" },
    ]);
    expect(() =>
      VirtualList({
        items$: dupItems$,
        itemHeight: 20,
        initialHeight: 100,
        getKey: (it) => it.id,
        renderRow: (s, { item$ }) =>
          s.h(
            "div",
            derived(item$, (i) => i.label),
          ),
      }),
    ).toThrow(/duplicate key/);
    dupItems$.dispose();

    // Throwing renderer cleans up rowScope without leaking
    const leakReport = trackLeaks(() => {
      expect(() =>
        VirtualList({
          items$,
          itemHeight: 20,
          initialHeight: 100,
          renderRow: () => {
            throw new Error("row boom");
          },
        }),
      ).toThrow("row boom");
    });
    expect(leakReport.total).toBe(0);

    // Single selection mode + omitted initialHeight + zero height reveal guard + non-compressed wheel no-op
    const single = VirtualList({
      items$,
      itemHeight: 20,
      renderRow: (s, { item$ }) =>
        s.h(
          "div",
          derived(item$, (i) => i.label),
        ),
    });
    const uSingle = mount(document.body, single);
    single.reveal(0); // vh === 0 no-op
    MockResizeObserver.triggerAll(single.viewport, 200, 100);
    flush();
    (single.el.querySelector('[data-index="0"]') as HTMLElement).click();
    expect(single.selectedKeys$.peek().size).toBe(1);
    // Wheel on uncompressed native mode does not preventDefault
    const nativeWheel = new WheelEvent("wheel", { deltaY: 10, bubbles: true, cancelable: true });
    single.viewport.dispatchEvent(nativeWheel);
    expect(nativeWheel.defaultPrevented).toBe(false);
    // Echoed native scroll event matching lastTop_ is ignored cleanly
    single.scrollTo(20, false);
    single.viewport.dispatchEvent(new Event("scroll"));
    single.scrollTo(0, false);
    uSingle();

    // Synchronous spacer height update lets scrollTo immediately follow items$.set() before flush()
    const growItems$ = writable<RowItem[]>([]);
    const growList = VirtualList({
      items$: growItems$,
      itemHeight: 28,
      initialHeight: 200,
      renderRow: (s, { item$ }) =>
        s.h(
          "div",
          derived(item$, (i) => i.label),
        ),
    });
    const uGrow = mount(document.body, growList);
    flush();
    growItems$.set(Array.from({ length: 100 }, (_, i) => ({ id: `g-${i}`, label: `G ${i}` })));
    const spacer = growList.viewport.querySelector("[data-embra-list-spacer]") as HTMLElement;
    expect(spacer.style.height).toBe("2800px");
    growList.scrollTo(1000, false);
    expect(growList.viewport.scrollTop).toBe(1000);
    // Repeated scrollTo within < 1px skips redundant DOM write
    growList.scrollTo(1000, false);
    uGrow();
    growItems$.dispose();

    items$.dispose();
  });
});
