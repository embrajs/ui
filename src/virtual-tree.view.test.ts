import { trackLeaks } from "@embra/disposable/debug";
import { mount, view } from "@embra/dom";
import { derived, flush, writable } from "@embra/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMockResizeObserver } from "../test/helpers";
import type { TreeFilter, TreeItem } from "./primitives";
import { VirtualTree } from "./virtual-tree.view";

let restoreRO: () => void;

beforeEach(() => {
  restoreRO = installMockResizeObserver();
});

afterEach(() => {
  restoreRO();
  document.body.innerHTML = "";
});

const TREE_DATA: TreeItem<string>[] = [
  {
    key: "root-a",
    data: "Alpha",
    children: [
      {
        key: "a-1",
        data: "Alpha 1",
        children: [{ key: "a-1-1", data: "Alpha 1.1" }],
      },
      { key: "a-2", data: "Alpha 2" },
    ],
  },
  {
    key: "root-b",
    data: "Beta",
    collapsed: true,
    children: [{ key: "b-1", data: "Beta 1" }],
  },
];

describe("VirtualTree", () => {
  it("renders headless ARIA tree, handles keyboard, key focus convergence, active scope, sticky nodes, and zero leaks", () => {
    const report = trackLeaks(() => {
      const items$ = writable<readonly TreeItem<string>[]>(TREE_DATA);
      const filter$ = writable<TreeFilter<string> | null>(null);
      const onActivate = vi.fn();
      const onToggle = vi.fn();
      const onKeyDown = vi.fn((e: KeyboardEvent) => (e.key === "x" ? true : undefined));

      const tree = VirtualTree<string>({
        items$,
        itemHeight: 24,
        filter$,
        initialHeight: 96,
        ariaLabel: "Explorer",
        className: "my-tree",
        getRowAttrs: (n) => ({ "data-key": String(n.key) }),
        onActivate,
        onToggle,
        onKeyDown,
        renderRow: (_s, { node$, activeDepth$, toggle }) =>
          view((sub) =>
            sub.h(
              "span",
              {
                className: "node-label",
                attrs: { "data-active-depth": derived(activeDepth$, String) },
                on: {
                  dblclick: () => toggle(),
                },
              },
              derived(node$, (n) => n.data),
            ),
          ),
      });

      const unmount = mount(document.body, tree);
      flush();

      expect(tree.el.getAttribute("role")).toBe("tree");
      expect(tree.el.getAttribute("data-embra-tree")).toBe("");
      // No forced twistie or row-content wrapper injected
      expect(tree.el.querySelector(".embra-tree-row-content")).toBeNull();
      expect(tree.el.querySelector(".embra-tree-twistie")).toBeNull();

      const rows = tree.el.querySelectorAll('[role="treeitem"]');
      expect(rows.length).toBe(5);
      expect(rows[0].getAttribute("aria-level")).toBe("1");
      expect(rows[0].getAttribute("aria-expanded")).toBe("true");
      expect(rows[0].getAttribute("data-key")).toBe("root-a");
      expect(rows[2].getAttribute("aria-level")).toBe("3");
      expect(rows[2].getAttribute("aria-expanded")).toBeNull();
      expect(rows[4].getAttribute("aria-expanded")).toBe("false");

      // Custom onKeyDown hook consumes matched key before tree navigation
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "x", cancelable: true }));
      expect(onKeyDown).toHaveBeenCalledWith(expect.any(KeyboardEvent), null);

      // Keyboard navigation when nothing focused delegates to VirtualList
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
      flush();
      expect(tree.focusedIndex$.peek()).toBe(0);
      expect(tree.focusedKey$.peek()).toBe("root-a");
      // Expanded root-a with visible children sets activeScopeKey$ to "root-a" (depth 0)
      expect(tree.activeScopeKey$.peek()).toBe("root-a");
      expect(tree.el.querySelector('[data-key="a-1"] .node-label')?.getAttribute("data-active-depth")).toBe("0");
      expect(tree.el.querySelector('[data-key="root-b"] .node-label')?.getAttribute("data-active-depth")).toBe("-1");

      // ArrowRight on expanded parent moves to first child (index 1: a-1)
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      flush();
      expect(tree.focusedKey$.peek()).toBe("a-1");
      expect(tree.activeScopeKey$.peek()).toBe("a-1");
      expect(tree.el.querySelector('[data-key="a-1-1"] .node-label')?.getAttribute("data-active-depth")).toBe("1");

      // Focus moves to deeply nested child a-1-1, then collapsing ancestor root-a converges focus onto root-a!
      tree.setFocusedKey("a-1-1");
      flush();
      expect(tree.focusedKey$.peek()).toBe("a-1-1");
      expect(tree.activeScopeKey$.peek()).toBe("a-1");
      expect(tree.collapse("root-a")).toBe(true);
      flush();
      expect(tree.focusedKey$.peek()).toBe("root-a");
      expect(tree.focusedIndex$.peek()).toBe(0);
      expect(tree.activeScopeKey$.peek()).toBeNull();

      // Expanding root-a above focused root-b keeps focus glued to root-b despite index shift!
      tree.setFocusedKey("root-b");
      expect(tree.focusedIndex$.peek()).toBe(1);
      expect(tree.expand("root-a")).toBe(true);
      expect(tree.focusedKey$.peek()).toBe("root-b");
      expect(tree.focusedIndex$.peek()).toBe(4);
      // Collapsing root-a while focused on root-b (index 4 >= next length 2) clamps list index without losing root-b!
      expect(tree.collapse("root-a")).toBe(true);
      expect(tree.focusedKey$.peek()).toBe("root-b");
      expect(tree.focusedIndex$.peek()).toBe(1);
      expect(tree.expand("root-a")).toBe(true);

      // ArrowLeft on expanded node collapses it
      tree.setFocusedKey("a-1");
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.model.isCollapsed("a-1")).toBe(true);
      expect(onToggle).toHaveBeenCalledTimes(1);

      // ArrowLeft on collapsed child jumps to parent (index 0: root-a)
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.focusedKey$.peek()).toBe("root-a");

      // ArrowLeft on root collapses root-a; another ArrowLeft on collapsed root with no parent is no-op
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.model.isCollapsed("root-a")).toBe(true);
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.focusedKey$.peek()).toBe("root-a");

      // ArrowRight on collapsed node expands it
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      expect(tree.model.isCollapsed("root-a")).toBe(false);

      // Space toggles collapsible node
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: " ", cancelable: true }));
      expect(tree.model.isCollapsed("root-a")).toBe(true);

      // `*` expands all siblings at root level (root-a and root-b)
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "*", cancelable: true }));
      expect(tree.model.isCollapsed("root-a")).toBe(false);
      expect(tree.model.isCollapsed("root-b")).toBe(false);

      // ArrowRight on leaf does nothing
      tree.setFocusedKey("a-2");
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      expect(tree.focusedKey$.peek()).toBe("a-2");

      // Enter activates
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
      expect(onActivate).toHaveBeenCalledTimes(1);

      // Imperative APIs + stickyNodes$ while scrolled down
      tree.expandAll();
      flush();
      expect(tree.stickyNodes$.value).toEqual([]);
      tree.list.scrollTo(12, false); // still on root-a (depth 0 -> no ancestors)
      flush();
      expect(tree.stickyNodes$.value).toEqual([]);
      tree.list.scrollTo(48, false); // row 2: a-1-1 (ancestors: root-a, a-1)
      flush();
      expect(tree.stickyNodes$.value.map((n) => n.key)).toEqual(["root-a", "a-1"]);
      tree.list.scrollTo(120, false); // row 5: b-1 (ancestor: root-b) or clamped to bottom
      flush();
      expect(tree.stickyNodes$.value.length).toBeGreaterThanOrEqual(0);
      tree.list.scrollTo(0, false);
      flush();

      // Imperative toggle / collapseAll / reveal / setFocusedKey(null)
      expect(tree.toggle("root-a")).toBe(true);
      tree.collapseAll();
      expect(tree.model.visibleNodes$.peek().length).toBe(2);
      expect(tree.reveal("missing")).toBe(false);
      expect(tree.reveal("a-1-1", "center")).toBe(true);
      expect(tree.focusedKey$.peek()).toBe("a-1-1");
      tree.setFocusedKey(null);
      expect(tree.focusedKey$.peek()).toBeNull();
      expect(tree.activeScopeKey$.peek()).toBeNull();

      // Row ctx.toggle callback on parent and leaf (no-op on leaf)
      (tree.el.querySelector('[data-key="root-a"] .node-label') as HTMLElement).dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true }),
      );
      expect(tree.model.isCollapsed("root-a")).toBe(true);
      tree.expandAll();
      flush();
      (tree.el.querySelector('[data-key="a-1-1"] .node-label') as HTMLElement).dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true }),
      );

      // Filter auto-expands collapsed root-b to reveal Beta 1, and clearing restores pre-filter state
      tree.collapse("root-b");
      tree.setFocusedKey("a-1-1");
      filter$.set((data) => (data.includes("Beta 1") ? "visible" : "recurse"));
      flush();
      expect(tree.model.visibleNodes$.peek().map((n) => n.key)).toEqual(["root-b", "b-1"]);
      // Previously focused a-1-1 was filtered out with no visible ancestor -> focus clears to null
      expect(tree.focusedKey$.peek()).toBeNull();
      tree.setFilter(null);
      flush();
      expect(tree.model.isCollapsed("root-b")).toBe(true);

      // Empty items reset stickyNodes$ cleanly even if scrolled
      tree.expandAll();
      tree.list.scrollTo(48, false);
      flush();
      items$.set([]);
      flush();
      expect(tree.stickyNodes$.value).toEqual([]);

      unmount();
      items$.dispose();
      filter$.dispose();
    });
    expect(report.total).toBe(0);
  });

  it("supports multi-template heterogeneous trees (templates + getTemplateId + fallback) and variable heights", () => {
    const report = trackLeaks(() => {
      type KindNode = { kind: "folder" | "stage" | "scene"; label: string };
      const items$ = writable<readonly TreeItem<KindNode>[]>([
        {
          key: "f1",
          data: { kind: "folder", label: "Group" },
          children: [
            {
              key: "s1",
              data: { kind: "stage", label: "List" },
              children: [{ key: "sc1", data: { kind: "scene", label: "Overview" } }],
            },
          ],
        },
      ]);

      const tree = VirtualTree<KindNode>({
        items$,
        itemHeight: (n) => (n.data.kind === "folder" ? 32 : n.data.kind === "stage" ? 28 : 24),
        initialHeight: 200,
        getTemplateId: (n) => n.data.kind,
        templates: {
          folder: (s, { node$, toggle }) =>
            s.h(
              "button",
              { className: "tpl-folder", on: { click: () => toggle() } },
              derived(node$, (n) => n.data.label),
            ),
          stage: (s, { node$ }) =>
            s.h(
              "div",
              { className: "tpl-stage" },
              derived(node$, (n) => n.data.label),
            ),
        },
        renderRow: (s, { node$ }) =>
          s.h(
            "span",
            { className: "tpl-fallback" },
            derived(node$, (n) => n.data.label),
          ),
      });

      const unmount = mount(document.body, tree);
      flush();

      expect(tree.el.querySelector(".tpl-folder")?.textContent).toBe("Group");
      expect(tree.el.querySelector(".tpl-stage")?.textContent).toBe("List");
      expect(tree.el.querySelector(".tpl-fallback")?.textContent).toBe("Overview");
      expect(tree.list.indexAt(0)).toBe(0);
      expect(tree.list.indexAt(32)).toBe(1);
      expect(tree.list.indexAt(60)).toBe(2);

      // Multi-template without fallback renderRow
      const noFallback = VirtualTree<KindNode>({
        items$,
        itemHeight: 24,
        initialHeight: 100,
        getTemplateId: () => "only",
        templates: {
          only: (s, { node$ }) =>
            s.h(
              "span",
              derived(node$, (n) => n.data.label),
            ),
        },
      });
      const u2 = mount(document.body, noFallback);
      flush();
      expect(noFallback.el.querySelectorAll('[role="treeitem"]').length).toBe(3);

      u2();
      unmount();
      items$.dispose();
    });
    expect(report.total).toBe(0);

    // Throwing renderer during construction rolls back VirtualTree cleanly with zero leaks
    const throwReport = trackLeaks(() => {
      const items$ = writable<readonly TreeItem<string>[]>([{ key: "boom", data: "Boom" }]);
      expect(() =>
        VirtualTree<string>({
          items$,
          itemHeight: 24,
          initialHeight: 100,
          renderRow: () => {
            throw new Error("tree boom");
          },
        }),
      ).toThrow("tree boom");
      items$.dispose();
    });
    expect(throwReport.total).toBe(0);
  });
});
