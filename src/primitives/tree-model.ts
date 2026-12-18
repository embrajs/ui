import { type IDisposable, scope } from "@embra/disposable";
import { type Owned, type Readable, type Writable, writable } from "@embra/reactivity";

/** Key identifying a tree node. */
export type TreeKey = string | number;

/** Hierarchical input node for {@link TreeModel}. */
export interface TreeItem<T> {
  readonly key: TreeKey;
  readonly data: T;
  readonly children?: readonly TreeItem<T>[];
  readonly collapsible?: boolean;
  readonly collapsed?: boolean;
}

/**
 * Filter outcome matching VS Code's tree filter semantics:
 * - `"visible"` / `true`: node is visible (and reveals ancestors)
 * - `"hidden"` / `false`: node and subtree are hidden
 * - `"recurse"`: node is visible only if at least one descendant is visible
 */
export type TreeFilterResult = boolean | "visible" | "hidden" | "recurse";

/** Predicate filtering tree nodes. */
export type TreeFilter<T> = (data: T, key: TreeKey) => TreeFilterResult;

/** Projected visible row produced by {@link TreeModel}. */
export interface FlatTreeNode<T> {
  readonly key: TreeKey;
  readonly data: T;
  /** Zero-based nesting depth (`aria-level = depth + 1`). */
  readonly depth: number;
  readonly parentKey: TreeKey | null;
  readonly collapsible: boolean;
  readonly collapsed: boolean;
  /** Zero-based index among visible siblings (`aria-posinset = visibleChildIndex + 1`). */
  readonly visibleChildIndex: number;
  /** Count of visible siblings (`aria-setsize`). */
  readonly visibleSiblingCount: number;
  readonly hasChildren: boolean;
}

/** Options for {@link treeModel}. */
export interface TreeModelOptions<T> {
  readonly items?: readonly TreeItem<T>[];
  readonly collapseByDefault?: boolean;
  readonly filter?: TreeFilter<T> | null;
}

/**
 * Headless reactive tree model projecting nested {@link TreeItem} hierarchies into
 * flat visible rows (`visibleNodes$`) with expand/collapse persistence and recursive filtering.
 */
export interface TreeModel<T> extends IDisposable {
  /** Reactive list of currently visible, revealed tree rows in display order. */
  readonly visibleNodes$: Readable<readonly FlatTreeNode<T>[]>;
  /** Replace the tree items while preserving existing collapse states by key. */
  setItems(items: readonly TreeItem<T>[]): void;
  /** Update or clear the visibility filter and recompute visible rows. */
  setFilter(filter: TreeFilter<T> | null): void;
  /** Return whether the node for `key` is currently collapsed. */
  isCollapsed(key: TreeKey): boolean;
  /** Set collapsed state on `key` (optionally recursively). Returns `true` if any state changed. */
  setCollapsed(key: TreeKey, collapsed: boolean, recursive?: boolean): boolean;
  /** Toggle collapsed state on `key`. Returns `true` if state changed. */
  toggle(key: TreeKey, recursive?: boolean): boolean;
  /** Expand all collapsible nodes in the tree. */
  expandAll(): void;
  /** Collapse all collapsible nodes in the tree. */
  collapseAll(): void;
  /** Expand all collapsible siblings at the same level as `key` (WAI-ARIA `*` key). */
  expandSiblings(key: TreeKey): boolean;
  /** Expand all ancestors of `key` so it becomes visible. Returns `true` if node exists and is visible. */
  reveal(key: TreeKey): boolean;
  /** Return the parent key of `key`, or `null` for root/unknown keys. */
  getParentKey(key: TreeKey): TreeKey | null;
  /** Return the current flat row index of `key`, or `-1` if not currently revealed. */
  getIndex(key: TreeKey): number;
  /** Return the flat projected node for `key` if currently revealed. */
  getNode(key: TreeKey): FlatTreeNode<T> | undefined;
}

