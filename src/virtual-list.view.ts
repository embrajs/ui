import { scopeOne, timeout } from "@embra/disposable";
import { listen, trackSize, type View, type ViewScope, view, viewScope } from "@embra/dom";
import { batch, derived, type Readable, type Writable, writable } from "@embra/reactivity";
import {
  type AriaRole,
  computeScrollCompression,
  createScrollable,
  DEFAULT_MAX_PHYSICAL_SIZE,
  logicalToPhysical,
  physicalToLogical,
  RangeMap,
  Scrollbar,
  type ScrollbarVisibility,
  type ScrollCompressionMetrics,
  TemplatePool,
  type TemplatePoolHandle,
} from "@embra/ui/primitives";

/** Stable identity key for a {@link VirtualList} item. */
export type VirtualListKey = string | number;

/** Scrolling engine strategy for {@link VirtualList}. */
export type VirtualScrollMode = "auto" | "native" | "virtual";

/** Reveal alignment for {@link VirtualListView.reveal}. */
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

/** View and imperative controller returned by {@link VirtualList}. */
export interface VirtualListView extends View<HTMLDivElement> {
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
  readonly item$: Writable<T>;
  readonly index$: Writable<number>;
  readonly focused$: Writable<boolean>;
  readonly selected$: Writable<boolean>;
  readonly extraAttrKeys: Set<string>;
}

const DEFAULT_TEMPLATE_ID = "default";
const EMPTY_SET: ReadonlySet<VirtualListKey> = new Set();

let listIdSeq = 0;

/**
 * High-performance virtualized list built on {@link RangeMap}, {@link TemplatePool},
 * {@link computeScrollCompression}, {@link createScrollable}, and {@link Scrollbar}.
 *
 * Uses native 1:1 scrolling for normal lists and seamlessly engages compressed scrolling
 * when logical content height exceeds `maxPhysicalHeight` (supporting millions of rows).
 */
