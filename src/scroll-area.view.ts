import { scopeOne, timeout } from "@embra/disposable";
import { type HChild, listen, trackSize, type View, view } from "@embra/dom";
import { batch, derived, type Readable, writable } from "@embra/reactivity";
import { Scrollbar, type ScrollbarVisibility } from "@embra/ui/primitives";

/** Props for {@link ScrollArea}. */
export interface ScrollAreaProps {
  /** Vertical scrollbar mode. Defaults to `"auto"`. */
  readonly vertical?: ScrollbarVisibility;
  /** Horizontal scrollbar mode. Defaults to `"hidden"`. */
  readonly horizontal?: ScrollbarVisibility;
  /** Render edge scroll shadows when content overflows. Defaults to `true`. */
  readonly shadows?: boolean;
  /** Overlay scrollbar thickness in pixels. Defaults to `10`. */
  readonly scrollbarSize?: number;
  /** Minimum thumb length in pixels. Defaults to `20`. */
  readonly minThumbSize?: number;
  /** Delay in milliseconds before auto-hiding scrollbars after scrolling stops. Defaults to `800`. */
  readonly autoHideDelay?: number;
  /** Optional `id` applied to the scrollable viewport element (referenced by `aria-controls`). */
  readonly viewportId?: string;
  readonly className?: string;
  readonly onScroll?: (pos: { readonly scrollTop: number; readonly scrollLeft: number }) => void;
}

/** View returned by {@link ScrollArea}. */
export interface ScrollAreaView extends View<HTMLDivElement> {
  /** Native scrollable viewport element. */
  readonly viewport: HTMLDivElement;
  readonly scrollTop$: Readable<number>;
  readonly scrollLeft$: Readable<number>;
  /** Programmatically scroll the viewport. */
  scrollTo(options: { top?: number; left?: number; smooth?: boolean }): void;
  /** Re-read DOM dimensions and scroll offsets immediately. */
  refresh(): void;
}

/**
 * Lightweight native scroll container enhanced with overlay {@link Scrollbar}s and edge scroll shadows.
 *
 * Preserves 100% native trackpad inertia, touch scrolling, zoom, and accessibility while replacing
 * inconsistent OS scrollbars with uniform overlay thumbs.
 */
