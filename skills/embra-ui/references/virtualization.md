# Virtualization (`VirtualList`, `VirtualTree` & Primitives)

High-throughput virtualization built on `rangeMap`, `templatePool`, `computeScrollCompression`, `scrollable`, and `Scrollbar` (all also exported from `@embra/ui/primitives`).

## `VirtualList`

Renders only visible rows (plus `overscan`, default `4`) using a recycled DOM template pool. Uses native 1:1 scrolling below `maxPhysicalHeight` (`1_000_000` px default) and switches seamlessly to compressed virtual-layer scrolling above it (millions of rows).

### Pooled Row Template Pattern

`renderRow(s, ctx)` runs **once per pooled DOM slot** (not per item). Bind reactive expressions to `ctx.item$`, `ctx.index$`, `ctx.focused$`, and `ctx.selected$` inside the row's long-lived `ViewScope`:

```ts
import { view } from "@embra/dom";
import { derived, writable } from "@embra/reactivity";
import { VirtualList } from "@embra/ui";

interface Row {
  readonly id: string;
  readonly title: string;
}

const items$ = writable<readonly Row[]>([
  { id: "1", title: "Alpha" },
  { id: "2", title: "Beta" },
]);

const list = VirtualList({
  items$,
  itemHeight: 28, // number = O(1) uniform fast path; (item, i) => number = Fenwick tree
  getKey: (item) => item.id,
  selectionMode: "multiple", // "none" | "single" (default) | "multiple"
  ariaLabel: "Results",
  onActivate: (item) => console.log("open", item.id),
  renderRow: (s, { item$, index$ }) =>
    s.h(
      "div",
      { style: { display: "flex", gap: "8px", width: "100%" } },
      s.h(
        "span",
        derived(index$, (i) => `${i + 1}.`),
      ),
      s.h(
        "span",
        derived(item$, (r) => r.title),
      ),
    ),
});
```

- **Heterogeneous rows**: Pass `templates: { header: ..., item: ... }` + `getTemplateId: (item, i) => ...` (with optional `renderRow` fallback) instead of a single `renderRow`.
- **Dynamic row height updates**: Call `list.updateItemHeight(index, measuredHeight)` to update a single row in `O(log N)` while preserving scroll anchor above the viewport.
- **Imperative methods**: `scrollTo(top, smooth?)`, `reveal(index, align?)` (`"auto" | "top" | "center" | "bottom"`), `setFocusedIndex(i)`, `setSelection(keys)`, `indexAt(offset)`, `refresh()`.
- **Parent sizing requirement**: `VirtualList.el` sets `width: 100%; height: 100%` — its parent container must have an explicit constrained height (or pass `initialHeight` in jsdom/SSR).

### `VirtualList` DOM & ARIA Contract

| Element                         | Attributes                                                                                                                                                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root `el` (`.embra-list`)       | `role` (default `"listbox"`), `tabindex="0"`, `aria-activedescendant`, `aria-multiselectable="true"` (when `"multiple"`), `data-embra-list`, `data-compressed`, `data-overflow-top`, `data-overflow-bottom` (`"true" \| "false"`)                                    |
| Viewport / rows / spacer        | `data-embra-list-viewport`, `data-embra-list-rows`, `data-embra-list-spacer` (native mode)                                                                                                                                                                           |
| Row wrapper (`.embra-list-row`) | `role` (default `"option"` for `"listbox"`, `"listitem"` otherwise), `data-embra-list-row`, `data-index`, `data-focused`, `data-selected`, `aria-selected` (unless `selectionMode === "none"`), `aria-posinset`, `aria-setsize`, plus any entries from `getRowAttrs` |

- **Keyboard**: `ArrowUp`/`ArrowDown`, `Home`/`End`, `PageUp`/`PageDown` (with `Shift` range extend in `"multiple"`), `Enter` (`onActivate`), `Space` (toggle selection in `"multiple"`). Intercept via `onKeyDown(e, focusedIndex)` returning `true`.
- **Optional CSS (`@layer embra-ui`)**: `@embra/ui/base.css` (mechanical base) or `@embra/ui/styles.css` (frameless list/row states + full visual system; wrap in `.embra-panel` when outer card chrome is desired).

## `VirtualTree`

Headless virtualized tree composing `treeModel` + `VirtualList`. Imposes **zero** row layout, indentation, or twistie DOM — your `renderRow` or `templates` + `getTemplateId` render whatever row structure fits (IDE file explorer, multi-template sidebar, etc.).

