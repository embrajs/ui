import { type View, type ViewScope, view } from "@embra/dom";
import { derived, type Readable } from "@embra/reactivity";
import {
  type FlatTreeNode,
  type ScrollbarVisibility,
  type TreeFilter,
  type TreeItem,
  type TreeKey,
  TreeModel,
} from "@embra/ui/primitives";
import {
  type RevealAlign,
  VirtualList,
  type VirtualListKey,
  type VirtualListView,
  type VirtualScrollMode,
} from "./virtual-list.view";

/** Reactive row context passed to {@link VirtualTreeProps.renderNode}. */
export interface VirtualTreeRowContext<T> {
  readonly node$: Readable<FlatTreeNode<T>>;
  readonly index$: Readable<number>;
  readonly focused$: Readable<boolean>;
  readonly selected$: Readable<boolean>;
  /** Toggle expand/collapse on the row's current node. */
  readonly toggle: (recursive?: boolean) => void;
}

/** Props for {@link VirtualTree}. */
export interface VirtualTreeProps<T> {
  /** Reactive hierarchical items. */
  readonly items$: Readable<readonly TreeItem<T>[]>;
  /** Fixed pixel height or per-node height estimator. */
  readonly itemHeight: number | ((node: FlatTreeNode<T>, index: number) => number);
  /** Render the interior content of a pooled tree row (twistie + indentation are handled automatically). */
  readonly renderNode: (s: ViewScope, ctx: VirtualTreeRowContext<T>) => Node | View<Node>;
  /** Indentation in pixels per depth level. Defaults to `16`. */
  readonly indent?: number;
  /** Collapse newly discovered collapsible nodes by default. Defaults to `false`. */
  readonly collapseByDefault?: boolean;
  /** Optional reactive filter predicate (`visible` / `hidden` / `recurse` / boolean). */
  readonly filter$?: Readable<TreeFilter<T> | null>;
  /** Selection mode. Defaults to `"single"`. */
  readonly selectionMode?: "none" | "single" | "multiple";
  readonly overscan?: number;
  readonly scrollMode?: VirtualScrollMode;
  readonly smoothScrollDuration?: number;
  readonly maxPhysicalHeight?: number;
  readonly initialHeight?: number;
  readonly scrollbarVisibility?: ScrollbarVisibility;
  readonly scrollbarSize?: number;
  readonly shadows?: boolean;
  readonly ariaLabel?: string;
  readonly className?: string;
  /** Callback when a node is activated (Enter or double-click). */
  readonly onActivate?: (node: FlatTreeNode<T>, event: Event) => void;
  /** Callback when a node's collapsed state changes via user interaction. */
  readonly onToggle?: (node: FlatTreeNode<T>, collapsed: boolean) => void;
}

/** View and controller returned by {@link VirtualTree}. */
export interface VirtualTreeView<T> extends View<HTMLDivElement> {
  readonly model: TreeModel<T>;
  readonly list: VirtualListView;
  readonly focusedIndex$: Readable<number>;
  readonly selectedKeys$: Readable<ReadonlySet<VirtualListKey>>;
  toggle(key: TreeKey, recursive?: boolean): boolean;
  expand(key: TreeKey, recursive?: boolean): boolean;
  collapse(key: TreeKey, recursive?: boolean): boolean;
  expandAll(): void;
  collapseAll(): void;
  /** Expand all ancestors of `key` and scroll it into view. */
  reveal(key: TreeKey, align?: RevealAlign): boolean;
  setFilter(filter: TreeFilter<T> | null): void;
}

/**
 * Virtualized tree view composing {@link TreeModel} with {@link VirtualList}.
 *
 * Implements WAI-ARIA TreeView semantics (`role="tree"`, `role="treeitem"`, `aria-level`,
 * `aria-expanded`, `aria-posinset`, `aria-setsize`) and VS Code-style keyboard navigation
 * (`ArrowRight` expand/enter child, `ArrowLeft` collapse/jump parent, `*` expand siblings).
 */
