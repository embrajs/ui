import { type HChild, listen, trackSize, type View, viewScope } from "@embra/dom";
import { batch, derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { Scrollbar, type ScrollbarVisibility } from "@embra/ui/primitives";
import { boolAttr, cx, SCROLLBAR_VISIBILITY, type ScrollReveal, scrollReveal } from "./shared";

/** Props for {@link ScrollArea}. */
export interface ScrollAreaProps {
  /** Vertical scrollbar mode. Defaults to `"auto"`. */
  readonly vertical?: ScrollbarVisibility;
  /** Horizontal scrollbar mode. Defaults to `"hidden"`. */
  readonly horizontal?: ScrollbarVisibility;
  /** Overlay scrollbar thickness in pixels. Defaults to `10`. */
  readonly scrollbarSize?: number;
  /** Minimum thumb length in pixels. Defaults to `20`. */
  readonly minThumbSize?: number;
  /** Delay in milliseconds before auto-hiding scrollbars after scrolling stops. Defaults to `800`. */
  readonly autoHideDelay?: number;
  /** Optional `id` applied to the scrollable viewport element (referenced by `aria-controls`). */
  readonly viewportId?: string;
  /** Extra CSS class name(s) appended to `.embra-scroll-area` on the root element. */
  readonly className?: string;
  /** Fired on native viewport scroll events with the latest offsets. */
  readonly onScroll?: (pos: { readonly scrollTop: number; readonly scrollLeft: number }) => void;
}

/**
 * Native scroll container view with overlay scrollbars and edge overflow state.
 *
 * Root `el` exposes `data-embra-scroll-area` along with reactive `"true" | "false"` attributes
 * `data-overflow-top`, `data-overflow-bottom`, `data-overflow-left`, and `data-overflow-right`.
 */
export interface ScrollArea extends View<HTMLDivElement> {
  /** Native scrollable viewport element (`data-embra-scroll-viewport`). */
  readonly viewport: HTMLDivElement;
  /** Reactive vertical scroll offset in pixels. */
  readonly scrollTop$: Readable<number>;
  /** Reactive horizontal scroll offset in pixels. */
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

  readonly scope_ = viewScope();
  readonly width$_: Owned<Writable<number>>;
  readonly height$_: Owned<Writable<number>>;
  readonly scrollWidth$_: Owned<Writable<number>>;
  readonly scrollHeight$_: Owned<Writable<number>>;
  readonly reveal_: ScrollReveal;

  constructor(props: ScrollAreaProps, children: HChild[]) {
    const s = this.scope_;
    const verticalMode = props.vertical ?? "auto";
    const horizontalMode = props.horizontal ?? "hidden";
    const scrollbarSize = props.scrollbarSize ?? 10;

    this.width$_ = s.use(writable(0));
    this.height$_ = s.use(writable(0));
    this.scrollWidth$_ = s.use(writable(0));
    this.scrollHeight$_ = s.use(writable(0));
    this.scrollTop$ = s.use(writable(0));
    this.scrollLeft$ = s.use(writable(0));

    const hovered$ = s.use(writable(false));
    this.reveal_ = scrollReveal(s, props.autoHideDelay ?? 800);

    const vNeeded$ = derived([this.height$_, this.scrollHeight$_], (h, sh) => verticalMode !== "hidden" && sh > h);
    const hNeeded$ = derived([this.width$_, this.scrollWidth$_], (w, sw) => horizontalMode !== "hidden" && sw > w);
    const vOpposite$ = derived(hNeeded$, (needed) => (needed ? scrollbarSize : 0));
    const hOpposite$ = derived(vNeeded$, (needed) => (needed ? scrollbarSize : 0));
    const active$ = derived([hovered$, this.reveal_.active$], (h, sc) => h || sc);

    const overflowTop$ = derived(this.scrollTop$, (top) => top > 0);
    const overflowBottom$ = derived(
      [this.scrollTop$, this.height$_, this.scrollHeight$_],
      (t, h, sh) => sh > h && t + h < sh - 1,
    );
    const overflowLeft$ = derived(this.scrollLeft$, (left) => left > 0);
    const overflowRight$ = derived(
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
                this.reveal_.pulse_();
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
              onScrollTo: (pos, smooth) => this.scrollAxis_("top", pos, smooth),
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
              onScrollTo: (pos, smooth) => this.scrollAxis_("left", pos, smooth),
            }),
          )
        : null;

    this.el = s.h(
      "div",
      {
        className: cx("embra-scroll-area", props.className),
        attrs: {
          "data-embra-scroll-area": "",
          "data-overflow-top": boolAttr(overflowTop$),
          "data-overflow-bottom": boolAttr(overflowBottom$),
          "data-overflow-left": boolAttr(overflowLeft$),
          "data-overflow-right": boolAttr(overflowRight$),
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

  scrollAxis_(axis: "top" | "left", pos: number, smooth?: boolean): void {
    if (smooth && typeof this.viewport.scrollTo === "function") {
      this.viewport.scrollTo({ [axis]: pos, behavior: "smooth" });
    } else if (axis === "top") {
      this.viewport.scrollTop = pos;
    } else {
      this.viewport.scrollLeft = pos;
    }
    if (axis === "top") {
      this.scrollTop$.set(this.viewport.scrollTop);
    } else {
      this.scrollLeft$.set(this.viewport.scrollLeft);
    }
  }
}

/**
 * Lightweight native scroll container enhanced with overlay {@link Scrollbar}s and edge overflow state.
 *
 * Preserves 100% native trackpad inertia, touch scrolling, zoom, and accessibility while replacing
 * inconsistent OS scrollbars with uniform overlay thumbs.
 *
 * DOM attributes: `data-embra-scroll-area`, `data-overflow-top`, `data-overflow-bottom`,
 * `data-overflow-left`, and `data-overflow-right` (`"true" | "false"`) on root `el` (usable for
 * custom edge shadows or fade masks), plus `data-embra-scroll-viewport` and `data-embra-scroll-content`.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (WebKit scrollbar hiding + overridable
 * thumb inset & stacking) or `@embra/ui/styles.css` (full visual system).
 */
export function ScrollArea(props: ScrollAreaProps, ...children: HChild[]): ScrollArea {
  return new ScrollAreaImpl(props, children);
}