```ts
import { derived, writable } from "@embra/reactivity";
import { VirtualTree } from "@embra/ui";
import type { TreeItem } from "@embra/ui/primitives";

interface FileNode {
  readonly name: string;
  readonly isDir?: boolean;
}

const items$ = writable<readonly TreeItem<FileNode>[]>([
  { key: "src", data: { name: "src", isDir: true }, children: [{ key: "src/index.ts", data: { name: "index.ts" } }] },
]);

const tree = VirtualTree({
  items$,
  itemHeight: 24,
  ariaLabel: "Explorer",
  onActivate: (node) => console.log("open", node.key),
  renderRow: (s, { node$, toggle }) =>
    s.h(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          gap: "4px",
          paddingLeft: derived(node$, (n) => `${n.depth * 14}px`),
        },
        on: {
          click: () => {
            if (node$.peek().collapsible) toggle();
          },
        },
      },
      s.h("span", {
        className: "embra-tree-twistie", // optional helper class from @embra/ui/styles.css
        attrs: {
          "data-collapsible": derived(node$, (n) => String(n.collapsible)),
          "data-collapsed": derived(node$, (n) => String(n.collapsed)),
        },
      }),
      s.h(
        "span",
        derived(node$, (n) => n.data.name),
      ),
    ),
});
```

- **Filtering**: Pass `filter$` (`(data, key) => true | false | "visible" | "hidden" | "recurse"`) or call `tree.setFilter(fn)`. `"recurse"` shows a parent only when a descendant matches and auto-expands matched branches; clearing the filter restores pre-filter collapse states losslessly.
- **Active indent guides & sticky headers (lazy, zero cost when unread)**:
  - `ctx.activeDepth$` (`Readable<number>`) yields the active ancestor depth (`0..node.depth - 1`) when the row belongs to `tree.activeScopeKey$`, or `-1` otherwise.
  - `tree.stickyNodes$` (`Readable<readonly FlatTreeNode<T>[]>`) yields the ancestor chain of the top visible row when `list.scrollTop$ > 0`.
- **Keyboard**: `ArrowRight` (expand, `Alt` recursive, or move to first child), `ArrowLeft` (collapse, `Alt` recursive, or move to parent), `Space` (toggle), `*` (expand all siblings), `Enter` / double-click (`onActivate`).
- **DOM & ARIA**: Root `el` adds `role="tree"` and `data-embra-tree` on top of `VirtualList`'s attributes (`data-overflow-top/bottom`, `data-compressed`). Each `[role="treeitem"]` wrapper sets `aria-level`, `aria-expanded` (collapsible), sibling `aria-posinset` / `aria-setsize`, `data-depth`, `data-collapsible`, and `data-collapsed`.
- **Optional CSS (`@layer embra-ui`)**: `@embra/ui/base.css` (mechanical base) or `@embra/ui/styles.css` (frameless list/row states + optional `.embra-tree-twistie` helper; wrap in `.embra-panel` when outer card chrome is desired).

## Low-Level Primitives (`@embra/ui/primitives`)

- **`rangeMap(paddingTop?)`**: Hybrid `O(1)` uniform / `O(log N)` Fenwick-tree offset map (`reset`, `splice`, `setSize`, `positionAt`, `indexAt`, `range`).
- **`templatePool({ create, maxIdle? })`**: Transactional DOM pool (`transact`, `acquire`, `release`) keeping same-frame recycled nodes connected in DOM.
- **`treeModel({ items?, collapseByDefault?, filter? })`**: Standalone reactive tree flattener (`visibleNodes$`, `toggle`, `expandAll`, `collapseAll`, `expandSiblings`, `reveal`, `isAncestor`, `getAncestors`).
- **`computeScrollCompression` / `logicalToPhysical` / `physicalToLogical`**: Coordinate compression when logical height exceeds `DEFAULT_MAX_PHYSICAL_SIZE` (`1_000_000`).

## Common Mistakes

- `❌` Putting `<button>` as the row root inside `VirtualList` / `VirtualTree` -> `✅` use a non-focusable `<div>` row and wire `onActivate` (focusable row roots break single-Tab `role="listbox"`/`role="tree"` semantics and lose DOM focus when pooled rows scroll out of view). For auxiliary row buttons, add `tabIndex: -1` and `e.stopPropagation()`.
- `❌` Reading `ctx.item$.peek()` directly during `renderRow` without reactive bindings -> `✅` always derive text/attrs/styles from `ctx.item$` / `ctx.node$` because slots are recycled across different items.
- `❌` Passing `scrollMode: "virtual"` by default -> `✅` keep default `"native"` for compositor 1:1 scrolling; compression engages automatically past `maxPhysicalHeight`.
- `❌` Expecting `VirtualTree` to indent rows or draw twisties automatically -> `✅` apply `paddingLeft` from `node.depth` and render your own indicator in `renderRow` / `templates`.
