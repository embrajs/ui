import { type IDisposable, scope } from "@embra/disposable";
import { type Owned, type Readable, type Writable, writable } from "@embra/reactivity";

/** Key identifying a tree node. */
export type TreeKey = string | number;

/** Hierarchical input node for {@link TreeModel}. */
export interface TreeItem<T> {
  /** Globally unique key identifying this node across updates. */
  readonly key: TreeKey;
  /** Consumer payload for this node. */
  readonly data: T;
  /** Optional nested child items. */
  readonly children?: readonly TreeItem<T>[];
  /** Override whether this node can expand/collapse (defaults to `children.length > 0`). */
  readonly collapsible?: boolean;
  /** Initial collapsed state used when the node is first seen (before persisted state takes over). */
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
  /** Globally unique node key matching {@link TreeItem.key}. */
  readonly key: TreeKey;
  /** Consumer payload matching {@link TreeItem.data}. */
  readonly data: T;
  /** Zero-based nesting depth (`aria-level = depth + 1`). */
  readonly depth: number;
  /** Key of the immediate parent node, or `null` for root-level nodes. */
  readonly parentKey: TreeKey | null;
  /** Whether this node is currently collapsible (accounts for active filter visibility). */
  readonly collapsible: boolean;
  /** Current effective collapsed state of this node. */
  readonly collapsed: boolean;
  /** Zero-based index among visible siblings (`aria-posinset = visibleChildIndex + 1`). */
  readonly visibleChildIndex: number;
  /** Count of visible siblings (`aria-setsize`). */
  readonly visibleSiblingCount: number;
  /** Projected visible children exist (matches raw children when unfiltered). */
  readonly hasChildren: boolean;
}

/** Options for {@link treeModel}. */
export interface TreeModelOptions<T> {
  /** Initial hierarchical items to populate the model. */
  readonly items?: readonly TreeItem<T>[];
  /** Default collapsed state for newly discovered collapsible nodes. Defaults to `false`. */
  readonly collapseByDefault?: boolean;
  /** Optional initial visibility filter predicate. */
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
  /** Return whether `ancestorKey` is a strict ancestor of `key` in the tree. */
  isAncestor(ancestorKey: TreeKey, key: TreeKey): boolean;
  /** Return currently visible ancestors of `key` from root to parent. */
  getAncestors(key: TreeKey): readonly FlatTreeNode<T>[];
  /** Return the current flat row index of `key`, or `-1` if not currently revealed. */
  getIndex(key: TreeKey): number;
  /** Return the flat projected node for `key` if currently revealed. */
  getNode(key: TreeKey): FlatTreeNode<T> | undefined;
}

interface InternalNode<T> {
  readonly key_: TreeKey;
  readonly data_: T;
  readonly depth_: number;
  readonly parent_: InternalNode<T> | null;
  readonly children_: InternalNode<T>[];
  readonly collapsible_: boolean;
  collapsed_: boolean;
  filterCollapsed_: boolean;
  visible_: boolean;
  hasVisibleChildren_: boolean;
  index_: number;
}

function resolveFilterResult(result: TreeFilterResult): "visible" | "hidden" | "recurse" {
  if (result === true) return "visible";
  if (result === false) return "hidden";
  return result;
}

class TreeModelImpl<T> implements TreeModel<T> {
  readonly visibleNodes$: Owned<Writable<readonly FlatTreeNode<T>[]>>;

  readonly scope_ = scope();
  readonly collapseByDefault_: boolean;
  nodes_ = new Map<TreeKey, InternalNode<T>>();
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
    const prevNodes = this.nodes_;
    const nextNodes = new Map<TreeKey, InternalNode<T>>();
    this.nodes_ = nextNodes;