export function ScrollArea(props: ScrollAreaProps, ...children: HChild[]): ScrollAreaView {
  const verticalMode = props.vertical ?? "auto";
  const horizontalMode = props.horizontal ?? "hidden";
  const shadows = props.shadows ?? true;
  const scrollbarSize = props.scrollbarSize ?? 10;
  const autoHideDelay = props.autoHideDelay ?? 800;

  let viewportEl!: HTMLDivElement;
  let scrollTopSignal!: Readable<number>;
  let scrollLeftSignal!: Readable<number>;
  let refreshFn!: () => void;

  const v = view(
    (s) => {
      const width$ = s.use(writable(0));
      const height$ = s.use(writable(0));
      const scrollWidth$ = s.use(writable(0));
      const scrollHeight$ = s.use(writable(0));
      const scrollTop$ = s.use(writable(0));
      const scrollLeft$ = s.use(writable(0));
      scrollTopSignal = scrollTop$;
      scrollLeftSignal = scrollLeft$;

      const hovered$ = s.use(writable(false));
      const scrolling$ = s.use(writable(false));
      const hideTimer = s.use(scopeOne());

      const vVis$ = s.use(writable<ScrollbarVisibility>(verticalMode));
      const hVis$ = s.use(writable<ScrollbarVisibility>(horizontalMode));

      const revealTemporarily = () => {
        scrolling$.set(true);
        hideTimer.use(timeout(() => scrolling$.set(false), autoHideDelay));
      };

      const vNeeded$ = derived([height$, scrollHeight$], (h, sh) => verticalMode !== "hidden" && sh > h);
      const hNeeded$ = derived([width$, scrollWidth$], (w, sw) => horizontalMode !== "hidden" && sw > w);
      const vOpposite$ = derived(hNeeded$, (needed) => (needed ? scrollbarSize : 0));
      const hOpposite$ = derived(vNeeded$, (needed) => (needed ? scrollbarSize : 0));
      const active$ = derived([hovered$, scrolling$], (h, sc) => h || sc);

      const hasTopShadow$ = derived(scrollTop$, (top) => top > 0);
      const hasBottomShadow$ = derived([scrollTop$, height$, scrollHeight$], (t, h, sh) => sh > h && t + h < sh - 1);
      const hasLeftShadow$ = derived(scrollLeft$, (left) => left > 0);
      const hasRightShadow$ = derived([scrollLeft$, width$, scrollWidth$], (l, w, sw) => sw > w && l + w < sw - 1);

      const syncMetrics = () => {
        batch(() => {
          width$.set(viewportEl.clientWidth);
          height$.set(viewportEl.clientHeight);
          scrollWidth$.set(viewportEl.scrollWidth);
          scrollHeight$.set(viewportEl.scrollHeight);
          scrollTop$.set(viewportEl.scrollTop);
          scrollLeft$.set(viewportEl.scrollLeft);
        });
      };
      refreshFn = syncMetrics;

      const content = s.h(
        "div",
        {
          className: "embra-scroll-content",
          attrs: { "data-embra-scroll-content": "" },
          style: {
            minWidth: "100%",
            width: horizontalMode === "hidden" ? "100%" : "max-content",
          },
          setup: (node, owner) => {
            owner.use(trackSize(node, syncMetrics));
          },
        },
        children,
      );

      viewportEl = s.h(
        "div",
        {
          id: props.viewportId,
          className: "embra-scroll-viewport",
          attrs: { "data-embra-scroll-viewport": "" },
          style: {
            width: "100%",
            height: "100%",
            overflowY: verticalMode === "hidden" ? "hidden" : "auto",
            overflowX: horizontalMode === "hidden" ? "hidden" : "auto",
            scrollbarWidth: "none",
          },
          setup: (node, owner) => {
            owner.use(trackSize(node, syncMetrics));
            owner.use(
              listen(
                node,
                "scroll",
                () => {
                  const top = node.scrollTop;
                  const left = node.scrollLeft;
                  batch(() => {
                    scrollTop$.set(top);
                    scrollLeft$.set(left);
                  });
                  revealTemporarily();
                  props.onScroll?.({ scrollTop: top, scrollLeft: left });
                },
                { passive: true },
              ),
            );
          },
        },
        content,
      );

      const scrollVertical = (pos: number, smooth?: boolean) => {
        if (smooth && typeof viewportEl.scrollTo === "function") {
          viewportEl.scrollTo({ top: pos, behavior: "smooth" });
        } else {
          viewportEl.scrollTop = pos;
        }
        scrollTop$.set(viewportEl.scrollTop);
      };

      const scrollHorizontal = (pos: number, smooth?: boolean) => {
        if (smooth && typeof viewportEl.scrollTo === "function") {
          viewportEl.scrollTo({ left: pos, behavior: "smooth" });
        } else {
          viewportEl.scrollLeft = pos;
        }
        scrollLeft$.set(viewportEl.scrollLeft);
      };

      const vBar =
        verticalMode !== "hidden"
          ? s.h(
              Scrollbar({
                orientation: "vertical",
                visibleSize$: height$,
                scrollSize$: scrollHeight$,
                scrollPosition$: scrollTop$,
                oppositeSize$: vOpposite$,
                visibility$: vVis$,
                active$,
                size: scrollbarSize,
                minThumbSize: props.minThumbSize,
                controlsId: props.viewportId,
                onScrollTo: scrollVertical,
              }),
            )
          : null;

      const hBar =
        horizontalMode !== "hidden"
          ? s.h(
              Scrollbar({
                orientation: "horizontal",
                visibleSize$: width$,
                scrollSize$: scrollWidth$,
                scrollPosition$: scrollLeft$,
                oppositeSize$: hOpposite$,
                visibility$: hVis$,
                active$,
                size: scrollbarSize,
                minThumbSize: props.minThumbSize,
                controlsId: props.viewportId,
                onScrollTo: scrollHorizontal,
              }),
            )
          : null;

      const shadowTop = shadows
        ? s.h("div", {
            className: "embra-scroll-shadow embra-scroll-shadow-top",
            attrs: {
              "aria-hidden": "true",
              "data-embra-scroll-shadow": "top",
              "data-visible": derived(hasTopShadow$, (b) => (b ? "true" : "false")),
            },
            style: { position: "absolute", top: "0", left: "0", right: "0", pointerEvents: "none" },
          })
        : null;

      const shadowLeft = shadows
        ? s.h("div", {
            className: "embra-scroll-shadow embra-scroll-shadow-left",
            attrs: {
              "aria-hidden": "true",
              "data-embra-scroll-shadow": "left",
              "data-visible": derived(hasLeftShadow$, (b) => (b ? "true" : "false")),
            },
            style: { position: "absolute", top: "0", bottom: "0", left: "0", pointerEvents: "none" },
          })
        : null;

      return s.h(
        "div",
        {
          className: props.className ? `embra-scroll-area ${props.className}` : "embra-scroll-area",
          attrs: {
            "data-embra-scroll-area": "",
            "data-shadow-top": shadows ? derived(hasTopShadow$, (b) => (b ? "true" : "false")) : undefined,
            "data-shadow-bottom": shadows ? derived(hasBottomShadow$, (b) => (b ? "true" : "false")) : undefined,
            "data-shadow-left": shadows ? derived(hasLeftShadow$, (b) => (b ? "true" : "false")) : undefined,
            "data-shadow-right": shadows ? derived(hasRightShadow$, (b) => (b ? "true" : "false")) : undefined,
          },
          style: {
            position: "relative",
            width: "100%",
            height: "100%",
            overflow: "hidden",
          },
          on: {
            pointerenter: () => hovered$.set(true),
            pointerleave: () => hovered$.set(false),
          },
        },
        viewportEl,
        shadowTop,
        shadowLeft,
        vBar,
        hBar,
      );
    },
    { name: "ScrollArea" },
  );

  return {
    el: v.el,
    viewport: viewportEl,
    scrollTop$: scrollTopSignal,
    scrollLeft$: scrollLeftSignal,
    scrollTo({ top, left, smooth }) {
      if (smooth && typeof viewportEl.scrollTo === "function") {
        viewportEl.scrollTo({ top, left, behavior: "smooth" });
      } else {
        if (top !== undefined) viewportEl.scrollTop = top;
        if (left !== undefined) viewportEl.scrollLeft = left;
      }
      refreshFn();
    },
    refresh: refreshFn,
    dispose: v.dispose,
  };
}
