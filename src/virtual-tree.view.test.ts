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
  it("renders ARIA tree, handles keyboard expand/collapse/siblings, twistie clicks, filtering, and zero leaks", () => {
    const report = trackLeaks(() => {
      const items$ = writable<readonly TreeItem<string>[]>(TREE_DATA);
      const filter$ = writable<TreeFilter<string> | null>(null);
      const onActivate = vi.fn();
      const onToggle = vi.fn();

      const tree = VirtualTree<string>({
        items$,
        itemHeight: 24,
        indent: 16,
        filter$,
        initialHeight: 200,
        ariaLabel: "Explorer",
        className: "my-tree",
        onActivate,
        onToggle,
        renderNode: (_s, { node$, toggle }) =>
          view((sub) =>
            sub.h(
              "span",
              {
                className: "node-label",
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

      const rows = tree.el.querySelectorAll('[role="treeitem"]');
      expect(rows.length).toBe(5);
      expect(rows[0].getAttribute("aria-level")).toBe("1");
      expect(rows[0].getAttribute("aria-expanded")).toBe("true");
      expect(rows[2].getAttribute("aria-level")).toBe("3");
      expect(rows[2].getAttribute("aria-expanded")).toBeNull();
      expect(rows[4].getAttribute("aria-expanded")).toBe("false");

      // Keyboard navigation when nothing focused delegates to VirtualList
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
      expect(tree.focusedIndex$.peek()).toBe(0);

      // ArrowRight on expanded parent moves to first child (index 1: a-1)
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      expect(tree.focusedIndex$.peek()).toBe(1);

      // ArrowLeft on expanded node collapses it
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.model.isCollapsed("a-1")).toBe(true);
      expect(onToggle).toHaveBeenCalledTimes(1);

      // ArrowLeft on collapsed child jumps to parent (index 0: root-a)
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.focusedIndex$.peek()).toBe(0);

      // ArrowLeft on root collapses root-a; another ArrowLeft on collapsed root with no parent is no-op
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.model.isCollapsed("root-a")).toBe(true);
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true }));
      expect(tree.focusedIndex$.peek()).toBe(0);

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
      tree.list.setFocusedIndex(2); // a-2 (since a-1 is still collapsed)
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      expect(tree.focusedIndex$.peek()).toBe(2);

      // Enter activates
      tree.el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
      expect(onActivate).toHaveBeenCalledTimes(1);

      // Twistie clicks (collapsible vs non-collapsible leaf)
      const rootTwistie = tree.el.querySelector('[data-index="0"] [data-embra-tree-twistie]') as HTMLElement;
      rootTwistie.click();
      expect(tree.model.isCollapsed("root-a")).toBe(true);
      const leafTwistie = tree.el.querySelector('[data-index="2"] [data-embra-tree-twistie]') as HTMLElement;
      leafTwistie.click(); // leaf -> no-op

      // Imperative APIs: expand, collapse, toggle, collapseAll, expandAll, reveal, setFilter
      expect(tree.toggle("root-a")).toBe(true);
      expect(tree.collapse("root-a")).toBe(true);
      expect(tree.expand("root-a")).toBe(true);
      tree.collapseAll();
      expect(tree.model.visibleNodes$.peek().length).toBe(2);
      expect(tree.reveal("missing")).toBe(false);
      expect(tree.reveal("a-1-1", "center")).toBe(true);
      expect(tree.focusedIndex$.peek()).toBe(2);

      // RenderNode toggle callback on parent and leaf (no-op on leaf)
      (tree.el.querySelector('[data-index="0"] .node-label') as HTMLElement).dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true }),
      );
      tree.expandAll();
      flush();
      (tree.el.querySelector('[data-index="2"] .node-label') as HTMLElement).dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true }),
      );

      tree.expandAll();
      filter$.set((data) => (data.includes("Beta") ? "visible" : "recurse"));
      flush();
      expect(tree.model.visibleNodes$.peek().map((n) => n.key)).toEqual(["root-b", "b-1"]);
      tree.setFilter(null);
      expect(tree.model.visibleNodes$.peek().length).toBe(6);

      unmount();
      items$.dispose();
      filter$.dispose();
    });
    expect(report.total).toBe(0);
  });

  it("supports plain Node return from renderNode and default className", () => {
    const items$ = writable<readonly TreeItem<string>[]>([{ key: "1", data: "One" }]);
    const tree = VirtualTree<string>({
      items$,
      itemHeight: 24,
      initialHeight: 100,
      renderNode: (s, { node$ }) =>
        s.h(
          "span",
          derived(node$, (n) => n.data),
        ),
    });
    const unmount = mount(document.body, tree);
    flush();
    expect(tree.el.textContent).toBe("One");
    unmount();
    items$.dispose();
  });
});
