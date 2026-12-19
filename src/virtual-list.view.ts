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
import { boolAttr, cx, SCROLLBAR_VISIBILITY, type ScrollReveal, scrollReveal } from "./shared";

/** Stable identity key for a {@link VirtualList} item. */
export type VirtualListKey = string | number;

/** Scrolling engine strategy for {@link VirtualList}. */
export type VirtualScrollMode = "native" | "virtual";

/** Reveal alignment for {@link VirtualList.reveal}. */
export type RevealAlign = "auto" | "top" | "center" | "bottom";

/** Reactive signals bound to a pooled row template slot. */
export interface VirtualRowContext<T> {
  /** Reactive item currently assigned to this pooled row slot. */
  readonly item$: Readable<T>;
  /** Reactive zero-based index of the item currently assigned to this slot. */
  readonly index$: Readable<number>;
  /** Reactive focus state matching `index$ === focusedIndex$`. */
  readonly focused$: Readable<boolean>;
  /** Reactive selection state matching `selectedKeys$.has(key)`. */
  readonly selected$: Readable<boolean>;
}

/** Renderer function constructing a reusable row template inside its long-lived {@link ViewScope}. */
export type VirtualRowRenderer<T> = (s: ViewScope, ctx: VirtualRowContext<T>) => Node | View<Node>;

/** Props for {@link VirtualList}. */
export type VirtualListProps<T> = {
  /** Reactive list of items. */
  readonly items$: Readable<readonly T[]>;
  /** Fixed pixel height or per-item height estimator. */
  readonly itemHeight: number | ((item: T, index: number) => number);
  /** Resolve stable key per item (defaults to array index). Preserves DOM identity across insertions and reorders. */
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
   * Scrolling strategy:
   * - `"native"` (default): native compositor 1:1 scrolling below `maxPhysicalHeight`, seamlessly
   *   engaging compressed virtual-layer scrolling above `maxPhysicalHeight`.
   * - `"virtual"`: always JS-driven `Scrollable` smooth wheel scrolling + overlay scrollbar without a native scroll spacer.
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
  /** Delay in milliseconds before auto-hiding the scrollbar after scrolling stops. Defaults to `800`. */
  readonly autoHideDelay?: number;
  /** ARIA role for the list container. Defaults to `"listbox"`. */
  readonly role?: AriaRole;
  /** ARIA role for each row wrapper. Defaults to `"option"` for `"listbox"`, `"listitem"` otherwise. */
  readonly rowRole?: AriaRole;
  /** Accessible label (`aria-label`) applied to the list container. */
  readonly ariaLabel?: string;
  /** Extra CSS class name(s) appended to `.embra-list` on the root element. */
  readonly className?: string;
  /** Optional extra ARIA/data attributes applied to each row wrapper when item/index/total changes. */
  readonly getRowAttrs?: (item: T, index: number, total: number) => Readonly<Record<string, string | undefined>>;
  /** Callback when a row is activated via double-click or Enter. */
  readonly onActivate?: (item: T, index: number, event: Event) => void;
  /** Optional keydown hook invoked before default list navigation; return `true` to consume the event. */
  readonly onKeyDown?: (event: KeyboardEvent, focusedIndex: number) => boolean | undefined;
} & (
  | {
      /** Row template renderer for single-template lists. */
      readonly renderRow: VirtualRowRenderer<T>;
      readonly templates?: never;
      readonly getTemplateId?: never;
    }
  | {
      /** Multi-template renderer map keyed by `getTemplateId(item, index)`. */
      readonly templates: Readonly<Record<string, VirtualRowRenderer<T>>>;
      /** Resolve template ID per item when using `templates`. */
      readonly getTemplateId: (item: T, index: number) => string;
      /** Optional fallback renderer when `getTemplateId` returns an unmapped key. */
      readonly renderRow?: VirtualRowRenderer<T>;
    }
);

