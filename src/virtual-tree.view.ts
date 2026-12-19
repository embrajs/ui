import { type View, type ViewScope, viewScope } from "@embra/dom";
import { batch, derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import {
  type FlatTreeNode,
  type ScrollbarVisibility,
  type TreeFilter,
  type TreeItem,
  type TreeKey,
  type TreeModel,
  treeModel,
} from "@embra/ui/primitives";
import { boolStr, cx } from "./shared";
import {
  type RevealAlign,
  VirtualList,
  type VirtualListKey,
  type VirtualRowRenderer,
  type VirtualScrollMode,
} from "./virtual-list.view";

/** Reactive row context passed to {@link VirtualTree} row renderers. */
export interface VirtualTreeRowContext<T> {
  /** Reactive projected {@link FlatTreeNode} currently assigned to this pooled row slot. */
  readonly node$: Readable<FlatTreeNode<T>>;
  /** Reactive zero-based flat row index among currently visible nodes. */
  readonly index$: Readable<number>;
  /** Reactive focus state for this row. */
  readonly focused$: Readable<boolean>;
  /** Reactive selection state for this row. */
  readonly selected$: Readable<boolean>;
  /**
   * Active ancestor depth (`0..node.depth - 1`) when this row lies inside {@link VirtualTree.activeScopeKey$},
   * or `-1` otherwise. Lazy — zero runtime cost when unread.
   */
  readonly activeDepth$: Readable<number>;
  /** Toggle expand/collapse on the row's current node (safe across template pool reuse). */
  readonly toggle: (recursive?: boolean) => void;
}

/** Renderer function constructing a reusable tree row template inside its long-lived {@link ViewScope}. */
export type VirtualTreeRowRenderer<T> = (s: ViewScope, ctx: VirtualTreeRowContext<T>) => Node | View<Node>;

/** Props for {@link VirtualTree}. */
export type VirtualTreeProps<T> = {
  /** Reactive hierarchical items. */
  readonly items$: Readable<readonly TreeItem<T>[]>;
  /** Fixed pixel height (O(1) uniform path) or per-node height estimator. */
  readonly itemHeight: number | ((node: FlatTreeNode<T>, index: number) => number);
  /** Collapse newly discovered collapsible nodes by default. Defaults to `false`. */
  readonly collapseByDefault?: boolean;
  /** Optional reactive filter predicate (`visible` / `hidden` / `recurse` / boolean). */
  readonly filter$?: Readable<TreeFilter<T> | null>;
  /** Selection mode. Defaults to `"single"`. */
  readonly selectionMode?: "none" | "single" | "multiple";
  /** Number of extra rows rendered above and below the viewport. Defaults to `4`. */
  readonly overscan?: number;
  /** Leading padding inside the scroll space in pixels. Defaults to `0`. */
  readonly paddingTop?: number;
  /** Trailing padding inside the scroll space in pixels. Defaults to `0`. */
  readonly paddingBottom?: number;
  /** Scrolling engine strategy forwarded to the underlying {@link VirtualList}. Defaults to `"native"`. */
  readonly scrollMode?: VirtualScrollMode;
  /** Smooth scroll duration (ms) used by virtual/compressed scrolling. Defaults to `0`. */
  readonly smoothScrollDuration?: number;
  /** Maximum physical DOM spacer height in pixels before compression engages. Defaults to `1_000_000`. */
  readonly maxPhysicalHeight?: number;
  /** Maximum idle pooled rows retained per template ID. Defaults to `16`. */
  readonly maxIdleTemplates?: number;
  /** Initial viewport height before `ResizeObserver` reports (useful in SSR/jsdom). Defaults to `0`. */
  readonly initialHeight?: number;
  /** Overlay scrollbar visibility mode. Defaults to `"auto"`. */
  readonly scrollbarVisibility?: ScrollbarVisibility;
  /** Overlay scrollbar thickness in pixels. Defaults to `10`. */
  readonly scrollbarSize?: number;
  /** Delay in milliseconds before auto-hiding the scrollbar after scrolling stops. Defaults to `800`. */
  readonly autoHideDelay?: number;
  /** Accessible label (`aria-label`) applied to the `[role="tree"]` container. */
  readonly ariaLabel?: string;
  /** Extra CSS class name(s) appended to `.embra-list.embra-tree` on the root element. */
  readonly className?: string;
  /** Optional extra ARIA/data attributes merged onto each `[role="treeitem"]` wrapper. */
  readonly getRowAttrs?: (
    node: FlatTreeNode<T>,
    index: number,
    total: number,
  ) => Readonly<Record<string, string | undefined>>;
  /** Callback when a node is activated (Enter or double-click). */
  readonly onActivate?: (node: FlatTreeNode<T>, event: Event) => void;
  /** Callback when a node's collapsed state changes via user interaction. */
  readonly onToggle?: (node: FlatTreeNode<T>, collapsed: boolean) => void;
  /** Optional keydown hook invoked before default tree navigation; return `true` to consume the event. */
  readonly onKeyDown?: (event: KeyboardEvent, focusedNode: FlatTreeNode<T> | null) => boolean | undefined;
} & (
  | {
      /** Row template renderer for single-template trees. */
      readonly renderRow: VirtualTreeRowRenderer<T>;
      readonly templates?: never;
      readonly getTemplateId?: never;
    }
  | {
      /** Multi-template renderer map keyed by `getTemplateId(node, index)` (e.g. heterogeneous sidebar trees). */
      readonly templates: Readonly<Record<string, VirtualTreeRowRenderer<T>>>;
      /** Resolve template ID per visible node when using `templates`. */
      readonly getTemplateId: (node: FlatTreeNode<T>, index: number) => string;
      /** Optional fallback renderer when `getTemplateId` returns an unmapped key. */
      readonly renderRow?: VirtualTreeRowRenderer<T>;
    }
);

/**
 * Headless virtualized tree view and controller.
 *
 * Root `el` exposes `role="tree"`, `data-embra-tree`, plus {@link VirtualList}'s `data-embra-list`,
 * `data-compressed`, `data-overflow-top`, and `data-overflow-bottom`. Each `[role="treeitem"]`
 * row wrapper exposes `aria-level`, `aria-expanded` (collapsible nodes), sibling `aria-posinset` /
 * `aria-setsize`, `data-depth`, `data-collapsible`, and `data-collapsed` alongside list row state.
 */
export interface VirtualTree<T> extends View<HTMLDivElement> {
  /** Underlying reactive {@link TreeModel} projecting visible flat rows. */
  readonly model: TreeModel<T>;
  /** Underlying {@link VirtualList} managing virtualization, scroll, focus, and selection. */
  readonly list: VirtualList;
  /** Reactive focused flat row index (`-1` when unfocused). */
  readonly focusedIndex$: Readable<number>;
  /** Reactive key of the currently focused visible node, or `null` when unfocused. */
  readonly focusedKey$: Readable<TreeKey | null>;
  /** Reactive set of currently selected node keys. */
  readonly selectedKeys$: Readable<ReadonlySet<VirtualListKey>>;
  /**
   * Key of the currently active container scope (the focused node itself when expanded with
   * visible children, otherwise its `parentKey`), or `null` when unfocused / at root.
   */
  readonly activeScopeKey$: Readable<TreeKey | null>;
  /**
   * Lazy ancestor chain of the top visible row when scrolled past `0` (for sticky scroll headers).
   * Zero runtime cost when unread.
   */
  readonly stickyNodes$: Readable<readonly FlatTreeNode<T>[]>;
  /** Toggle collapsed state for `key` (optionally recursively). Returns `true` if state changed. */
  toggle(key: TreeKey, recursive?: boolean): boolean;
  /** Expand `key` (optionally recursively). Returns `true` if state changed. */
  expand(key: TreeKey, recursive?: boolean): boolean;
  /** Collapse `key` (optionally recursively). Returns `true` if state changed. */
  collapse(key: TreeKey, recursive?: boolean): boolean;
  /** Expand all collapsible nodes in the tree. */
  expandAll(): void;
  /** Collapse all collapsible nodes in the tree. */
  collapseAll(): void;
  /** Move keyboard focus to `key` (`null` or hidden key clears focus). */
  setFocusedKey(key: TreeKey | null): void;
  /** Expand all ancestors of `key`, scroll it into view, and focus it. */
  reveal(key: TreeKey, align?: RevealAlign): boolean;
  /** Set or clear the tree visibility filter directly on {@link model}. */
  setFilter(filter: TreeFilter<T> | null): void;
}

const EMPTY_NODES: readonly never[] = [];

function nodesEqual<T>(a: readonly FlatTreeNode<T>[], b: readonly FlatTreeNode<T>[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

class VirtualTreeImpl<T> implements VirtualTree<T> {
  readonly el: HTMLDivElement;
  readonly model: TreeModel<T>;
  readonly list: VirtualList;
  readonly focusedIndex$: Readable<number>;
  readonly focusedKey$: Owned<Writable<TreeKey | null>>;
  readonly selectedKeys$: Readable<ReadonlySet<VirtualListKey>>;
  readonly activeScopeKey$: Owned<Readable<TreeKey | null>>;
  readonly stickyNodes$: Owned<Readable<readonly FlatTreeNode<T>[]>>;

  readonly scope_ = viewScope();
  readonly selectionMode_: "none" | "single" | "multiple";
  readonly onToggle_: ((node: FlatTreeNode<T>, collapsed: boolean) => void) | undefined;
  reconciled_: readonly FlatTreeNode<T>[];

  constructor(props: VirtualTreeProps<T>) {
    const s = this.scope_;
    this.selectionMode_ = props.selectionMode ?? "single";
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

    this.reconciled_ = this.model.visibleNodes$.peek();
    this.focusedKey$ = s.use(writable<TreeKey | null>(null));

    this.activeScopeKey$ = s.use(
      derived([this.focusedKey$, this.model.visibleNodes$], (key) => {
        const node = key !== null ? this.model.getNode(key) : undefined;
        if (!node) return null;
        return node.collapsible && !node.collapsed && node.hasChildren ? node.key : node.parentKey;
      }),
    );

    const wrap = (renderer: VirtualTreeRowRenderer<T>): VirtualRowRenderer<FlatTreeNode<T>> => {
      return (rowScope, ctx) => {
        const activeDepth$ = derived([ctx.item$, ctx.index$, this.activeScopeKey$], (node, idx, scopeKey) => {
          if (idx < 0 || scopeKey === null || !this.model.isAncestor(scopeKey, node.key)) return -1;
          return (this.model.getNode(scopeKey) as FlatTreeNode<T>).depth;
        });
        return renderer(rowScope, {
          node$: ctx.item$,
          index$: ctx.index$,
          focused$: ctx.focused$,
          selected$: ctx.selected$,
          activeDepth$,
          toggle: (recursive) => this.toggleNode_(ctx.item$.peek(), recursive),
        });
      };
    };

    let rendererProps:
      | {
          readonly templates: Readonly<Record<string, VirtualRowRenderer<FlatTreeNode<T>>>>;
          readonly getTemplateId: (node: FlatTreeNode<T>, index: number) => string;
          readonly renderRow?: VirtualRowRenderer<FlatTreeNode<T>>;
        }
      | { readonly renderRow: VirtualRowRenderer<FlatTreeNode<T>> };
    if (props.templates) {
      const wrapped: Record<string, VirtualRowRenderer<FlatTreeNode<T>>> = Object.create(null);
      for (const id in props.templates) {
        wrapped[id] = wrap(props.templates[id]);
      }
      rendererProps = {
        templates: wrapped,
        getTemplateId: props.getTemplateId,
        renderRow: props.renderRow ? wrap(props.renderRow) : undefined,
      };
    } else {
      rendererProps = { renderRow: wrap(props.renderRow) };
    }

    try {
      this.list = s.use(
        VirtualList<FlatTreeNode<T>>({
          items$: this.model.visibleNodes$,
          itemHeight: props.itemHeight,
          getKey: (node) => node.key,
          selectionMode: props.selectionMode,
          overscan: props.overscan,
          paddingTop: props.paddingTop,
          paddingBottom: props.paddingBottom,
          scrollMode: props.scrollMode,
          smoothScrollDuration: props.smoothScrollDuration,
          maxPhysicalHeight: props.maxPhysicalHeight,
          maxIdleTemplates: props.maxIdleTemplates,
          initialHeight: props.initialHeight,
          scrollbarVisibility: props.scrollbarVisibility,
          scrollbarSize: props.scrollbarSize,
          autoHideDelay: props.autoHideDelay,
          role: "tree",
          rowRole: "treeitem",
          ariaLabel: props.ariaLabel,
          className: cx("embra-tree", props.className),
          getRowAttrs: (node, index, total) => {
            const base: Record<string, string | undefined> = {
              "aria-level": String(node.depth + 1),
              "aria-expanded": node.collapsible ? boolStr(!node.collapsed) : undefined,
              "aria-setsize": String(node.visibleSiblingCount),
              "aria-posinset": String(node.visibleChildIndex + 1),
              "data-depth": String(node.depth),
              "data-collapsible": boolStr(node.collapsible),
              "data-collapsed": node.collapsible ? boolStr(node.collapsed) : undefined,
            };
            return props.getRowAttrs ? Object.assign(base, props.getRowAttrs(node, index, total)) : base;
          },
          onActivate: (node, _index, event) => {
            props.onActivate?.(node, event);
          },
          onKeyDown: (e, focusedIdx) => {
            const visible = this.model.visibleNodes$.peek();
            const node = focusedIdx >= 0 && focusedIdx < visible.length ? visible[focusedIdx] : null;
            if (props.onKeyDown?.(e, node)) return true;
            if (!node) return false;

            if (e.key === "ArrowRight") {
              e.preventDefault();
              if (node.collapsible && node.collapsed) {
                this.toggleNode_(node, e.altKey);
              } else if (focusedIdx + 1 < visible.length && visible[focusedIdx + 1].depth > node.depth) {
                this.focusNode_(visible[focusedIdx + 1], focusedIdx + 1);
              }
              return true;
            }

            if (e.key === "ArrowLeft") {
              e.preventDefault();
              if (node.collapsible && !node.collapsed) {
                this.toggleNode_(node, e.altKey);
              } else if (node.parentKey !== null) {
                const parentIdx = this.model.getIndex(node.parentKey);
                this.focusNode_(visible[parentIdx], parentIdx);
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
          ...rendererProps,
        }),
      );
    } catch (err) {
      this.dispose();
      throw err;
    }

    // Track focusedKey$ from list focus changes (ignore stale indices while visibleNodes$ awaits reconciliation)
    s.use(
      this.list.focusedIndex$.subscribe(
        (idx) => {
          const nodes = this.model.visibleNodes$.peek();
          if (nodes !== this.reconciled_) return;
          this.focusedKey$.set(idx >= 0 && idx < nodes.length ? nodes[idx].key : null);
        },
        { sync: true, immediate: false },
      ),
    );

    // Reconcile focus after visibleNodes$ changes: stay on same key or converge onto nearest visible ancestor
    s.use(
      this.model.visibleNodes$.subscribe(
        (nodes) => {
          this.reconciled_ = nodes;
          let cur = this.focusedKey$.peek();
          let nextIdx = -1;
          while (cur !== null) {
            nextIdx = this.model.getIndex(cur);
            if (nextIdx >= 0) break;
            cur = this.model.getParentKey(cur);
          }
          this.focusedKey$.set(nextIdx >= 0 ? cur : null);
          this.list.setFocusedIndex(nextIdx);
        },
        { sync: true, immediate: false },
      ),
    );

    const topIdx$ = s.use(
      derived([this.list.scrollTop$, this.model.visibleNodes$, this.list.logicalHeight$], (st) =>
        st > 0 ? this.list.indexAt(st) : -1,
      ),
    );
    this.stickyNodes$ = s.use(
      derived(
        [topIdx$, this.model.visibleNodes$],
        (idx, nodes) => {
          if (idx < 0 || idx >= nodes.length) return EMPTY_NODES;
          const ancestors = this.model.getAncestors(nodes[idx].key);
          return ancestors.length > 0 ? ancestors : EMPTY_NODES;
        },
        { equal: nodesEqual },
      ),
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

  setFocusedKey(key: TreeKey | null): void {
    const idx = key === null ? -1 : this.model.getIndex(key);
    batch(() => {
      this.focusedKey$.set(idx >= 0 ? key : null);
      this.list.setFocusedIndex(idx);
    });
  }

  reveal(key: TreeKey, align?: RevealAlign): boolean {
    if (!this.model.reveal(key)) return false;
    const idx = this.model.getIndex(key);
    this.list.reveal(idx, align);
    batch(() => {
      this.focusedKey$.set(key);
      this.list.setFocusedIndex(idx);
    });
    return true;
  }

  setFilter(filter: TreeFilter<T> | null): void {
    this.model.setFilter(filter);
  }

  dispose(): void {
    this.scope_.dispose();
  }

  focusNode_(node: FlatTreeNode<T>, index: number): void {
    batch(() => {
      this.focusedKey$.set(node.key);
      this.list.setFocusedIndex(index);
      if (this.selectionMode_ !== "none") {
        this.list.setSelection([node.key]);
      }
    });
    this.list.reveal(index, "auto");
  }

  toggleNode_(node: FlatTreeNode<T>, recursive = false): void {
    if (this.model.toggle(node.key, recursive)) {
      this.onToggle_?.(node, this.model.isCollapsed(node.key));
    }
  }
}

/**
 * Headless virtualized tree view composing {@link TreeModel} with {@link VirtualList}.
 *
 * Implements WAI-ARIA TreeView semantics (`role="tree"`, `role="treeitem"`, `aria-level`,
 * `aria-expanded`, sibling `aria-posinset` / `aria-setsize`), VS Code-style keyboard navigation
 * (`ArrowRight`/`ArrowLeft` with `Alt` recursive toggle, `Space`, `*`), key-based focus
 * preservation across collapse/expand/filter, active scope tracking, and lazy sticky ancestor
 * paths — without imposing any row layout or visual chrome.
 *
 * DOM attributes: root `el` sets `data-embra-tree` alongside {@link VirtualList}'s `data-embra-list`,
 * `data-compressed`, `data-overflow-top`, and `data-overflow-bottom`. Each row wrapper sets
 * `data-depth`, `data-collapsible`, and `data-collapsed` (when collapsible) plus `VirtualList`'s
 * `data-index`, `data-focused`, `data-selected`, and `aria-selected`.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (mechanical base) or
 * `@embra/ui/styles.css` (frameless list/row states + optional `.embra-tree-twistie` helper;
 * wrap in `.embra-panel` when you want outer card chrome).
 */
export function VirtualTree<T>(props: VirtualTreeProps<T>): VirtualTree<T> {
  return new VirtualTreeImpl(props);
}