interface InternalNode<T> {
  readonly key: TreeKey;
  readonly data: T;
  readonly depth: number;
  readonly parent: InternalNode<T> | null;
  readonly children: InternalNode<T>[];
  readonly collapsible: boolean;
  collapsed: boolean;
  visible: boolean;
}

function resolveFilterResult(result: TreeFilterResult): "visible" | "hidden" | "recurse" {
  if (result === true) return "visible";
  if (result === false) return "hidden";
  return result;
}

class TreeModelImpl<T> implements TreeModel<T> {
  readonly visibleNodes$: Owned<Writable<readonly FlatTreeNode<T>[]>>;

  readonly scope_ = scope({ name: "TreeModel" });
  readonly collapseByDefault_: boolean;
  readonly collapsedState_ = new Map<TreeKey, boolean>();
  readonly nodeByKey_ = new Map<TreeKey, InternalNode<T>>();
  readonly flatIndexByKey_ = new Map<TreeKey, number>();
  roots_: InternalNode<T>[] = [];
  filter_: TreeFilter<T> | null;

  constructor(options?: TreeModelOptions<T>) {
    this.visibleNodes$ = this.scope_.use(writable<readonly FlatTreeNode<T>[]>([]));
    this.collapseByDefault_ = options?.collapseByDefault ?? false;
    this.filter_ = options?.filter ?? null;
    if (options?.items) {
      this.setItems(options.items);
    }
  }

  setItems(items: readonly TreeItem<T>[]): void {
    const prevCollapsed = new Map(this.collapsedState_);
    this.collapsedState_.clear();
    this.nodeByKey_.clear();

    const build = (list: readonly TreeItem<T>[], parent: InternalNode<T> | null, depth: number): InternalNode<T>[] => {
      const nodes: InternalNode<T>[] = [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const hasChildren = Boolean(item.children && item.children.length > 0);
        const collapsible = item.collapsible ?? hasChildren;
        const saved = prevCollapsed.get(item.key);
        const collapsed = collapsible ? (saved ?? item.collapsed ?? this.collapseByDefault_) : false;

        const node: InternalNode<T> = {
          key: item.key,
          data: item.data,
          depth,
          parent,
          children: [],
          collapsible,
          collapsed,
          visible: true,
        };

        if (collapsible) {
          this.collapsedState_.set(item.key, collapsed);
        }
        this.nodeByKey_.set(item.key, node);
        if (item.children && item.children.length > 0) {
          node.children.push(...build(item.children, node, depth + 1));
        }
        nodes.push(node);
      }
      return nodes;
    };

    this.roots_ = build(items, null, 0);
    this.recompute_();
  }

  setFilter(filter: TreeFilter<T> | null): void {
    this.filter_ = filter;
    this.recompute_();
  }

  isCollapsed(key: TreeKey): boolean {
    return this.nodeByKey_.get(key)?.collapsed ?? false;
  }

  setCollapsed(key: TreeKey, collapsed: boolean, recursive = false): boolean {
    const node = this.nodeByKey_.get(key);
    if (!node || !node.collapsible) return false;

    let changed = false;
    const visit = (n: InternalNode<T>) => {
      if (n.collapsible && n.collapsed !== collapsed) {
        n.collapsed = collapsed;
        this.collapsedState_.set(n.key, collapsed);
        changed = true;
      }
      if (recursive) {
        for (let i = 0; i < n.children.length; i++) {
          visit(n.children[i]);
        }
      }
    };

    visit(node);
    if (changed) {
      this.recompute_();
    }
    return changed;
  }

  toggle(key: TreeKey, recursive = false): boolean {
    const node = this.nodeByKey_.get(key);
    if (!node || !node.collapsible) return false;
    return this.setCollapsed(key, !node.collapsed, recursive);
  }

  expandAll(): void {
    this.setAllCollapsed_(false);
  }

  collapseAll(): void {
    this.setAllCollapsed_(true);
  }

