import { type ScopeOne, scopeOne, timeout } from "@embra/disposable";
import { type HChild, listen, trackSize, type View, viewScope } from "@embra/dom";
import { batch, derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { Scrollbar, type ScrollbarVisibility } from "@embra/ui/primitives";
import { SCROLLBAR_VISIBILITY } from "./shared";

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

/** Native scroll container view with overlay scrollbars and edge shadows. */
export interface ScrollArea extends View<HTMLDivElement> {
  /** Native scrollable viewport element. */
  readonly viewport: HTMLDivElement;
  readonly scrollTop$: Readable<number>;
  readonly scrollLeft$: Readable<number>;
  /** Programmatically scroll the viewport. */
  scrollTo(options: { top?: number; left?: number; smooth?: boolean }): void;
  /** Re-read DOM dimensions and scroll offsets immediately. */
  refresh(): void;
}

class ScrollAreaImpl implements ScrollArea {
  readonly el: HTMLDivElement;
  readonly viewport: HTMLDivElement;
  readonly scrollTop$: Owned<Writable<number>>;
  readonly scrollLeft$: Owned<Writable<number>>;

  readonly scope_ = viewScope({ name: "ScrollArea" });
  readonly width$_: Owned<Writable<number>>;
  readonly height$_: Owned<Writable<number>>;
  readonly scrollWidth$_: Owned<Writable<number>>;
  readonly scrollHeight$_: Owned<Writable<number>>;
  readonly scrolling$_: Owned<Writable<boolean>>;
  readonly hideTimer_: ScopeOne;
  readonly autoHideDelay_: number;

  constructor(props: ScrollAreaProps, children: HChild[]) {
    const s = this.scope_;
    const verticalMode = props.vertical ?? "auto";
    const horizontalMode = props.horizontal ?? "hidden";
    const shadows = props.shadows ?? true;
    const scrollbarSize = props.scrollbarSize ?? 10;
    this.autoHideDelay_ = props.autoHideDelay ?? 800;

    this.width$_ = s.use(writable(0));
    this.height$_ = s.use(writable(0));
    this.scrollWidth$_ = s.use(writable(0));
    this.scrollHeight$_ = s.use(writable(0));
    this.scrollTop$ = s.use(writable(0));
    this.scrollLeft$ = s.use(writable(0));

    const hovered$ = s.use(writable(false));
    this.scrolling$_ = s.use(writable(false));
    this.hideTimer_ = s.use(scopeOne());

    const vNeeded$ = derived([this.height$_, this.scrollHeight$_], (h, sh) => verticalMode !== "hidden" && sh > h);
    const hNeeded$ = derived([this.width$_, this.scrollWidth$_], (w, sw) => horizontalMode !== "hidden" && sw > w);
    const vOpposite$ = derived(hNeeded$, (needed) => (needed ? scrollbarSize : 0));
    const hOpposite$ = derived(vNeeded$, (needed) => (needed ? scrollbarSize : 0));
    const active$ = derived([hovered$, this.scrolling$_], (h, sc) => h || sc);

    const hasTopShadow$ = derived(this.scrollTop$, (top) => top > 0);
    const hasBottomShadow$ = derived(
      [this.scrollTop$, this.height$_, this.scrollHeight$_],
      (t, h, sh) => sh > h && t + h < sh - 1,
    );
    const hasLeftShadow$ = derived(this.scrollLeft$, (left) => left > 0);
    const hasRightShadow$ = derived(
      [this.scrollLeft$, this.width$_, this.scrollWidth$_],
      (l, w, sw) => sw > w && l + w < sw - 1,
    );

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
          owner.use(trackSize(node, this.refresh));
        },
      },
      children,
    );

    this.viewport = s.h(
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
          owner.use(trackSize(node, this.refresh));
          owner.use(
            listen(
              node,
              "scroll",
              () => {
                const top = node.scrollTop;
                const left = node.scrollLeft;
                batch(() => {
                  this.scrollTop$.set(top);
                  this.scrollLeft$.set(left);
                });
                this.revealTemporarily_();
                props.onScroll?.({ scrollTop: top, scrollLeft: left });
              },
              { passive: true },
            ),
          );
        },
      },
      content,
    );

    const vBar =
      verticalMode !== "hidden"
        ? s.h(
            Scrollbar({
              orientation: "vertical",
              visibleSize$: this.height$_,
              scrollSize$: this.scrollHeight$_,
              scrollPosition$: this.scrollTop$,
              oppositeSize$: vOpposite$,
              visibility$: SCROLLBAR_VISIBILITY[verticalMode],
              active$,
              size: scrollbarSize,
              minThumbSize: props.minThumbSize,
              controlsId: props.viewportId,
              onScrollTo: (pos, smooth) => {
                if (smooth && typeof this.viewport.scrollTo === "function") {
                  this.viewport.scrollTo({ top: pos, behavior: "smooth" });
                } else {
                  this.viewport.scrollTop = pos;
                }
                this.scrollTop$.set(this.viewport.scrollTop);
              },
            }),
          )
        : null;

    const hBar =
      horizontalMode !== "hidden"
        ? s.h(
            Scrollbar({
              orientation: "horizontal",
              visibleSize$: this.width$_,
              scrollSize$: this.scrollWidth$_,
              scrollPosition$: this.scrollLeft$,
              oppositeSize$: hOpposite$,
              visibility$: SCROLLBAR_VISIBILITY[horizontalMode],
              active$,
              size: scrollbarSize,
              minThumbSize: props.minThumbSize,
              controlsId: props.viewportId,
              onScrollTo: (pos, smooth) => {
                if (smooth && typeof this.viewport.scrollTo === "function") {
                  this.viewport.scrollTo({ left: pos, behavior: "smooth" });
                } else {
                  this.viewport.scrollLeft = pos;
                }
                this.scrollLeft$.set(this.viewport.scrollLeft);
              },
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

    this.el = s.h(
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
      this.viewport,
      shadowTop,
      shadowLeft,
      vBar,
      hBar,
    );
  }

  scrollTo({ top, left, smooth }: { top?: number; left?: number; smooth?: boolean }): void {
    if (smooth && typeof this.viewport.scrollTo === "function") {
      this.viewport.scrollTo({ top, left, behavior: "smooth" });
    } else {
      if (top !== undefined) this.viewport.scrollTop = top;
      if (left !== undefined) this.viewport.scrollLeft = left;
    }
    this.refresh();
  }

  readonly refresh = (): void => {
    const vp = this.viewport;
    batch(() => {
      this.width$_.set(vp.clientWidth);
      this.height$_.set(vp.clientHeight);
      this.scrollWidth$_.set(vp.scrollWidth);
      this.scrollHeight$_.set(vp.scrollHeight);
      this.scrollTop$.set(vp.scrollTop);
      this.scrollLeft$.set(vp.scrollLeft);
    });
  };

  dispose(): void {
    this.scope_.dispose();
  }

  revealTemporarily_(): void {
    this.scrolling$_.set(true);
    this.hideTimer_.use(timeout(() => this.scrolling$_.set(false), this.autoHideDelay_));
  }
}

/**
 * Lightweight native scroll container enhanced with overlay {@link Scrollbar}s and edge scroll shadows.
 *
 * Preserves 100% native trackpad inertia, touch scrolling, zoom, and accessibility while replacing
 * inconsistent OS scrollbars with uniform overlay thumbs.
 */
export function ScrollArea(props: ScrollAreaProps, ...children: HChild[]): ScrollArea {
  return new ScrollAreaImpl(props, children);
}