/**
 * Virtualized list view and imperative controller.
 *
 * Root `el` exposes `data-embra-list`, `data-compressed`, `data-overflow-top`, and
 * `data-overflow-bottom` (`"true" | "false"`), plus WAI-ARIA `role`, `aria-activedescendant`,
 * and `aria-multiselectable`. Each pooled row wrapper exposes `data-embra-list-row`, `data-index`,
 * `data-focused`, `data-selected`, `aria-selected`, `aria-posinset`, and `aria-setsize`.
 */
export interface VirtualList extends View<HTMLDivElement> {
  /** Scroll viewport element (`data-embra-list-viewport`). */
  readonly viewport: HTMLDivElement;
  /** Reactive logical vertical scroll offset in pixels. */
  readonly scrollTop$: Readable<number>;
  /** Reactive total logical content height in pixels (including `paddingTop` and `paddingBottom`). */
  readonly logicalHeight$: Readable<number>;
  /** `true` when `logicalHeight$` exceeds `maxPhysicalHeight` and compressed scrolling is active. */
  readonly compressed$: Readable<boolean>;
  /** Reactive focused row index (`-1` when unfocused). */
  readonly focusedIndex$: Readable<number>;
  /** Reactive set of currently selected item keys. */
  readonly selectedKeys$: Readable<ReadonlySet<VirtualListKey>>;
  /** Scroll to an exact logical pixel offset. */
  scrollTo(scrollTop: number, smooth?: boolean): void;
  /** Reveal `index` inside the viewport with optional alignment (`"auto" | "top" | "center" | "bottom"`). */
  reveal(index: number, align?: RevealAlign): void;
  /** Update the measured height of a single item in O(log N) while preserving scroll anchor above viewport. */
  updateItemHeight(index: number, height: number): void;
  /** Move keyboard focus to `index` (`-1` clears focus). */
  setFocusedIndex(index: number): void;
  /** Replace the active selection set. */
  setSelection(keys: Iterable<VirtualListKey>): void;
  /** Return the item index covering logical `offset`, or `-1` if empty / before `0`. */
  indexAt(offset: number): number;
  /** Re-render visible rows immediately (e.g. after external height/attribute change). */
  refresh(): void;
}

interface RowSlotData<T> {
  readonly item$_: Writable<T>;
  readonly index$_: Writable<number>;
  attrs_: string[] | null;
  item_: T;
  index_: number;
  total_: number;
  y_: number;
  height_: number;
  gen_: number;
}