    const build = (list: readonly TreeItem<T>[], parent: InternalNode<T> | null, depth: number): InternalNode<T>[] => {
      const nodes: InternalNode<T>[] = [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const hasChildren = Boolean(item.children && item.children.length > 0);
        const collapsible = item.collapsible ?? hasChildren;
        const prev = prevNodes.get(item.key);
        const saved = prev?.collapsible_ ? prev.collapsed_ : undefined;
        const collapsed = collapsible ? (saved ?? item.collapsed ?? this.collapseByDefault_) : false;

        const node: InternalNode<T> = {
          key_: item.key,
          data_: item.data,
          depth_: depth,
          parent_: parent,
          children_: [],
          collapsible_: collapsible,
          collapsed_: collapsed,
          filterCollapsed_: false,
          visible_: true,
          hasVisibleChildren_: hasChildren,
          index_: -1,
        };

        nextNodes.set(item.key, node);
        if (item.children && item.children.length > 0) {
          node.children_.push(...build(item.children, node, depth + 1));
        }
        nodes.push(node);
      }
      return nodes;
    };

    this.roots_ = build(items, null, 0);
    this.applyFilter_();
    this.flatten_();
  }

  setFilter(filter: TreeFilter<T> | null): void {
    this.filter_ = filter;
    this.applyFilter_();
    this.flatten_();
  }

  isCollapsed(key: TreeKey): boolean {
    const node = this.nodes_.get(key);
    return node ? this.isNodeCollapsed_(node) : false;
  }

  setCollapsed(key: TreeKey, collapsed: boolean, recursive = false): boolean {
    const node = this.nodes_.get(key);
    if (!node || !this.isNodeCollapsible_(node)) return false;

    let changed = false;
    const visit = (n: InternalNode<T>) => {
      if (this.setNodeCollapsed_(n, collapsed)) {
        changed = true;
      }
      if (recursive) {
        for (let i = 0; i < n.children_.length; i++) {
          visit(n.children_[i]);
        }
      }
    };

    visit(node);
    if (changed) {
      this.flatten_();
    }
    return changed;
  }

  toggle(key: TreeKey, recursive = false): boolean {
    const node = this.nodes_.get(key);
    if (!node || !this.isNodeCollapsible_(node)) return false;
    return this.setCollapsed(key, !this.isNodeCollapsed_(node), recursive);
  }

  expandAll(): void {
    this.setAll_(false);
  }

  collapseAll(): void {
    this.setAll_(true);
  }

  expandSiblings(key: TreeKey): boolean {
    const node = this.nodes_.get(key);
    if (!node) return false;
    const siblings = node.parent_ ? node.parent_.children_ : this.roots_;
    let changed = false;
    for (let i = 0; i < siblings.length; i++) {
      const sibling = siblings[i];
      if (sibling.visible_ && this.setNodeCollapsed_(sibling, false)) {
        changed = true;
      }
    }
    if (changed) {
      this.flatten_();
    }
    return changed;
  }

  reveal(key: TreeKey): boolean {
    const node = this.nodes_.get(key);
    if (!node || !node.visible_) return false;
    let changed = false;
    let cur = node.parent_;
    while (cur) {
      if (this.setNodeCollapsed_(cur, false)) {
        changed = true;
      }
      cur = cur.parent_;
    }
    if (changed) {
      this.flatten_();
    }
    return true;
  }

  getParentKey(key: TreeKey): TreeKey | null {
    return this.nodes_.get(key)?.parent_?.key_ ?? null;
  }

  isAncestor(ancestorKey: TreeKey, key: TreeKey): boolean {
    let cur = this.nodes_.get(key)?.parent_ ?? null;
    while (cur) {
      if (cur.key_ === ancestorKey) return true;
      cur = cur.parent_;
    }
    return false;
  }

  getAncestors(key: TreeKey): readonly FlatTreeNode<T>[] {
    const ancestors: FlatTreeNode<T>[] = [];
    const visible = this.visibleNodes$.peek();
    let cur = this.nodes_.get(key)?.parent_ ?? null;
    while (cur) {
      if (cur.index_ >= 0) ancestors.push(visible[cur.index_]);
      cur = cur.parent_;
    }
    ancestors.reverse();
    return ancestors;
  }

  getIndex(key: TreeKey): number {
    return this.nodes_.get(key)?.index_ ?? -1;
  }

  getNode(key: TreeKey): FlatTreeNode<T> | undefined {
    const idx = this.getIndex(key);
    return idx < 0 ? undefined : this.visibleNodes$.peek()[idx];
  }

  dispose(): void {
    this.scope_.dispose();
  }

  isNodeCollapsible_(node: InternalNode<T>): boolean {
    return node.collapsible_ && (!this.filter_ || node.hasVisibleChildren_);
  }

  isNodeCollapsed_(node: InternalNode<T>): boolean {
    if (!this.isNodeCollapsible_(node)) return false;
    return this.filter_ ? node.filterCollapsed_ : node.collapsed_;
  }

  setNodeCollapsed_(node: InternalNode<T>, collapsed: boolean): boolean {
    if (!this.isNodeCollapsible_(node) || this.isNodeCollapsed_(node) === collapsed) return false;
    if (this.filter_) {
      node.filterCollapsed_ = collapsed;
    } else {
      node.collapsed_ = collapsed;
    }
    return true;
  }

  setAll_(collapsed: boolean): void {
    let changed = false;
    for (const node of this.nodes_.values()) {
      if (this.setNodeCollapsed_(node, collapsed)) {
        changed = true;
      }
    }
    if (changed) {
      this.flatten_();
    }
  }

  applyFilter_(): void {
    const filter = this.filter_;
    const hideSubtree = (node: InternalNode<T>) => {
      node.visible_ = false;
      node.hasVisibleChildren_ = false;
      node.filterCollapsed_ = false;
      for (let i = 0; i < node.children_.length; i++) {
        hideSubtree(node.children_[i]);
      }
    };
    const visit = (nodes: InternalNode<T>[]): boolean => {
      let anyVisible = false;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        node.filterCollapsed_ = false;
        if (!filter) {
          node.visible_ = true;
          node.hasVisibleChildren_ = visit(node.children_);
          anyVisible = true;
        } else {
          const mode = resolveFilterResult(filter(node.data_, node.key_));
          if (mode === "hidden") {
            hideSubtree(node);
          } else if (mode === "visible") {
            node.visible_ = true;
            node.hasVisibleChildren_ = visit(node.children_);
            anyVisible = true;
          } else {
            const childVisible = visit(node.children_);
            node.visible_ = childVisible;
            node.hasVisibleChildren_ = childVisible;
            if (childVisible) anyVisible = true;
          }
        }
      }
      return anyVisible;
    };

    visit(this.roots_);
  }

  flatten_(): void {
    const prev = this.visibleNodes$.peek();
    for (let i = 0; i < prev.length; i++) {
      const n = this.nodes_.get(prev[i].key);
      if (n) n.index_ = -1;
    }

    const flat: FlatTreeNode<T>[] = [];
    const visit = (nodes: InternalNode<T>[]) => {
      let siblingCount = 0;
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].visible_) siblingCount++;
      }

      let visibleIdx = 0;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!node.visible_) continue;
        const collapsible = this.isNodeCollapsible_(node);
        const collapsed = this.isNodeCollapsed_(node);
        node.index_ = flat.length;
        flat.push({
          key: node.key_,
          data: node.data_,
          depth: node.depth_,
          parentKey: node.parent_ ? node.parent_.key_ : null,
          collapsible,
          collapsed,
          visibleChildIndex: visibleIdx++,
          visibleSiblingCount: siblingCount,
          hasChildren: node.hasVisibleChildren_,
        });
        if (!collapsed && node.hasVisibleChildren_) {
          visit(node.children_);
        }
      }
    };

    visit(this.roots_);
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