  expandSiblings(key: TreeKey): boolean {
    const node = this.nodeByKey_.get(key);
    if (!node) return false;
    const siblings = node.parent ? node.parent.children : this.roots_;
    let changed = false;
    for (let i = 0; i < siblings.length; i++) {
      const sibling = siblings[i];
      if (sibling.visible && sibling.collapsible && sibling.collapsed) {
        sibling.collapsed = false;
        this.collapsedState_.set(sibling.key, false);
        changed = true;
      }
    }
    if (changed) {
      this.recompute_();
    }
    return changed;
  }

  reveal(key: TreeKey): boolean {
    const node = this.nodeByKey_.get(key);
    if (!node || !node.visible) return false;
    let changed = false;
    let cur = node.parent;
    while (cur) {
      if (cur.collapsible && cur.collapsed) {
        cur.collapsed = false;
        this.collapsedState_.set(cur.key, false);
        changed = true;
      }
      cur = cur.parent;
    }
    if (changed) {
      this.recompute_();
    }
    return true;
  }

  getParentKey(key: TreeKey): TreeKey | null {
    return this.nodeByKey_.get(key)?.parent?.key ?? null;
  }

  getIndex(key: TreeKey): number {
    return this.flatIndexByKey_.get(key) ?? -1;
  }

  getNode(key: TreeKey): FlatTreeNode<T> | undefined {
    const idx = this.flatIndexByKey_.get(key);
    return idx === undefined ? undefined : this.visibleNodes$.peek()[idx];
  }

  dispose(): void {
    this.scope_.dispose();
  }

  setAllCollapsed_(collapsed: boolean): void {
    let changed = false;
    for (const node of this.nodeByKey_.values()) {
      if (node.collapsible && node.collapsed !== collapsed) {
        node.collapsed = collapsed;
        this.collapsedState_.set(node.key, collapsed);
        changed = true;
      }
    }
    if (changed) {
      this.recompute_();
    }
  }

  recompute_(): void {
    const filter = this.filter_;
    const hideSubtree = (node: InternalNode<T>) => {
      node.visible = false;
      for (let i = 0; i < node.children.length; i++) {
        hideSubtree(node.children[i]);
      }
    };
    const applyFilter = (nodes: InternalNode<T>[]): boolean => {
      let anyVisible = false;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!filter) {
          node.visible = true;
          applyFilter(node.children);
          anyVisible = true;
        } else {
          const mode = resolveFilterResult(filter(node.data, node.key));
          if (mode === "hidden") {
            hideSubtree(node);
          } else if (mode === "visible") {
            node.visible = true;
            applyFilter(node.children);
            anyVisible = true;
          } else {
            const childVisible = applyFilter(node.children);
            node.visible = childVisible;
            if (childVisible) anyVisible = true;
          }
        }
      }
      return anyVisible;
    };

    applyFilter(this.roots_);

    const flat: FlatTreeNode<T>[] = [];
    this.flatIndexByKey_.clear();

    const flatten = (nodes: InternalNode<T>[]) => {
      let siblingCount = 0;
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].visible) siblingCount++;
      }

      let visibleIdx = 0;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!node.visible) continue;
        this.flatIndexByKey_.set(node.key, flat.length);
        flat.push({
          key: node.key,
          data: node.data,
          depth: node.depth,
          parentKey: node.parent ? node.parent.key : null,
          collapsible: node.collapsible,
          collapsed: node.collapsed,
          visibleChildIndex: visibleIdx++,
          visibleSiblingCount: siblingCount,
          hasChildren: node.children.length > 0,
        });
        if (!node.collapsed && node.children.length > 0) {
          flatten(node.children);
        }
      }
    };

    flatten(this.roots_);
    this.visibleNodes$.set(flat);
  }
}

/**
 * Create a headless reactive tree model projecting nested {@link TreeItem} hierarchies into
 * flat visible rows (`visibleNodes$`) with expand/collapse persistence and recursive filtering.
 */
export function treeModel<T>(options?: TreeModelOptions<T>): TreeModel<T> {
  return new TreeModelImpl(options);
}