const DEFAULT_TEMPLATE_ID = "default";
const EMPTY_SET: ReadonlySet<VirtualListKey> = new Set();
const REBASE_THRESHOLD = 50_000;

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
  readonly isVirtual_: boolean;
  readonly getKey_: (item: T, index: number) => VirtualListKey;
  readonly getTemplateId_: (item: T, index: number) => string;
  readonly rangeMap_: RangeMap;
  readonly height$_: Owned<Writable<number>>;
  readonly reveal_: ScrollReveal;
  readonly scrollable_: Scrollable;
  readonly compression$_: Owned<Readable<ScrollCompressionMetrics>>;
  readonly pool_: TemplatePool<RowSlotData<T>, number>;
  readonly spacer_: HTMLDivElement | null;
  readonly rows_: HTMLDivElement;
  readonly canvas_: HTMLDivElement;
  readonly rendered_ = new Map<VirtualListKey, TemplatePoolHandle<RowSlotData<T>>>();
  readonly keys_: VirtualListKey[] = [];
  items_: readonly T[] = [];
  anchorIndex_ = -1;
  gen_ = 0;
  lastTop_ = 0;
  lastPhys_ = -1;
  lastComp_ = false;
  lastStart_ = -1;
  lastEnd_ = -1;
  origin_ = 0;
  virtualLayer_: boolean;
  fromNative_ = false;
  batching_ = false;

  constructor(props: VirtualListProps<T>) {
    const s = this.scope_;
    this.opts_ = props;
    this.id_ = `embra-vl-${++listIdSeq}`;
    this.selectionMode_ = props.selectionMode ?? "single";
    this.isVirtual_ = props.scrollMode === "virtual";
    this.virtualLayer_ = this.isVirtual_;
    const paddingTop = props.paddingTop ?? 0;
    const paddingBottom = props.paddingBottom ?? 0;
    const maxPhysicalHeight = props.maxPhysicalHeight ?? DEFAULT_MAX_PHYSICAL_SIZE;
    const scrollbarVisibility = props.scrollbarVisibility ?? "auto";
    const scrollbarSize = props.scrollbarSize ?? 10;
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
    this.reveal_ = scrollReveal(s, props.autoHideDelay ?? 800);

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
      templatePool<RowSlotData<T>, number>({
        maxIdle: props.maxIdleTemplates ?? 16,
        create: (templateId, initIndex) => {
          const rowScope = viewScope();
          const initialItem = this.items_[initIndex];
          const item$ = rowScope.use(writable(initialItem));
          const index$ = rowScope.use(writable(initIndex));
          const focused$ = derived([index$, this.focusedIndex$], (idx, focusedIdx) => idx >= 0 && idx === focusedIdx);
          const selected$ = derived(
            [item$, index$, this.selectedKeys$],
            (item, idx, sel) => idx >= 0 && sel.has(this.getKey_(item, idx)),
          );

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
            data: {
              item$_: item$,
              index$_: index$,
              attrs_: null,
              item_: initialItem,
              index_: -1,
              total_: -1,
              y_: NaN,
              height_: NaN,
              gen_: 0,
            },
            dispose: rowScope.dispose,
          };
        },
      }),
    );

    this.spacer_ = this.isVirtual_
      ? null
      : s.h("div", {
          className: "embra-list-spacer",
          attrs: { "aria-hidden": "true", "data-embra-list-spacer": "" },
          style: {
            position: "absolute",
            top: "0",
            left: "0",
            width: "1px",
            pointerEvents: "none",
          },
        });

    this.canvas_ = s.h("div", {
      style: {
        position: "absolute",
        top: "0",
        left: "0",
        right: "0",
      },
    });

    this.rows_ = s.h(
      "div",
      {
        className: "embra-list-rows",
        attrs: { "data-embra-list-rows": "" },
        style: {
          position: this.isVirtual_ ? "sticky" : "absolute",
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
          },
          dblclick: (e) => {
            const idx = this.findRow_(e.target);
            if (idx < 0) return;
            this.opts_.onActivate?.(this.items_[idx], idx, e);
          },
        },
      },
      this.canvas_,
    );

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
          overflowY: this.isVirtual_ ? "hidden" : "auto",
          overflowX: "hidden",
          scrollbarWidth: "none",
        },
        setup: (node, owner) => {
          owner.use(
            trackSize(node, (entry) => {
              const h = Math.round(entry.contentRect.height);
              if (h !== this.height$_.peek()) {
                this.batching_ = true;
                try {
                  this.height$_.set(h);
                  this.update_();
                } finally {
                  this.batching_ = false;
                }
                this.lastTop_ = -1;
                this.syncScroll_(this.scrollTop$.peek());
                this.sync_(false);
              }
            }),
          );
          if (!this.isVirtual_) {
            owner.use(
              listen(
                node,
                "scroll",
                () => {
                  const physical = node.scrollTop;
                  if (Math.abs(physical - this.lastTop_) < 1) return;
                  this.lastTop_ = physical;
                  const logical = physicalToLogical(physical, this.compression$_.peek());
                  this.fromNative_ = true;
                  try {
                    this.scrollable_.setPosition({ scrollTop: logical });
                  } finally {
                    this.fromNative_ = false;
                  }
                  this.reveal_.pulse_();
                },
                { passive: true },
              ),
            );
          }
          owner.use(listen(node, "wheel", this.onWheel_, { passive: false }));
        },
      },
      this.spacer_,
      this.rows_,
    );

    const vBar = s.h(
      Scrollbar({
        orientation: "vertical",
        visibleSize$: this.height$_,
        scrollSize$: this.logicalHeight$,
        scrollPosition$: this.scrollTop$,
        visibility$: SCROLLBAR_VISIBILITY[scrollbarVisibility],
        active$: derived([hovered$, this.reveal_.active$], (h, sc) => h || sc),
        size: scrollbarSize,
        controlsId: `${this.id_}-viewport`,
        onScrollTo: this.scrollTo,
        onWheel: this.onWheel_,
      }),
    );

    const overflowTop$ = derived(this.scrollTop$, (st) => st > 0);
    const overflowBottom$ = derived(
      [this.scrollTop$, this.height$_, this.logicalHeight$],
      (st, h, lh) => lh > h && st + h < lh - 1,
    );

    s.use(
      this.scrollTop$.subscribe(
        (st) => {
          if (!this.fromNative_) {
            this.syncScroll_(st);
          }
          if (!this.batching_) {
            this.sync_(false);
          }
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
          "data-overflow-top": boolAttr(overflowTop$),
          "data-overflow-bottom": boolAttr(overflowBottom$),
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
      vBar,
    );
  }

  readonly scrollTo = (target: number, smooth?: boolean): void => {
    this.scrollable_.setPosition({ scrollTop: target }, { smooth });
    this.reveal_.pulse_();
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
    this.batching_ = true;
    try {
      this.rangeMap_.setSize(index, height);
      this.update_();
      // Keep viewport visually anchored if an item above the visible top changed size.
      if (itemTop + prevHeight <= currentTop) {
        this.scrollable_.setPosition({ scrollTop: currentTop + (height - prevHeight) });
      }
    } finally {
      this.batching_ = false;
    }
    this.syncScroll_(this.scrollTop$.peek());
    this.sync_(true);
  }

  setFocusedIndex(index: number): void {
    const clamped = this.items_.length === 0 || index < 0 ? -1 : Math.min(index, this.items_.length - 1);
    this.focusedIndex$.set(clamped);
  }

  setSelection(keys: Iterable<VirtualListKey>): void {
    this.selectedKeys$.set(new Set(keys));
  }

  indexAt(offset: number): number {
    return this.rangeMap_.indexAt(offset);
  }

  refresh(): void {
    this.sync_(true);
  }

  dispose(): void {
    this.rendered_.clear();
    this.keys_.length = 0;
    this.scope_.dispose();
  }

  sync_(force: boolean): void {
    const vh = this.height$_.peek();
    const st = this.scrollTop$.peek();
    const overscan = this.opts_.overscan ?? 4;
    const total = this.items_.length;

    let start = 0;
    let end = 0;
    if (total > 0 && vh > 0) {
      const vis = this.rangeMap_.range(st, st + vh);
      start = Math.max(0, vis.start - overscan);
      end = Math.min(total, vis.end + overscan);
    }

    const useVirtual = this.isVirtual_ || this.compressed$.peek();
    let rebase = force || useVirtual !== this.virtualLayer_;
    if (useVirtual) {
      if (rebase || Math.abs(st - this.origin_) > REBASE_THRESHOLD) {
        this.origin_ = start < end ? this.rangeMap_.positionAt(start) : 0;
        rebase = true;
      }
      this.canvas_.style.transform = `translate3d(0, ${this.origin_ - st}px, 0)`;
    } else if (rebase) {
      this.origin_ = 0;
      this.canvas_.style.transform = "";
    }
    this.virtualLayer_ = useVirtual;

    if (!rebase && start === this.lastStart_ && end === this.lastEnd_) {
      return;
    }
    this.lastStart_ = start;
    this.lastEnd_ = end;

    const keys = this.keys_;
    const keepGen = (this.gen_ += 2);
    const applyGen = keepGen + 1;
    for (let i = start; i < end; i++) {
      const item = this.items_[i];
      const key = this.getKey_(item, i);
      keys[i - start] = key;
      const existing = this.rendered_.get(key);
      if (existing && existing.data.gen_ !== keepGen && this.getTemplateId_(item, i) === existing.templateId) {
        existing.data.gen_ = keepGen;
      }
    }

    batch(() => {
      this.pool_.transact(() => {
        // Release rows outside the visible range or whose templateId changed
        for (const [key, handle] of this.rendered_) {
          if (handle.data.gen_ !== keepGen) {
            this.rendered_.delete(key);
            handle.data.index_ = -1;
            handle.data.index$_.set(-1);
            this.pool_.release(handle);
          }
        }

        // Acquire & position rows inside [start, end) with O(1) incremental offset accumulation
        let top = start < end ? this.rangeMap_.positionAt(start) : 0;
        const origin = this.origin_;
        for (let i = start; i < end; i++) {
          const item = this.items_[i];
          const height = this.rangeMap_.sizeAt(i);
          const key = keys[i - start];
          let handle = this.rendered_.get(key);
          if (__DEV__ && handle && handle.data.gen_ === applyGen) {
            throw new Error(`VirtualList: duplicate key "${String(key)}"`);
          }
          if (!handle) {
            handle = this.pool_.acquire(this.getTemplateId_(item, i), i);
            this.rendered_.set(key, handle);
            if (!handle.connected) {
              this.canvas_.appendChild(handle.el);
            }
          }
          handle.data.gen_ = applyGen;
          this.applyRow_(handle, i, item, total, top - origin, height, force);
          top += height;
        }
      });
    });
  }

  renderer_(templateId: string): VirtualRowRenderer<T> {
    const renderer = this.opts_.templates?.[templateId] ?? this.opts_.renderRow;
    if (!renderer) {
      throw new Error(`VirtualList: no renderer found for template "${templateId}"`);
    }
    return renderer;
  }

  syncScroll_(logicalTop: number): void {
    if (this.isVirtual_) return;
    const targetPhysical = Math.round(logicalToPhysical(logicalTop, this.compression$_.peek()));
    if (Math.abs(this.lastTop_ - targetPhysical) >= 1) {
      this.lastTop_ = targetPhysical;
      this.viewport.scrollTop = targetPhysical;
    }
  }

  applyRow_(
    handle: TemplatePoolHandle<RowSlotData<T>>,
    index: number,
    item: T,
    total: number,
    y: number,
    height: number,
    forceAttrs: boolean,
  ): void {
    const rowEl = handle.el;
    const data = handle.data;

    if (data.y_ !== y) {
      data.y_ = y;
      rowEl.style.transform = `translate3d(0, ${y}px, 0)`;
    }
    if (data.height_ !== height) {
      data.height_ = height;
      rowEl.style.height = `${height}px`;
    }

    const indexChanged = data.index_ !== index;
    if (indexChanged) {
      data.index_ = index;
      rowEl.id = `${this.id_}-row-${index}`;
      rowEl.setAttribute("data-index", String(index));
      rowEl.setAttribute("aria-posinset", String(index + 1));
      data.index$_.set(index);
    }

    const totalChanged = data.total_ !== total;
    if (totalChanged) {
      data.total_ = total;
      rowEl.setAttribute("aria-setsize", String(total));
    }

    const itemChanged = data.item_ !== item;
    if (itemChanged) {
      data.item_ = item;
      data.item$_.set(item);
    }

    if (this.opts_.getRowAttrs && (forceAttrs || indexChanged || itemChanged || totalChanged)) {
      const attrs = this.opts_.getRowAttrs(item, index, total);
      const prev = data.attrs_;
      if (prev) {
        for (let i = prev.length - 1; i >= 0; i--) {
          const oldKey = prev[i];
          if (attrs[oldKey] === undefined) {
            rowEl.removeAttribute(oldKey);
          }
        }
        prev.length = 0;
      }
      let next = prev;
      for (const attrName in attrs) {
        const val = attrs[attrName];
        if (val !== undefined) {
          rowEl.setAttribute(attrName, val);
          if (!next) next = data.attrs_ = [];
          next.push(attrName);
        }
      }
    }
  }

  update_(): void {
    const totalLogical = this.rangeMap_.totalSize + (this.opts_.paddingBottom ?? 0);
    const vh = this.height$_.peek();
    this.logicalHeight$.set(totalLogical);
    this.scrollable_.setDimensions({ height: vh, scrollHeight: totalLogical });
    if (this.spacer_) {
      const m = this.compression$_.peek();
      const phys = m.physicalSize;
      const comp = m.compressed;
      if (phys !== this.lastPhys_ || comp !== this.lastComp_) {
        this.lastPhys_ = phys;
        this.lastComp_ = comp;
        const px = `${phys}px`;
        this.spacer_.style.height = px;
        this.rows_.style.position = comp ? "sticky" : "absolute";
        this.rows_.style.height = comp ? "100%" : px;
      }
    }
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
  }

  readonly setItems_ = (nextItems: readonly T[]): void => {
    this.items_ = nextItems;
    const itemHeight = this.opts_.itemHeight;
    this.rangeMap_.reset(
      nextItems.length,
      typeof itemHeight === "number" ? itemHeight : (i) => itemHeight(nextItems[i], i),
    );

    if (this.focusedIndex$.peek() >= nextItems.length) {
      this.focusedIndex$.set(nextItems.length - 1);
    }
    if (this.anchorIndex_ >= nextItems.length) {
      this.anchorIndex_ = nextItems.length - 1;
    }

    this.batching_ = true;
    try {
      this.update_();
    } finally {
      this.batching_ = false;
    }
    this.syncScroll_(this.scrollTop$.peek());
    this.sync_(true);
  };

  readonly onWheel_ = (e: WheelEvent): void => {
    const m = this.compression$_.peek();
    if ((!this.isVirtual_ && !m.compressed) || m.maxLogicalScroll === 0) return;
    e.preventDefault();
    const deltaY = e.deltaMode === 1 ? e.deltaY * 28 : e.deltaMode === 2 ? e.deltaY * m.viewportSize : e.deltaY;
    this.scrollable_.scrollBy({ scrollTop: deltaY }, { smooth: true });
    this.reveal_.pulse_();
  };
}

