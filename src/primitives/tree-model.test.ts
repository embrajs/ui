import { trackLeaks } from "@embra/disposable/debug";
import { flush } from "@embra/reactivity";
import { describe, expect, it } from "vitest";
import { type TreeItem, treeModel } from "./tree-model";

const SAMPLE: TreeItem<string>[] = [
  {
    key: "src",
    data: "src",
    children: [
      {
        key: "src/ui",
        data: "ui",
        children: [
          { key: "src/ui/list.ts", data: "list.ts" },
          { key: "src/ui/tree.ts", data: "tree.ts" },
        ],
      },
      { key: "src/index.ts", data: "index.ts" },
    ],
  },
  {
    key: "docs",
    data: "docs",
    collapsed: true,
    children: [{ key: "docs/readme.md", data: "readme.md" }],
  },
  {
    key: "empty-folder",
    data: "empty-folder",
    collapsible: true,
  },
];

describe("TreeModel", () => {
  it("projects nested trees, toggles/collapses/expands, and preserves state on setItems", () => {
    const report = trackLeaks(() => {
      const model = treeModel<string>({ items: SAMPLE });
      flush();
      expect(
        model.visibleNodes$.value.map((n) => [n.key, n.depth, n.visibleChildIndex, n.visibleSiblingCount]),
      ).toEqual([
        ["src", 0, 0, 3],
        ["src/ui", 1, 0, 2],
        ["src/ui/list.ts", 2, 0, 2],
        ["src/ui/tree.ts", 2, 1, 2],
        ["src/index.ts", 1, 1, 2],
        ["docs", 0, 1, 3],
        ["empty-folder", 0, 2, 3],
      ]);

      expect(model.isCollapsed("docs")).toBe(true);
      expect(model.isCollapsed("missing")).toBe(false);
      expect(model.getParentKey("src/ui/list.ts")).toBe("src/ui");
      expect(model.getParentKey("src")).toBeNull();
      expect(model.getParentKey("missing")).toBeNull();
      expect(model.isAncestor("src", "src/ui/list.ts")).toBe(true);
      expect(model.isAncestor("src/ui", "src/ui/list.ts")).toBe(true);
      expect(model.isAncestor("docs", "src/ui/list.ts")).toBe(false);
      expect(model.isAncestor("src", "missing")).toBe(false);
      expect(model.getAncestors("src/ui/list.ts").map((n) => n.key)).toEqual(["src", "src/ui"]);
      expect(model.getAncestors("src")).toEqual([]);
      expect(model.getAncestors("missing")).toEqual([]);
      expect(model.getIndex("src/index.ts")).toBe(4);
      expect(model.getIndex("docs/readme.md")).toBe(-1);
      expect(model.getNode("src/index.ts")?.data).toBe("index.ts");
      expect(model.getNode("docs/readme.md")).toBeUndefined();

      // Toggle leaf or missing returns false
      expect(model.toggle("src/index.ts")).toBe(false);
      expect(model.toggle("missing")).toBe(false);
      expect(model.setCollapsed("src/index.ts", true)).toBe(false);

      // Collapse recursively
      expect(model.setCollapsed("src", true, true)).toBe(true);
      expect(model.setCollapsed("src", true, true)).toBe(false); // unchanged
      expect(model.isCollapsed("src")).toBe(true);
      expect(model.isCollapsed("src/ui")).toBe(true);
      expect(model.visibleNodes$.peek().map((n) => n.key)).toEqual(["src", "docs", "empty-folder"]);

      // Reveal deeply nested node expands all ancestors
      expect(model.reveal("missing")).toBe(false);
      expect(model.reveal("src/ui/list.ts")).toBe(true);
      expect(model.reveal("src/ui/list.ts")).toBe(true); // already revealed (no change)
      expect(model.getIndex("src/ui/list.ts")).toBe(2);

      // Preserve collapse state when replacing items
      model.setItems(SAMPLE);
      expect(model.isCollapsed("docs")).toBe(true);
      expect(model.isCollapsed("src")).toBe(false);

      // Expand siblings (`*` key)
      expect(model.expandSiblings("missing")).toBe(false);
      expect(model.expandSiblings("src")).toBe(true);
      expect(model.isCollapsed("docs")).toBe(false);
      expect(model.expandSiblings("src")).toBe(false); // already expanded
      expect(model.expandSiblings("src/ui")).toBe(false); // already expanded

      // CollapseAll / ExpandAll
      model.collapseAll();
      model.collapseAll(); // no-op when already collapsed
      expect(model.visibleNodes$.peek().map((n) => n.key)).toEqual(["src", "docs", "empty-folder"]);

      model.expandAll();
      expect(model.visibleNodes$.peek().map((n) => n.key)).toContain("docs/readme.md");

      expect(model.toggle("docs")).toBe(true);
      expect(model.isCollapsed("docs")).toBe(true);

      model.dispose();
    });
    expect(report.total).toBe(0);
  });

  it("supports VS Code visible/hidden/recurse filter semantics and collapseByDefault", () => {
    const model = treeModel<string>({ collapseByDefault: true });
    expect(model.visibleNodes$.peek()).toEqual([]);

    model.setItems(SAMPLE);
    expect(model.isCollapsed("src")).toBe(true);
    // Ancestors of a deeply nested node under collapsed parents only include visible ancestors
    expect(model.getAncestors("src/ui/list.ts").map((n) => n.key)).toEqual(["src"]);

    // Filtering auto-expands collapsed folders to reveal matches without mutating persistent collapse state
    model.setFilter((data, key) => {
      if (key === "docs") return false; // hidden subtree
      if (data === "tree.ts") return true; // visible
      if (key === "empty-folder") return "hidden";
      return "recurse";
    });

    expect(model.visibleNodes$.peek().map((n) => n.key)).toEqual(["src", "src/ui", "src/ui/tree.ts"]);
    expect(model.isCollapsed("src")).toBe(false);
    // Manual collapse during filter works via temporary overlay
    expect(model.toggle("src/ui")).toBe(true);
    expect(model.isCollapsed("src/ui")).toBe(true);
    expect(model.visibleNodes$.peek().map((n) => n.key)).toEqual(["src", "src/ui"]);
    // Descendant of hidden node cannot be revealed
    expect(model.reveal("docs/readme.md")).toBe(false);

    // Filter matching parent ("ui") with 0 visible children marks it non-collapsible during filter
    model.setFilter((data) => (data === "ui" ? "visible" : "recurse"));
    const uiFiltered = model.getNode("src/ui");
    expect(uiFiltered?.collapsible).toBe(false);
    expect(uiFiltered?.hasChildren).toBe(false);
    expect(model.toggle("src/ui")).toBe(false);
    expect(model.setCollapsed("src/ui", true)).toBe(false);

    // Clear filter losslessly restores pre-filter collapsed state (all collapsed by default)
    model.setFilter(null);
    expect(model.isCollapsed("src")).toBe(true);
    expect(model.visibleNodes$.peek().map((n) => n.key)).toEqual(["src", "docs", "empty-folder"]);
    // Unfiltered empty collapsible folder stays collapsible (supports lazy loading)
    expect(model.getNode("empty-folder")?.collapsible).toBe(true);

    // Replacing items drops removed keys cleanly without stale indices
    model.setItems([SAMPLE[0]]);
    expect(model.getIndex("docs")).toBe(-1);
    expect(model.getNode("docs")).toBeUndefined();

    model.setItems(SAMPLE);
    model.expandAll();
    expect(model.visibleNodes$.peek().length).toBe(8);
    model.dispose();
  });
});