export function VirtualTree<T>(props: VirtualTreeProps<T>): VirtualTreeView<T> {
  const indent = props.indent ?? 16;

  let modelRef!: TreeModel<T>;
  let listRef!: VirtualListView;

  const v = view(
    (s) => {
      const model = s.use(
        new TreeModel<T>({
          collapseByDefault: props.collapseByDefault,
        }),
      );
      modelRef = model;

      s.use(
        props.items$.subscribe((next) => model.setItems(next), {
          sync: true,
        }),
      );

      if (props.filter$) {
        s.use(
          props.filter$.subscribe((f) => model.setFilter(f), {
            sync: true,
          }),
        );
      }

      const toggleNode = (node: FlatTreeNode<T>, recursive = false) => {
        if (model.toggle(node.key, recursive)) {
          props.onToggle?.(node, model.isCollapsed(node.key));
        }
      };

      const list = s.use(
        VirtualList<FlatTreeNode<T>>({
          items$: model.visibleNodes$,
          itemHeight: props.itemHeight,
          getKey: (node) => node.key,
          selectionMode: props.selectionMode,
          overscan: props.overscan,
          scrollMode: props.scrollMode,
          smoothScrollDuration: props.smoothScrollDuration,
          maxPhysicalHeight: props.maxPhysicalHeight,
          initialHeight: props.initialHeight,
          scrollbarVisibility: props.scrollbarVisibility,
          scrollbarSize: props.scrollbarSize,
          shadows: props.shadows,
          role: "tree",
          rowRole: "treeitem",
          ariaLabel: props.ariaLabel,
          className: props.className ? `embra-tree ${props.className}` : "embra-tree",
          getRowAttrs: (node) => ({
            "aria-level": String(node.depth + 1),
            "aria-expanded": node.collapsible ? (node.collapsed ? "false" : "true") : undefined,
            "aria-setsize": String(node.visibleSiblingCount),
            "aria-posinset": String(node.visibleChildIndex + 1),
            "data-depth": String(node.depth),
            "data-collapsible": node.collapsible ? "true" : "false",
            "data-collapsed": node.collapsible ? (node.collapsed ? "true" : "false") : undefined,
          }),
          onActivate: (node, _index, event) => {
            props.onActivate?.(node, event);
          },
          onKeyDown: (e, focusedIdx) => {
            const visible = model.visibleNodes$.peek();
            if (focusedIdx < 0 || focusedIdx >= visible.length) return false;
            const node = visible[focusedIdx];

            if (e.key === "ArrowRight") {
              e.preventDefault();
              if (node.collapsible && node.collapsed) {
                toggleNode(node, e.altKey);
              } else if (focusedIdx + 1 < visible.length && visible[focusedIdx + 1].depth > node.depth) {
                list.setFocusedIndex(focusedIdx + 1);
                list.reveal(focusedIdx + 1, "auto");
              }
              return true;
            }

            if (e.key === "ArrowLeft") {
              e.preventDefault();
              if (node.collapsible && !node.collapsed) {
                toggleNode(node, e.altKey);
              } else if (node.parentKey !== null) {
                const parentIdx = model.getIndex(node.parentKey);
                list.setFocusedIndex(parentIdx);
                list.reveal(parentIdx, "auto");
              }
              return true;
            }

            if (e.key === "*") {
              e.preventDefault();
              model.expandSiblings(node.key);
              return true;
            }

            if (e.key === " " && node.collapsible) {
              e.preventDefault();
              toggleNode(node, e.altKey);
              return true;
            }

            return false;
          },
          renderRow: (rowScope, ctx) => {
            const twistie = rowScope.h("span", {
              className: "embra-tree-twistie",
              attrs: {
                "aria-hidden": "true",
                "data-embra-tree-twistie": "",
                "data-collapsible": derived(ctx.item$, (n) => (n.collapsible ? "true" : "false")),
                "data-collapsed": derived(ctx.item$, (n) => (n.collapsible && n.collapsed ? "true" : "false")),
              },
              style: {
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: "0",
              },
              on: {
                click: (e) => {
                  const node = ctx.item$.peek();
                  if (!node.collapsible) return;
                  e.stopPropagation();
                  toggleNode(node, e.altKey);
                },
              },
            });

            const content = props.renderNode(rowScope, {
              node$: ctx.item$,
              index$: ctx.index$,
              focused$: ctx.focused$,
              selected$: ctx.selected$,
              toggle: (recursive) => toggleNode(ctx.item$.peek(), recursive),
            });

            return rowScope.h(
              "div",
              {
                className: "embra-tree-row-content",
                attrs: { "data-embra-tree-row-content": "" },
                style: {
                  display: "flex",
                  alignItems: "center",
                  height: "100%",
                  paddingInlineStart: derived(ctx.item$, (n) => `${n.depth * indent}px`),
                },
              },
              twistie,
              content instanceof Node ? content : rowScope.h(content),
            );
          },
        }),
      );
      listRef = list;
      list.el.setAttribute("data-embra-tree", "");
      return list.el;
    },
    { name: "VirtualTree" },
  );

  return {
    el: v.el,
    model: modelRef,
    list: listRef,
    focusedIndex$: listRef.focusedIndex$,
    selectedKeys$: listRef.selectedKeys$,
    toggle(key, recursive) {
      return modelRef.toggle(key, recursive);
    },
    expand(key, recursive) {
      return modelRef.setCollapsed(key, false, recursive);
    },
    collapse(key, recursive) {
      return modelRef.setCollapsed(key, true, recursive);
    },
    expandAll() {
      modelRef.expandAll();
    },
    collapseAll() {
      modelRef.collapseAll();
    },
    reveal(key, align) {
      if (!modelRef.reveal(key)) return false;
      const idx = modelRef.getIndex(key);
      listRef.reveal(idx, align);
      listRef.setFocusedIndex(idx);
      return true;
    },
    setFilter(filter) {
      modelRef.setFilter(filter);
    },
    dispose: v.dispose,
  };
}