/**
 * High-performance virtualized list built on {@link rangeMap}, {@link templatePool},
 * {@link computeScrollCompression}, {@link scrollable}, and {@link Scrollbar}.
 *
 * Uses native compositor 1:1 scrolling below `maxPhysicalHeight` and seamlessly engages
 * compressed single-canvas scrolling above it (supporting millions of rows), with keyed
 * DOM identity preservation and derived row focus/selection reactivity.
 *
 * DOM attributes: root `el` sets `data-embra-list`, `data-compressed`, `data-overflow-top`,
 * `data-overflow-bottom` (`"true" | "false"`), `role` (default `"listbox"`), `aria-activedescendant`,
 * and `aria-multiselectable` (when `selectionMode === "multiple"`). Inner containers carry
 * `data-embra-list-viewport`, `data-embra-list-rows`, and `data-embra-list-spacer` (native mode).
 * Each row wrapper carries `data-embra-list-row`, `data-index`, `data-focused`, `data-selected`,
 * `aria-selected` (unless `selectionMode === "none"`), `aria-posinset`, and `aria-setsize`.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (mechanical base) or
 * `@embra/ui/styles.css` (frameless list/row states + full visual system; wrap in `.embra-panel`
 * when you want outer card chrome).
 */
export function VirtualList<T>(props: VirtualListProps<T>): VirtualList {
  return new VirtualListImpl(props);
}
