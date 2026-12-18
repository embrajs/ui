import { isView, type View, type ViewScope, viewScope } from "@embra/dom";
import { derived, type Readable } from "@embra/reactivity";
import {
  type FlatTreeNode,
  type ScrollbarVisibility,
  type TreeFilter,
  type TreeItem,
  type TreeKey,
  type TreeModel,
  treeModel,
} from "@embra/ui/primitives";
import { type RevealAlign, VirtualList, type VirtualListKey, type VirtualScrollMode } from "./virtual-list.view";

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

/** Virtualized tree view and controller. */
export interface VirtualTree<T> extends View<HTMLDivElement> {
  readonly model: TreeModel<T>;
  readonly list: VirtualList;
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

class VirtualTreeImpl<T> implements VirtualTree<T> {
  readonly el: HTMLDivElement;
  readonly model: TreeModel<T>;
  readonly list: VirtualList;
  readonly focusedIndex$: Readable<number>;
  readonly selectedKeys$: Readable<ReadonlySet<VirtualListKey>>;

  readonly scope_ = viewScope({ name: "VirtualTree" });
  readonly onToggle_: ((node: FlatTreeNode<T>, collapsed: boolean) => void) | undefined;

  constructor(props: VirtualTreeProps<T>) {
    const s = this.scope_;
    const indent = props.indent ?? 16;
    this.onToggle_ = props.onToggle;

    this.model = s.use(
      treeModel<T>({
        collapseByDefault: props.collapseByDefault,
      }),
    );

    s.use(
      props.items$.subscribe((next) => this.model.setItems(next), {
        sync: true,
      }),
    );

    if (props.filter$) {
      s.use(
        props.filter$.subscribe((f) => this.model.setFilter(f), {
          sync: true,
        }),
      );
    }

    this.list = s.use(
      VirtualList<FlatTreeNode<T>>({
        items$: this.model.visibleNodes$,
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
          const visible = this.model.visibleNodes$.peek();
          if (focusedIdx < 0 || focusedIdx >= visible.length) return false;
          const node = visible[focusedIdx];

          if (e.key === "ArrowRight") {
            e.preventDefault();
            if (node.collapsible && node.collapsed) {
              this.toggleNode_(node, e.altKey);
            } else if (focusedIdx + 1 < visible.length && visible[focusedIdx + 1].depth > node.depth) {
              this.list.setFocusedIndex(focusedIdx + 1);
              this.list.reveal(focusedIdx + 1, "auto");
            }
            return true;
          }

          if (e.key === "ArrowLeft") {
            e.preventDefault();
            if (node.collapsible && !node.collapsed) {
              this.toggleNode_(node, e.altKey);
            } else if (node.parentKey !== null) {
              const parentIdx = this.model.getIndex(node.parentKey);
              this.list.setFocusedIndex(parentIdx);
              this.list.reveal(parentIdx, "auto");
            }
            return true;
          }

          if (e.key === "*") {
            e.preventDefault();
            this.model.expandSiblings(node.key);
            return true;
          }

          if (e.key === " " && node.collapsible) {
            e.preventDefault();
            this.toggleNode_(node, e.altKey);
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
                this.toggleNode_(node, e.altKey);
              },
            },
          });

          const content = props.renderNode(rowScope, {
            node$: ctx.item$,
            index$: ctx.index$,
            focused$: ctx.focused$,
            selected$: ctx.selected$,
            toggle: (recursive) => this.toggleNode_(ctx.item$.peek(), recursive),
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
            isView(content) ? rowScope.h(content) : content,
          );
        },
      }),
    );

    this.el = this.list.el;
    this.el.setAttribute("data-embra-tree", "");
    this.focusedIndex$ = this.list.focusedIndex$;
    this.selectedKeys$ = this.list.selectedKeys$;
  }

  toggle(key: TreeKey, recursive?: boolean): boolean {
    return this.model.toggle(key, recursive);
  }

  expand(key: TreeKey, recursive?: boolean): boolean {
    return this.model.setCollapsed(key, false, recursive);
  }

  collapse(key: TreeKey, recursive?: boolean): boolean {
    return this.model.setCollapsed(key, true, recursive);
  }

  expandAll(): void {
    this.model.expandAll();
  }

  collapseAll(): void {
    this.model.collapseAll();
  }

  reveal(key: TreeKey, align?: RevealAlign): boolean {
    if (!this.model.reveal(key)) return false;
    const idx = this.model.getIndex(key);
    this.list.reveal(idx, align);
    this.list.setFocusedIndex(idx);
    return true;
  }

  setFilter(filter: TreeFilter<T> | null): void {
    this.model.setFilter(filter);
  }

  dispose(): void {
    this.scope_.dispose();
  }

  toggleNode_(node: FlatTreeNode<T>, recursive = false): void {
    if (this.model.toggle(node.key, recursive)) {
      this.onToggle_?.(node, this.model.isCollapsed(node.key));
    }
  }
}

/**
 * Virtualized tree view composing {@link TreeModel} with {@link VirtualList}.
 *
 * Implements WAI-ARIA TreeView semantics (`role="tree"`, `role="treeitem"`, `aria-level`,
 * `aria-expanded`, `aria-posinset`, `aria-setsize`) and VS Code-style keyboard navigation
 * (`ArrowRight` expand/enter child, `ArrowLeft` collapse/jump parent, `*` expand siblings).
 */
export function VirtualTree<T>(props: VirtualTreeProps<T>): VirtualTree<T> {
  return new VirtualTreeImpl(props);
}
