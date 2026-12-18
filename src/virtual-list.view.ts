import { type ScopeOne, scopeOne, timeout } from "@embra/disposable";
import { isView, listen, trackSize, type View, type ViewScope, viewScope } from "@embra/dom";
import { batch, derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import {
  type AriaRole,
  computeScrollCompression,
  DEFAULT_MAX_PHYSICAL_SIZE,
  logicalToPhysical,
  physicalToLogical,
  type RangeMap,
  rangeMap,
  type Scrollable,
  Scrollbar,
  type ScrollbarVisibility,
  type ScrollCompressionMetrics,
  scrollable,
  type TemplatePool,
  type TemplatePoolHandle,
  templatePool,
} from "@embra/ui/primitives";
import { boolAttr, cx, SCROLLBAR_VISIBILITY, scrollShadow } from "./shared";

/** Stable identity key for a {@link VirtualList} item. */
export type VirtualListKey = string | number;

/** Scrolling engine strategy for {@link VirtualList}. */
export type VirtualScrollMode = "auto" | "native" | "virtual";

/** Reveal alignment for {@link VirtualList.reveal}. */
export type RevealAlign = "auto" | "top" | "center" | "bottom";

/** Reactive signals bound to a pooled row template slot. */
export interface VirtualRowContext<T> {
  readonly item$: Readable<T>;
  readonly index$: Readable<number>;
  readonly focused$: Readable<boolean>;
  readonly selected$: Readable<boolean>;
}

/** Renderer function constructing a reusable row template inside its long-lived {@link ViewScope}. */
export type VirtualRowRenderer<T> = (s: ViewScope, ctx: VirtualRowContext<T>) => Node | View<Node>;

/** Props for {@link VirtualList}. */
export interface VirtualListProps<T> {
  /** Reactive list of items. */
  readonly items$: Readable<readonly T[]>;
  /** Fixed pixel height or per-item height estimator. */
  readonly itemHeight: number | ((item: T, index: number) => number);
  /** Default row template renderer (used when `templates` is omitted or as fallback). */
  readonly renderRow?: VirtualRowRenderer<T>;
  /** Multi-template renderer map keyed by `getTemplateId(item, index)`. */
  readonly templates?: Readonly<Record<string, VirtualRowRenderer<T>>>;
  /** Resolve template ID per item when using `templates`. */
  readonly getTemplateId?: (item: T, index: number) => string;
  /** Resolve stable key per item (defaults to array index). */
  readonly getKey?: (item: T, index: number) => VirtualListKey;
  /** Selection interaction mode. Defaults to `"single"`. */
  readonly selectionMode?: "none" | "single" | "multiple";
  /** Number of extra rows rendered above and below the viewport. Defaults to `4`. */
  readonly overscan?: number;
  /** Leading padding inside the scroll space in pixels. Defaults to `0`. */
  readonly paddingTop?: number;
  /** Trailing padding inside the scroll space in pixels. Defaults to `0`. */
  readonly paddingBottom?: number;
  /**
   * Scrolling mode:
   * - `"auto"` (default): native 1:1 scrolling below `maxPhysicalHeight`, automatic compressed scrolling above.
   * - `"native"`: always native scroll container (still caps physical spacer at `maxPhysicalHeight`).
   * - `"virtual"`: always JS-driven `Scrollable` smooth wheel scrolling + overlay scrollbar.
   */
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
  /** Render top scroll shadow when scrolled down. Defaults to `true`. */
  readonly shadows?: boolean;
  /** ARIA role for the list container. Defaults to `"listbox"`. */
  readonly role?: AriaRole;
  /** ARIA role for each row wrapper. Defaults to `"option"` for `"listbox"`, `"listitem"` otherwise. */
  readonly rowRole?: AriaRole;
  readonly ariaLabel?: string;
  readonly className?: string;
  /** Optional extra ARIA/data attributes applied to each row wrapper when rendered/updated. */
  readonly getRowAttrs?: (item: T, index: number, total: number) => Readonly<Record<string, string | undefined>>;
  /** Callback when a row is activated via double-click or Enter. */
  readonly onActivate?: (item: T, index: number, event: Event) => void;
  /** Optional keydown hook invoked before default list navigation; return `true` to consume the event. */
  readonly onKeyDown?: (event: KeyboardEvent, focusedIndex: number) => boolean | undefined;
}

/** Virtualized list view and imperative controller. */
export interface VirtualList extends View<HTMLDivElement> {
  readonly viewport: HTMLDivElement;
  readonly scrollTop$: Readable<number>;
  readonly logicalHeight$: Readable<number>;
  readonly compressed$: Readable<boolean>;
  readonly focusedIndex$: Readable<number>;
  readonly selectedKeys$: Readable<ReadonlySet<VirtualListKey>>;
  /** Scroll to an exact logical pixel offset. */
  scrollTo(scrollTop: number, smooth?: boolean): void;
  /** Reveal `index` inside the viewport with optional alignment (`"auto" | "top" | "center" | "bottom"`). */
  reveal(index: number, align?: RevealAlign): void;
  /** Update the measured height of a single item while preserving scroll anchor above viewport. */
  updateItemHeight(index: number, height: number): void;
  /** Move keyboard focus to `index` (`-1` clears focus). */
  setFocusedIndex(index: number): void;
  /** Replace the active selection set. */
  setSelection(keys: Iterable<VirtualListKey>): void;
  /** Re-render visible rows immediately (e.g. after external height/attribute change). */
  refresh(): void;
}

interface RowSlotData<T> {
  readonly item$_: Writable<T>;
  readonly index$_: Writable<number>;
  readonly focused$_: Writable<boolean>;
  readonly selected$_: Writable<boolean>;
  readonly attrs_: Set<string>;
}

const DEFAULT_TEMPLATE_ID = "default";
const EMPTY_SET: ReadonlySet<VirtualListKey> = new Set();

let listIdSeq = 0;

function defaultGetKey(_item: unknown, index: number): VirtualListKey {
  return index;
}

function defaultGetTemplateId(): string {
  return DEFAULT_TEMPLATE_ID;
}

class VirtualListImpl<T> implements VirtualList {
  readonly el: HTMLDivElement;
  readonly viewport: HTMLDivElement;
  readonly scrollTop$: Readable<number>;
  readonly logicalHeight$: Owned<Writable<number>>;
  readonly compressed$: Owned<Readable<boolean>>;
  readonly focusedIndex$: Owned<Writable<number>>;
  readonly selectedKeys$: Owned<Writable<ReadonlySet<VirtualListKey>>>;

  readonly scope_ = viewScope();
  readonly opts_: VirtualListProps<T>;
  readonly id_: string;
  readonly selectionMode_: "none" | "single" | "multiple";
  readonly getKey_: (item: T, index: number) => VirtualListKey;
  readonly getTemplateId_: (item: T, index: number) => string;
  readonly rangeMap_: RangeMap;
  readonly height$_: Owned<Writable<number>>;
  readonly scrolling$_: Owned<Writable<boolean>>;
  readonly timer_: ScopeOne;
  readonly scrollable_: Scrollable;
  readonly compression$_: Owned<Readable<ScrollCompressionMetrics>>;
  readonly pool_: TemplatePool<RowSlotData<T>>;
  readonly rows_: HTMLDivElement;
  readonly rendered_ = new Map<number, TemplatePoolHandle<RowSlotData<T>>>();
  items_: readonly T[] = [];
  anchorIndex_ = -1;
  lastTop_ = 0;
  item_!: T;
  index_ = 0;

  constructor(props: VirtualListProps<T>) {
    const s = this.scope_;
    this.opts_ = props;
    this.id_ = `embra-vl-${++listIdSeq}`;
    this.selectionMode_ = props.selectionMode ?? "single";
    const paddingTop = props.paddingTop ?? 0;
    const paddingBottom = props.paddingBottom ?? 0;
    const scrollMode = props.scrollMode ?? "auto";
    const maxPhysicalHeight = props.maxPhysicalHeight ?? DEFAULT_MAX_PHYSICAL_SIZE;
    const scrollbarVisibility = props.scrollbarVisibility ?? "auto";
    const scrollbarSize = props.scrollbarSize ?? 10;
    const shadows = props.shadows ?? true;
    const role = props.role ?? "listbox";
    const rowRole = props.rowRole ?? (role === "listbox" ? "option" : "listitem");
    this.getKey_ = props.getKey ?? defaultGetKey;
    this.getTemplateId_ = props.getTemplateId ?? defaultGetTemplateId;

    this.rangeMap_ = rangeMap(paddingTop);
    this.height$_ = s.use(writable(props.initialHeight ?? 0));
    this.logicalHeight$ = s.use(writable(paddingTop + paddingBottom));
    this.focusedIndex$ = s.use(writable(-1));
    this.selectedKeys$ = s.use(writable<ReadonlySet<VirtualListKey>>(EMPTY_SET));
    const hovered$ = s.use(writable(false));
    this.scrolling$_ = s.use(writable(false));
    this.timer_ = s.use(scopeOne());

    this.scrollable_ = s.use(
      scrollable({
        forceIntegerValues: false,
        smoothScrollDuration: props.smoothScrollDuration ?? 0,
      }),
    );

    this.compression$_ = s.use(
      derived([this.logicalHeight$, this.height$_], (lh, vh) => computeScrollCompression(lh, vh, maxPhysicalHeight)),
    );
    this.compressed$ = s.use(derived(this.compression$_, (m) => m.compressed));
    this.scrollTop$ = this.scrollable_.scrollTop$;

    this.pool_ = s.use(
      templatePool<RowSlotData<T>>({
        maxIdle: props.maxIdleTemplates ?? 16,
        create: (templateId) => {
          const rowScope = viewScope();
          const item$ = rowScope.use(writable(this.item_));
          const index$ = rowScope.use(writable(this.index_));
          const focused$ = rowScope.use(writable(false));
          const selected$ = rowScope.use(writable(false));
          const attrs = new Set<string>();

          const renderer = this.renderer_(templateId);
          let contentNode: Node;
          try {
            const built = renderer(rowScope, { item$, index$, focused$, selected$ });
            contentNode = isView(built) ? rowScope.h(built) : built;
          } catch (err) {
            rowScope.dispose();
            throw err;
          }

          const wrapper = rowScope.h(
            "div",
            {
              className: "embra-list-row",
              attrs: {
                role: rowRole,
                "data-embra-list-row": "",
                "data-focused": boolAttr(focused$),
                "data-selected": boolAttr(selected$),
                "aria-selected": this.selectionMode_ === "none" ? undefined : boolAttr(selected$),
              },
              style: {
                position: "absolute",
                top: "0",
                left: "0",
                right: "0",
                willChange: "transform",
                pointerEvents: "auto",
              },
            },
            contentNode,
          );

          return {
            el: wrapper,
            data: { item$_: item$, index$_: index$, focused$_: focused$, selected$_: selected$, attrs_: attrs },
            dispose: rowScope.dispose,
          };
        },
      }),
    );

    const spacer = s.h("div", {
      className: "embra-list-spacer",
      attrs: { "aria-hidden": "true", "data-embra-list-spacer": "" },
      style: {
        position: "absolute",
        top: "0",
        left: "0",
        width: "1px",
        height: derived(this.compression$_, (m) => `${m.physicalSize}px`),
        pointerEvents: "none",
      },
    });

    this.rows_ = s.h("div", {
      className: "embra-list-rows",
      attrs: { "data-embra-list-rows": "" },
      style: {
        position: "sticky",
        top: "0",
        left: "0",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        contain: "strict",
      },
      on: {
        click: (e) => {
          const idx = this.findRow_(e.target);
          if (idx < 0) return;
          batch(() => {
            this.focusedIndex$.set(idx);
            this.selectAt_(idx, e);
          });
          this.refresh();
        },
        dblclick: (e) => {
          const idx = this.findRow_(e.target);
          if (idx < 0) return;
          this.opts_.onActivate?.(this.items_[idx], idx, e);
        },
      },
    });

    this.viewport = s.h(
      "div",
      {
        id: `${this.id_}-viewport`,
        className: "embra-list-viewport",
        attrs: { "data-embra-list-viewport": "" },
        style: {
          position: "relative",
          width: "100%",
          height: "100%",
          overflowY: scrollMode === "virtual" ? "hidden" : "auto",
          overflowX: "hidden",
          scrollbarWidth: "none",
        },
        setup: (node, owner) => {
          owner.use(
            trackSize(node, (entry) => {
              const h = Math.round(entry.contentRect.height);
              if (h !== this.height$_.peek()) {
                this.height$_.set(h);
                this.update_();
                this.syncScroll_(this.scrollTop$.peek());
                this.refresh();
              }
            }),
          );
          owner.use(
            listen(
              node,
              "scroll",
              () => {
                const physical = node.scrollTop;
                if (Math.abs(physical - this.lastTop_) < 1) return;
                this.lastTop_ = physical;
                const logical = physicalToLogical(physical, this.compression$_.peek());
                this.scrollable_.setPosition({ scrollTop: logical });
                this.revealBar_();
              },
              { passive: true },
            ),
          );
          owner.use(listen(node, "wheel", this.onWheel_, { passive: false }));
        },
      },
      spacer,
      this.rows_,
    );

    const vBar = s.h(
      Scrollbar({
        orientation: "vertical",
        visibleSize$: this.height$_,
        scrollSize$: this.logicalHeight$,
        scrollPosition$: this.scrollTop$,
        visibility$: SCROLLBAR_VISIBILITY[scrollbarVisibility],
        active$: derived([hovered$, this.scrolling$_], (h, sc) => h || sc),
        size: scrollbarSize,
        controlsId: `${this.id_}-viewport`,
        onScrollTo: this.scrollTo,
        onWheel: this.onWheel_,
      }),
    );

    const topShadow = shadows
      ? scrollShadow(
          s,
          "top",
          derived(this.scrollTop$, (st) => st > 0),
        )
      : null;

    s.use(
      this.scrollTop$.subscribe(
        (st) => {
          if (this.scrollable_.state$.peek().inSmoothScrolling) {
            this.syncScroll_(st);
          }
          this.refresh();
        },
        { sync: true, immediate: false },
      ),
    );

    try {
      s.use(props.items$.subscribe(this.setItems_, { sync: true }));
    } catch (err) {
      this.dispose();
      throw err;
    }

    this.el = s.h(
      "div",
      {
        id: this.id_,
        className: cx("embra-list", props.className),
        tabIndex: 0,
        attrs: {
          role,
          "aria-label": props.ariaLabel,
          "aria-multiselectable": this.selectionMode_ === "multiple" ? "true" : undefined,
          "aria-activedescendant": derived(this.focusedIndex$, (idx) =>
            idx >= 0 ? `${this.id_}-row-${idx}` : undefined,
          ),
          "data-embra-list": "",
          "data-compressed": boolAttr(this.compressed$),
        },
        style: {
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          outline: "none",
        },
        on: {
          pointerenter: () => hovered$.set(true),
          pointerleave: () => hovered$.set(false),
          keydown: (e) => {
            const cur = this.focusedIndex$.peek();
            if (this.opts_.onKeyDown?.(e, cur)) return;
            if (this.items_.length === 0) return;

            const vh = this.height$_.peek();
            if (e.key === "ArrowDown") {
              e.preventDefault();
              this.moveFocus_(cur < 0 ? 0 : cur + 1, e);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              this.moveFocus_(cur <= 0 ? 0 : cur - 1, e);
            } else if (e.key === "Home") {
              e.preventDefault();
              this.moveFocus_(0, e);
            } else if (e.key === "End") {
              e.preventDefault();
              this.moveFocus_(this.items_.length - 1, e);
            } else if (e.key === "PageDown") {
              e.preventDefault();
              const curPos = cur >= 0 ? this.rangeMap_.positionAt(cur) : this.scrollTop$.peek();
              const next = Math.min(this.items_.length - 1, this.rangeMap_.indexAt(curPos + Math.max(1, vh)));
              this.moveFocus_(next, e);
            } else if (e.key === "PageUp") {
              e.preventDefault();
              const curPos = cur >= 0 ? this.rangeMap_.positionAt(cur) : this.scrollTop$.peek();
              const next = Math.max(0, this.rangeMap_.indexAt(Math.max(0, curPos - Math.max(1, vh))));
              this.moveFocus_(next, e);
            } else if (e.key === "Enter" && cur >= 0 && cur < this.items_.length) {
              e.preventDefault();
              this.opts_.onActivate?.(this.items_[cur], cur, e);
            }
          },
        },
      },
      this.viewport,
      topShadow,
      vBar,
    );
  }

  readonly scrollTo = (target: number, smooth?: boolean): void => {
    this.scrollable_.setPosition({ scrollTop: target }, { smooth });
    this.syncScroll_(this.scrollable_.getPosition().scrollTop);
    this.revealBar_();
  };

  reveal(index: number, align: RevealAlign = "auto"): void {
    if (index < 0 || index >= this.items_.length) return;
    const vh = this.height$_.peek();
    if (vh <= 0) return;

    const itemTop = this.rangeMap_.positionAt(index);
    const itemHeight = this.rangeMap_.sizeAt(index);
    const itemBottom = itemTop + itemHeight;
    const currentTop = this.scrollTop$.peek();
    const currentBottom = currentTop + vh;

    let target: number | null = null;
    if (align === "top") {
      target = itemTop;
    } else if (align === "bottom") {
      target = itemBottom - vh;
    } else if (align === "center") {
      target = itemTop - (vh - itemHeight) / 2;
    } else if (itemTop < currentTop) {
      target = itemTop;
    } else if (itemBottom > currentBottom) {
      target = itemBottom - vh;
    }

    if (target !== null) {
      this.scrollTo(target, false);
    }
  }

  updateItemHeight(index: number, height: number): void {
    if (index < 0 || index >= this.items_.length) return;
    const prevHeight = this.rangeMap_.sizeAt(index);
    if (prevHeight === height) return;

    const currentTop = this.scrollTop$.peek();
    const itemTop = this.rangeMap_.positionAt(index);
    this.rangeMap_.setSize(index, height);
    this.update_();

    // Keep viewport visually anchored if an item above the visible top changed size.
    if (itemTop + prevHeight <= currentTop) {
      this.scrollTo(currentTop + (height - prevHeight), false);
    }
    this.refresh();
  }

  setFocusedIndex(index: number): void {
    const clamped = this.items_.length === 0 || index < 0 ? -1 : Math.min(index, this.items_.length - 1);
    this.focusedIndex$.set(clamped);
    this.refresh();
  }

  setSelection(keys: Iterable<VirtualListKey>): void {
    this.selectedKeys$.set(new Set(keys));
    this.refresh();
  }

  refresh(): void {
    const vh = this.height$_.peek();
    const st = this.scrollTop$.peek();
    const focusedIdx = this.focusedIndex$.peek();
    const selected = this.selectedKeys$.peek();
    const overscan = this.opts_.overscan ?? 4;

    let start = 0;
    let end = 0;
    if (this.items_.length > 0 && vh > 0) {
      const vis = this.rangeMap_.range(st, st + vh);
      start = Math.max(0, vis.start - overscan);
      end = Math.min(this.items_.length, vis.end + overscan);
    }

    batch(() => {
      this.pool_.transact(() => {
        // Release rows outside the visible range or whose templateId changed
        for (const [idx, handle] of this.rendered_) {
          if (idx < start || idx >= end || this.getTemplateId_(this.items_[idx], idx) !== handle.templateId) {
            this.rendered_.delete(idx);
            this.pool_.release(handle);
          }
        }

        // Acquire & position rows inside [start, end)
        for (let i = start; i < end; i++) {
          const item = this.items_[i];
          let handle = this.rendered_.get(i);
          if (!handle) {
            this.item_ = item;
            this.index_ = i;
            handle = this.pool_.acquire(this.getTemplateId_(item, i));
            this.rendered_.set(i, handle);
            if (!handle.connected) {
              this.rows_.appendChild(handle.el);
            }
          }
          this.applyRow_(handle, i, item, st, focusedIdx, selected);
        }
      });
    });
  }

  dispose(): void {
    this.rendered_.clear();
    this.scope_.dispose();
  }

  renderer_(templateId: string): VirtualRowRenderer<T> {
    const renderer = this.opts_.templates?.[templateId] ?? this.opts_.renderRow;
    if (!renderer) {
      throw new Error(`VirtualList: no renderer found for template "${templateId}"`);
    }
    return renderer;
  }

  revealBar_(): void {
    this.scrolling$_.set(true);
    this.timer_.use(timeout(() => this.scrolling$_.set(false), 800));
  }

  syncScroll_(logicalTop: number): void {
    const targetPhysical = Math.round(logicalToPhysical(logicalTop, this.compression$_.peek()));
    this.lastTop_ = targetPhysical;
    if (Math.abs(this.viewport.scrollTop - targetPhysical) >= 1) {
      this.viewport.scrollTop = targetPhysical;
    }
  }

  applyRow_(
    handle: TemplatePoolHandle<RowSlotData<T>>,
    index: number,
    item: T,
    logicalScrollTop: number,
    focusedIdx: number,
    selected: ReadonlySet<VirtualListKey>,
  ): void {
    const top = this.rangeMap_.positionAt(index);
    const height = this.rangeMap_.sizeAt(index);
    const y = top - logicalScrollTop;
    const rowEl = handle.el;
    rowEl.id = `${this.id_}-row-${index}`;
    rowEl.style.height = `${height}px`;
    rowEl.style.transform = `translate3d(0, ${y}px, 0)`;
    rowEl.setAttribute("data-index", String(index));
    rowEl.setAttribute("aria-setsize", String(this.items_.length));
    rowEl.setAttribute("aria-posinset", String(index + 1));

    const key = this.getKey_(item, index);
    const data = handle.data;
    data.item$_.set(item);
    data.index$_.set(index);
    data.focused$_.set(index === focusedIdx);
    data.selected$_.set(selected.has(key));

    if (this.opts_.getRowAttrs) {
      const attrs = this.opts_.getRowAttrs(item, index, this.items_.length);
      for (const oldKey of data.attrs_) {
        if (!(oldKey in attrs) || attrs[oldKey] === undefined) {
          rowEl.removeAttribute(oldKey);
          data.attrs_.delete(oldKey);
        }
      }
      for (const attrName in attrs) {
        const val = attrs[attrName];
        if (val !== undefined) {
          rowEl.setAttribute(attrName, val);
          data.attrs_.add(attrName);
        }
      }
    }
  }

  update_(): void {
    const totalLogical = this.rangeMap_.totalSize + (this.opts_.paddingBottom ?? 0);
    const vh = this.height$_.peek();
    this.logicalHeight$.set(totalLogical);
    this.scrollable_.setDimensions({ height: vh, scrollHeight: totalLogical });
  }

  selectAt_(index: number, event: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }): void {
    if (this.selectionMode_ === "none" || index < 0 || index >= this.items_.length) return;
    const key = this.getKey_(this.items_[index], index);

    if (this.selectionMode_ === "single") {
      this.anchorIndex_ = index;
      this.selectedKeys$.set(new Set([key]));
      return;
    }

    const next = new Set(this.selectedKeys$.peek());
    if (event.shiftKey && this.anchorIndex_ >= 0) {
      const from = Math.min(this.anchorIndex_, index);
      const to = Math.max(this.anchorIndex_, index);
      next.clear();
      for (let i = from; i <= to; i++) {
        next.add(this.getKey_(this.items_[i], i));
      }
    } else if (event.ctrlKey || event.metaKey) {
      this.anchorIndex_ = index;
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
    } else {
      this.anchorIndex_ = index;
      next.clear();
      next.add(key);
    }
    this.selectedKeys$.set(next);
  }

  findRow_(target: EventTarget | null): number {
    let cur = target as HTMLElement | null;
    while (cur && cur !== this.rows_) {
      const attr = cur.getAttribute("data-index");
      if (attr !== null) return Number(attr);
      cur = cur.parentElement;
    }
    return -1;
  }

  moveFocus_(nextIndex: number, event: KeyboardEvent): void {
    const clamped = Math.max(0, Math.min(nextIndex, this.items_.length - 1));
    batch(() => {
      this.focusedIndex$.set(clamped);
      if (this.selectionMode_ !== "none") {
        this.selectAt_(clamped, event);
      }
    });
    this.reveal(clamped, "auto");
    this.refresh();
  }

  readonly setItems_ = (nextItems: readonly T[]): void => {
    this.items_ = nextItems;
    const itemHeight = this.opts_.itemHeight;
    if (typeof itemHeight === "number") {
      this.rangeMap_.resetUniform(nextItems.length, itemHeight);
    } else {
      const heights = new Array<number>(nextItems.length);
      for (let i = 0; i < nextItems.length; i++) {
        heights[i] = itemHeight(nextItems[i], i);
      }
      this.rangeMap_.splice(0, this.rangeMap_.count, heights);
    }

    if (this.focusedIndex$.peek() >= nextItems.length) {
      this.focusedIndex$.set(nextItems.length - 1);
    }

    this.update_();
    this.syncScroll_(this.scrollTop$.peek());
    this.refresh();
  };

  readonly onWheel_ = (e: WheelEvent): void => {
    const m = this.compression$_.peek();
    if ((this.opts_.scrollMode !== "virtual" && !m.compressed) || m.maxLogicalScroll === 0) return;
    e.preventDefault();
    const deltaY = e.deltaMode === 1 ? e.deltaY * 28 : e.deltaMode === 2 ? e.deltaY * m.viewportSize : e.deltaY;
    this.scrollable_.scrollBy({ scrollTop: deltaY }, { smooth: true });
    this.syncScroll_(this.scrollable_.getPosition().scrollTop);
    this.revealBar_();
  };
}

/**
 * High-performance virtualized list built on {@link rangeMap}, {@link templatePool},
 * {@link computeScrollCompression}, {@link scrollable}, and {@link Scrollbar}.
 *
 * Uses native 1:1 scrolling for normal lists and seamlessly engages compressed scrolling
 * when logical content height exceeds `maxPhysicalHeight` (supporting millions of rows).
 */
export function VirtualList<T>(props: VirtualListProps<T>): VirtualList {
  return new VirtualListImpl(props);
}