export function VirtualList<T>(props: VirtualListProps<T>): VirtualListView {
  const listDomId = `embra-vl-${++listIdSeq}`;
  const selectionMode = props.selectionMode ?? "single";
  const overscan = props.overscan ?? 4;
  const paddingTop = props.paddingTop ?? 0;
  const paddingBottom = props.paddingBottom ?? 0;
  const scrollMode = props.scrollMode ?? "auto";
  const smoothScrollDuration = props.smoothScrollDuration ?? 0;
  const maxPhysicalHeight = props.maxPhysicalHeight ?? DEFAULT_MAX_PHYSICAL_SIZE;
  const scrollbarVisibility = props.scrollbarVisibility ?? "auto";
  const scrollbarSize = props.scrollbarSize ?? 10;
  const shadows = props.shadows ?? true;
  const role = props.role ?? "listbox";
  const rowRole = props.rowRole ?? (role === "listbox" ? "option" : "listitem");
  const getKey = props.getKey ?? ((_item: T, index: number) => index);
  const getTemplateId = props.getTemplateId ?? (() => DEFAULT_TEMPLATE_ID);

  let viewportEl!: HTMLDivElement;
  let scrollTopSignal!: Readable<number>;
  let logicalHeightSignal!: Readable<number>;
  let compressedSignal!: Readable<boolean>;
  let focusedIndexSignal!: Readable<number>;
  let selectedKeysSignal!: Readable<ReadonlySet<VirtualListKey>>;
  let scrollToFn!: (scrollTop: number, smooth?: boolean) => void;
  let revealFn!: (index: number, align?: RevealAlign) => void;
  let updateItemHeightFn!: (index: number, height: number) => void;
  let setFocusedIndexFn!: (index: number) => void;
  let setSelectionFn!: (keys: Iterable<VirtualListKey>) => void;
  let refreshFn!: () => void;

  const v = view(
    (s) => {
      const rangeMap = new RangeMap(paddingTop);
      const viewportHeight$ = s.use(writable(props.initialHeight ?? 0));
      const logicalHeight$ = s.use(writable(paddingTop + paddingBottom));
      const focusedIndex$ = s.use(writable(-1));
      const selectedKeys$ = s.use(writable<ReadonlySet<VirtualListKey>>(EMPTY_SET));
      const hovered$ = s.use(writable(false));
      const scrolling$ = s.use(writable(false));
      const vis$ = s.use(writable<ScrollbarVisibility>(scrollbarVisibility));
      const hideTimer = s.use(scopeOne());

      const scrollable = s.use(
        createScrollable({
          forceIntegerValues: false,
          smoothScrollDuration,
        }),
      );

      const compression$ = derived([logicalHeight$, viewportHeight$], (lh, vh) =>
        computeScrollCompression(lh, vh, maxPhysicalHeight),
      );
      const compressed$ = derived(compression$, (m) => m.compressed);
      const scrollTop$ = scrollable.scrollTop$;

      scrollTopSignal = scrollTop$;
      logicalHeightSignal = logicalHeight$;
      compressedSignal = compressed$;
      focusedIndexSignal = focusedIndex$;
      selectedKeysSignal = selectedKeys$;

      let items: readonly T[] = [];
      let anchorIndex = -1;
      let lastSyncedPhysicalTop = 0;
      let pendingItem!: T;
      let pendingIndex = 0;

      const rendered = new Map<number, TemplatePoolHandle<RowSlotData<T>>>();

      const resolveRenderer = (templateId: string): VirtualRowRenderer<T> => {
        const renderer = props.templates?.[templateId] ?? props.renderRow;
        if (!renderer) {
          throw new Error(`VirtualList: no renderer found for template "${templateId}"`);
        }
        return renderer;
      };

      const pool = s.use(
        new TemplatePool<RowSlotData<T>>({
          maxIdle: props.maxIdleTemplates ?? 16,
          create: (templateId) => {
            const rowScope = viewScope({ name: `VirtualRow:${templateId}` });
            const item$ = rowScope.use(writable(pendingItem));
            const index$ = rowScope.use(writable(pendingIndex));
            const focused$ = rowScope.use(writable(false));
            const selected$ = rowScope.use(writable(false));
            const extraAttrKeys = new Set<string>();

            const renderer = resolveRenderer(templateId);
            let contentNode: Node;
            try {
              const built = renderer(rowScope, { item$, index$, focused$, selected$ });
              contentNode = built instanceof Node ? built : rowScope.h(built);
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
                  "data-focused": derived(focused$, (f) => (f ? "true" : "false")),
                  "data-selected": derived(selected$, (sel) => (sel ? "true" : "false")),
                  "aria-selected":
                    selectionMode === "none" ? undefined : derived(selected$, (sel) => (sel ? "true" : "false")),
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
              data: { item$, index$, focused$, selected$, extraAttrKeys },
              dispose: rowScope.dispose,
            };
          },
        }),
      );

      let rowsLayer!: HTMLDivElement;

      const revealScrollbar = () => {
        scrolling$.set(true);
        hideTimer.use(timeout(() => scrolling$.set(false), 800));
      };

      const useVirtualWheel = (m: ScrollCompressionMetrics): boolean => scrollMode === "virtual" || m.compressed;

      const syncNativeScrollTop = (logicalTop: number) => {
        const m = compression$.peek();
        const targetPhysical = Math.round(logicalToPhysical(logicalTop, m));
        lastSyncedPhysicalTop = targetPhysical;
        if (Math.abs(viewportEl.scrollTop - targetPhysical) >= 1) {
          viewportEl.scrollTop = targetPhysical;
        }
      };

      const applyRowWrapper = (
        handle: TemplatePoolHandle<RowSlotData<T>>,
        index: number,
        item: T,
        logicalScrollTop: number,
        focusedIdx: number,
        selected: ReadonlySet<VirtualListKey>,
      ) => {
        const top = rangeMap.positionAt(index);
        const height = rangeMap.sizeAt(index);
        const y = top - logicalScrollTop;
        const el = handle.el;
        el.id = `${listDomId}-row-${index}`;
        el.style.height = `${height}px`;
        el.style.transform = `translate3d(0, ${y}px, 0)`;
        el.setAttribute("data-index", String(index));
        el.setAttribute("aria-setsize", String(items.length));
        el.setAttribute("aria-posinset", String(index + 1));

        const key = getKey(item, index);
        const data = handle.data;
        data.item$.set(item);
        data.index$.set(index);
        data.focused$.set(index === focusedIdx);
        data.selected$.set(selected.has(key));

        if (props.getRowAttrs) {
          const attrs = props.getRowAttrs(item, index, items.length);
          for (const oldKey of data.extraAttrKeys) {
            if (!(oldKey in attrs) || attrs[oldKey] === undefined) {
              el.removeAttribute(oldKey);
              data.extraAttrKeys.delete(oldKey);
            }
          }
          for (const attrName in attrs) {
            const val = attrs[attrName];
            if (val !== undefined) {
              el.setAttribute(attrName, val);
              data.extraAttrKeys.add(attrName);
            }
          }
        }
      };

      const renderVisible = () => {
        const vh = viewportHeight$.peek();
        const st = scrollTop$.peek();
        const focusedIdx = focusedIndex$.peek();
        const selected = selectedKeys$.peek();

        let start = 0;
        let end = 0;
        if (items.length > 0 && vh > 0) {
          const vis = rangeMap.range(st, st + vh);
          start = Math.max(0, vis.start - overscan);
          end = Math.min(items.length, vis.end + overscan);
        }

        batch(() => {
          pool.transact(() => {
            // Release rows outside the visible range or whose templateId changed
            for (const [idx, handle] of rendered) {
              if (idx < start || idx >= end || getTemplateId(items[idx], idx) !== handle.templateId) {
                rendered.delete(idx);
                pool.release(handle);
              }
            }

            // Acquire & position rows inside [start, end)
            for (let i = start; i < end; i++) {
              const item = items[i];
              let handle = rendered.get(i);
              if (!handle) {
                pendingItem = item;
                pendingIndex = i;
                handle = pool.acquire(getTemplateId(item, i));
                rendered.set(i, handle);
                if (!handle.connected) {
                  rowsLayer.appendChild(handle.el);
                }
              }
              applyRowWrapper(handle, i, item, st, focusedIdx, selected);
            }
          });
        });
      };

      const updateDimensions = () => {
        const totalLogical = rangeMap.totalSize + paddingBottom;
        const vh = viewportHeight$.peek();
        logicalHeight$.set(totalLogical);
        scrollable.setDimensions({ height: vh, scrollHeight: totalLogical });
      };

      const rebuildItems = (nextItems: readonly T[]) => {
        items = nextItems;
        if (typeof props.itemHeight === "number") {
          rangeMap.resetUniform(nextItems.length, props.itemHeight);
        } else {
          const heights = new Array<number>(nextItems.length);
          for (let i = 0; i < nextItems.length; i++) {
            heights[i] = props.itemHeight(nextItems[i], i);
          }
          rangeMap.splice(0, rangeMap.count, heights);
        }

        if (focusedIndex$.peek() >= nextItems.length) {
          focusedIndex$.set(nextItems.length - 1);
        }

        updateDimensions();
        syncNativeScrollTop(scrollTop$.peek());
        renderVisible();
      };

      const scrollToLogical = (target: number, smooth?: boolean) => {
        scrollable.setPosition({ scrollTop: target }, { smooth });
        syncNativeScrollTop(scrollable.getPosition().scrollTop);
        revealScrollbar();
      };

      const reveal = (index: number, align: RevealAlign = "auto") => {
        if (index < 0 || index >= items.length) return;
        const vh = viewportHeight$.peek();
        if (vh <= 0) return;

        const itemTop = rangeMap.positionAt(index);
        const itemHeight = rangeMap.sizeAt(index);
        const itemBottom = itemTop + itemHeight;
        const currentTop = scrollTop$.peek();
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
          scrollToLogical(target, false);
        }
      };

      const setFocusedIndex = (index: number) => {
        const clamped = items.length === 0 || index < 0 ? -1 : Math.min(index, items.length - 1);
        focusedIndex$.set(clamped);
        renderVisible();
      };

      const setSelection = (keys: Iterable<VirtualListKey>) => {
        selectedKeys$.set(new Set(keys));
        renderVisible();
      };

      const selectAtIndex = (index: number, event: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }) => {
        if (selectionMode === "none" || index < 0 || index >= items.length) return;
        const key = getKey(items[index], index);

        if (selectionMode === "single") {
          anchorIndex = index;
          selectedKeys$.set(new Set([key]));
          return;
        }

        const next = new Set(selectedKeys$.peek());
        if (event.shiftKey && anchorIndex >= 0) {
          const from = Math.min(anchorIndex, index);
          const to = Math.max(anchorIndex, index);
          next.clear();
          for (let i = from; i <= to; i++) {
            next.add(getKey(items[i], i));
          }
        } else if (event.ctrlKey || event.metaKey) {
          anchorIndex = index;
          if (next.has(key)) {
            next.delete(key);
          } else {
            next.add(key);
          }
        } else {
          anchorIndex = index;
          next.clear();
          next.add(key);
        }
        selectedKeys$.set(next);
      };

      const updateItemHeight = (index: number, height: number) => {
        if (index < 0 || index >= items.length) return;
        const prevHeight = rangeMap.sizeAt(index);
        if (prevHeight === height) return;

        const currentTop = scrollTop$.peek();
        const itemTop = rangeMap.positionAt(index);
        rangeMap.setSize(index, height);
        updateDimensions();

        // Keep viewport visually anchored if an item above the visible top changed size.
        if (itemTop + prevHeight <= currentTop) {
          scrollToLogical(currentTop + (height - prevHeight), false);
        }
        renderVisible();
      };

      scrollToFn = scrollToLogical;
      revealFn = reveal;
      updateItemHeightFn = updateItemHeight;
      setFocusedIndexFn = setFocusedIndex;
      setSelectionFn = setSelection;
      refreshFn = renderVisible;

      const spacer = s.h("div", {
        className: "embra-list-spacer",
        attrs: { "aria-hidden": "true", "data-embra-list-spacer": "" },
        style: {
          position: "absolute",
          top: "0",
          left: "0",
          width: "1px",
          height: derived(compression$, (m) => `${m.physicalSize}px`),
          pointerEvents: "none",
        },
      });

      const findRowIndexFromEvent = (target: EventTarget | null): number => {
        let cur = target as HTMLElement | null;
        while (cur && cur !== rowsLayer) {
          const attr = cur.getAttribute("data-index");
          if (attr !== null) return Number(attr);
          cur = cur.parentElement;
        }
        return -1;
      };

      rowsLayer = s.h("div", {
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
            const idx = findRowIndexFromEvent(e.target);
            if (idx < 0) return;
            batch(() => {
              focusedIndex$.set(idx);
              selectAtIndex(idx, e);
            });
            renderVisible();
          },
          dblclick: (e) => {
            const idx = findRowIndexFromEvent(e.target);
            if (idx < 0) return;
            props.onActivate?.(items[idx], idx, e);
          },
        },
      });

      const handleWheel = (e: WheelEvent) => {
        const m = compression$.peek();
        if (!useVirtualWheel(m) || m.maxLogicalScroll === 0) return;
        e.preventDefault();
        const deltaY = e.deltaMode === 1 ? e.deltaY * 28 : e.deltaMode === 2 ? e.deltaY * m.viewportSize : e.deltaY;
        scrollable.scrollBy({ scrollTop: deltaY }, { smooth: smoothScrollDuration > 0 });
        syncNativeScrollTop(scrollable.getPosition().scrollTop);
        revealScrollbar();
      };

      viewportEl = s.h(
        "div",
        {
          id: `${listDomId}-viewport`,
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
                if (h !== viewportHeight$.peek()) {
                  viewportHeight$.set(h);
                  updateDimensions();
                  syncNativeScrollTop(scrollTop$.peek());
                  renderVisible();
                }
              }),
            );
            owner.use(
              listen(
                node,
                "scroll",
                () => {
                  const physical = node.scrollTop;
                  if (Math.abs(physical - lastSyncedPhysicalTop) < 1) return;
                  lastSyncedPhysicalTop = physical;
                  const m = compression$.peek();
                  const logical = physicalToLogical(physical, m);
                  scrollable.setPosition({ scrollTop: logical });
                  revealScrollbar();
                },
                { passive: true },
              ),
            );
            owner.use(listen(node, "wheel", handleWheel, { passive: false }));
          },
        },
        spacer,
        rowsLayer,
      );

      const vBar = s.h(
        Scrollbar({
          orientation: "vertical",
          visibleSize$: viewportHeight$,
          scrollSize$: logicalHeight$,
          scrollPosition$: scrollTop$,
          visibility$: vis$,
          active$: derived([hovered$, scrolling$], (h, sc) => h || sc),
          size: scrollbarSize,
          controlsId: `${listDomId}-viewport`,
          onScrollTo: (pos, smooth) => scrollToLogical(pos, smooth),
          onWheel: handleWheel,
        }),
      );

      const topShadow = shadows
        ? s.h("div", {
            className: "embra-scroll-shadow embra-scroll-shadow-top",
            attrs: {
              "aria-hidden": "true",
              "data-embra-scroll-shadow": "top",
              "data-visible": derived(scrollTop$, (st) => (st > 0 ? "true" : "false")),
            },
            style: { position: "absolute", top: "0", left: "0", right: "0", pointerEvents: "none" },
          })
        : null;

      // Subscribe to scrollTop changes (including smooth animation ticks) -> renderVisible + sync native scroll
      s.use(
        scrollTop$.subscribe(
          (st) => {
            if (scrollable.state$.peek().inSmoothScrolling) {
              syncNativeScrollTop(st);
            }
            renderVisible();
          },
          { sync: true, immediate: false },
        ),
      );

      // Subscribe to reactive items$
      s.use(
        props.items$.subscribe(
          (next) => {
            rebuildItems(next);
          },
          { sync: true },
        ),
      );

      const moveFocus = (nextIndex: number, event: KeyboardEvent) => {
        const clamped = Math.max(0, Math.min(nextIndex, items.length - 1));
        batch(() => {
          focusedIndex$.set(clamped);
          if (selectionMode !== "none") {
            selectAtIndex(clamped, event);
          }
        });
        reveal(clamped, "auto");
        renderVisible();
      };

      return s.h(
        "div",
        {
          id: listDomId,
          className: props.className ? `embra-list ${props.className}` : "embra-list",
          tabIndex: 0,
          attrs: {
            role,
            "aria-label": props.ariaLabel,
            "aria-multiselectable": selectionMode === "multiple" ? "true" : undefined,
            "aria-activedescendant": derived(focusedIndex$, (idx) =>
              idx >= 0 ? `${listDomId}-row-${idx}` : undefined,
            ),
            "data-embra-list": "",
            "data-compressed": derived(compressed$, (c) => (c ? "true" : "false")),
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
              const cur = focusedIndex$.peek();
              if (props.onKeyDown?.(e, cur)) return;
              if (items.length === 0) return;

              const vh = viewportHeight$.peek();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                moveFocus(cur < 0 ? 0 : cur + 1, e);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                moveFocus(cur <= 0 ? 0 : cur - 1, e);
              } else if (e.key === "Home") {
                e.preventDefault();
                moveFocus(0, e);
              } else if (e.key === "End") {
                e.preventDefault();
                moveFocus(items.length - 1, e);
              } else if (e.key === "PageDown") {
                e.preventDefault();
                const curPos = cur >= 0 ? rangeMap.positionAt(cur) : scrollTop$.peek();
                const next = Math.min(items.length - 1, rangeMap.indexAt(curPos + Math.max(1, vh)));
                moveFocus(next, e);
              } else if (e.key === "PageUp") {
                e.preventDefault();
                const curPos = cur >= 0 ? rangeMap.positionAt(cur) : scrollTop$.peek();
                const next = Math.max(0, rangeMap.indexAt(Math.max(0, curPos - Math.max(1, vh))));
                moveFocus(next, e);
              } else if (e.key === "Enter" && cur >= 0 && cur < items.length) {
                e.preventDefault();
                props.onActivate?.(items[cur], cur, e);
              }
            },
          },
        },
        viewportEl,
        topShadow,
        vBar,
      );
    },
    { name: "VirtualList" },
  );

  return {
    el: v.el,
    viewport: viewportEl,
    scrollTop$: scrollTopSignal,
    logicalHeight$: logicalHeightSignal,
    compressed$: compressedSignal,
    focusedIndex$: focusedIndexSignal,
    selectedKeys$: selectedKeysSignal,
    scrollTo: scrollToFn,
    reveal: revealFn,
    updateItemHeight: updateItemHeightFn,
    setFocusedIndex: setFocusedIndexFn,
    setSelection: setSelectionFn,
    refresh: refreshFn,
    dispose: v.dispose,
  };
}
