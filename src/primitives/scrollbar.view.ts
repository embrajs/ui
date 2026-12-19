import { listen, trackPointerDrag, type View, view } from "@embra/dom";
import { derived, type Readable, writable } from "@embra/reactivity";
import {
  computeScrollbarMetrics,
  scrollPositionFromThumbDelta,
  scrollPositionFromTrackOffset,
  scrollPositionFromTrackPage,
} from "./scrollbar-state";
import { boolAttr, boolStr, cx } from "./shared";

/** Visibility mode for {@link Scrollbar}. */
export type ScrollbarVisibility = "auto" | "visible" | "hidden";

/** Props for {@link Scrollbar}. */
export interface ScrollbarProps {
  /** Axis rendered by this scrollbar (`"vertical"` along right edge, `"horizontal"` along bottom edge). */
  readonly orientation: "vertical" | "horizontal";
  /** Reactive viewport size in pixels along this scrollbar's axis. */
  readonly visibleSize$: Readable<number>;
  /** Reactive total scrollable content size in pixels along this scrollbar's axis. */
  readonly scrollSize$: Readable<number>;
  /** Reactive current scroll offset in pixels along this scrollbar's axis. */
  readonly scrollPosition$: Readable<number>;
  /** Reactive thickness reserved at the corner for a perpendicular scrollbar. Defaults to `0`. */
  readonly oppositeSize$?: Readable<number>;
  /** Reactive visibility policy (`"auto" | "visible" | "hidden"`). Defaults to `"auto"`. */
  readonly visibility$?: Readable<ScrollbarVisibility>;
  /** External reveal flag (e.g. container hovered or recently scrolled) when visibility is `"auto"`. */
  readonly active$?: Readable<boolean>;
  /** Minimum thumb length in pixels. Defaults to `20`. */
  readonly minThumbSize?: number;
  /** Track thickness in pixels. Defaults to `10`. */
  readonly size?: number;
  /** Page-jump on track click (Alt/Shift+click jumps directly to pointer). Defaults to `true`. */
  readonly pageJumpOnTrackClick?: boolean;
  /** Optional `aria-controls` target element ID. */
  readonly controlsId?: string;
  /** Extra CSS class name(s) appended to `.embra-scrollbar` on the track element. */
  readonly className?: string;
  /** Callback invoked when the user drags the thumb or clicks the track to seek. */
  readonly onScrollTo: (position: number, smooth?: boolean) => void;
  /** Optional non-passive `wheel` handler attached to the scrollbar track. */
  readonly onWheel?: (event: WheelEvent) => void;
  /** Optional callback fired when thumb dragging starts (`true`) or ends (`false`). */
  readonly onDragStateChange?: (dragging: boolean) => void;
}

const ZERO$ = /* @__PURE__ */ writable(0);
const AUTO_VISIBILITY$ = /* @__PURE__ */ writable<ScrollbarVisibility>("auto");
const FALSE$ = /* @__PURE__ */ writable(false);

/**
 * Reusable overlay scrollbar primitive driven by reactive size/position signals.
 *
 * Works identically atop native scroll containers (`ScrollArea`) or virtual `Scrollable` models.
 *
 * DOM attributes: track `el` sets `role="scrollbar"`, `aria-orientation`, `aria-controls`,
 * `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`, `aria-hidden` (when not needed),
 * `data-embra-scrollbar`, `data-orientation` (`"vertical" | "horizontal"`), `data-needed`,
 * `data-visible`, and `data-dragging` (`"true" | "false"`). The draggable thumb element sets
 * `data-embra-scrollbar-thumb`.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (overridable thumb inset & stacking) or
 * `@embra/ui/styles.css` (full visual system).
 */
export function Scrollbar(props: ScrollbarProps): View<HTMLDivElement> {
  return view((s) => {
    const isVertical = props.orientation === "vertical";
    const thickness = props.size ?? 10;
    const pageJump = props.pageJumpOnTrackClick ?? true;

    const opposite$ = props.oppositeSize$ ?? ZERO$;
    const visibility$ = props.visibility$ ?? AUTO_VISIBILITY$;
    const active$ = props.active$ ?? FALSE$;

    const hovered$ = s.use(writable(false));
    const dragging$ = s.use(writable(false));

    const track$ = derived(
      [props.visibleSize$, props.scrollSize$, opposite$],
      (visibleSize, scrollSize, oppositeSize) =>
        computeScrollbarMetrics({
          visibleSize,
          scrollSize,
          scrollPosition: 0,
          oppositeSize,
          minThumbSize: props.minThumbSize,
        }),
    );

    const thumbPos$ = derived([track$, props.scrollPosition$], (m, pos) =>
      Math.round(Math.max(0, Math.min(pos, m.maxScroll)) * m.ratio),
    );

    const visible$ = derived([track$, visibility$, active$, hovered$, dragging$], (m, vis, active, hov, drag) => {
      if (!m.needed || vis === "hidden") return false;
      if (vis === "visible") return true;
      return active || hov || drag;
    });

    const thumbStyleTransform$ = derived(thumbPos$, (pos) =>
      isVertical ? `translate3d(0, ${pos}px, 0)` : `translate3d(${pos}px, 0, 0)`,
    );
    const thumbMainSize$ = derived(track$, (m) => `${m.thumbSize}px`);
    const trackMainSize$ = derived(track$, (m) => `${m.trackSize}px`);

    let dragStartCoord = 0;
    let dragStartScroll = 0;

    const thumb = s.h("div", {
      className: "embra-scrollbar-thumb",
      attrs: {
        "data-embra-scrollbar-thumb": "",
      },
      style: {
        position: "absolute",
        top: isVertical ? "0" : undefined,
        left: isVertical ? undefined : "0",
        width: isVertical ? undefined : thumbMainSize$,
        height: isVertical ? thumbMainSize$ : undefined,
        transform: thumbStyleTransform$,
        willChange: "transform",
      },
      setup: (node, owner) => {
        owner.use(
          trackPointerDrag(node, {
            onStart(e) {
              if (e.button !== 0) return false;
              e.stopPropagation();
              dragStartCoord = isVertical ? e.clientY : e.clientX;
              dragStartScroll = props.scrollPosition$.peek();
              dragging$.set(true);
              props.onDragStateChange?.(true);
            },
            onMove(e) {
              const delta = (isVertical ? e.clientY : e.clientX) - dragStartCoord;
              const next = scrollPositionFromThumbDelta(dragStartScroll, delta, track$.peek());
              props.onScrollTo(next, false);
            },
            onEnd() {
              dragging$.set(false);
              props.onDragStateChange?.(false);
            },
          }),
        );
      },
    });

    return s.h(
      "div",
      {
        className: cx("embra-scrollbar", props.className),
        attrs: {
          role: "scrollbar",
          "aria-orientation": props.orientation,
          "aria-controls": props.controlsId,
          "aria-valuemin": "0",
          "aria-valuemax": derived(track$, (m) => String(Math.round(m.maxScroll))),
          "aria-valuenow": derived(props.scrollPosition$, (p) => String(Math.round(p))),
          "aria-hidden": derived(track$, (m) => (m.needed ? undefined : "true")),
          "data-embra-scrollbar": "",
          "data-orientation": props.orientation,
          "data-needed": derived(track$, (m) => boolStr(m.needed)),
          "data-visible": boolAttr(visible$),
          "data-dragging": boolAttr(dragging$),
        },
        style: {
          position: "absolute",
          top: isVertical ? "0" : undefined,
          right: isVertical ? "0" : undefined,
          bottom: "0",
          left: isVertical ? undefined : "0",
          width: isVertical ? `${thickness}px` : trackMainSize$,
          height: isVertical ? trackMainSize$ : `${thickness}px`,
          userSelect: "none",
          touchAction: "none",
          pointerEvents: derived(track$, (m) => (m.needed ? "auto" : "none")),
          opacity: derived(visible$, (v) => (v ? "1" : "0")),
        },
        on: {
          pointerenter: () => hovered$.set(true),
          pointerleave: () => hovered$.set(false),
          pointerdown: (e) => {
            if (e.button !== 0 || e.target === thumb) return;
            const m = track$.peek();
            if (!m.needed) return;
            e.preventDefault();
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const offset = isVertical ? e.clientY - rect.top : e.clientX - rect.left;
            const directJump = !pageJump || e.altKey || e.shiftKey;
            const next = directJump
              ? scrollPositionFromTrackOffset(offset, m)
              : scrollPositionFromTrackPage(props.scrollPosition$.peek(), props.visibleSize$.peek(), offset, {
                  ...m,
                  thumbPosition: thumbPos$.peek(),
                });
            props.onScrollTo(next, true);
          },
        },
        setup: (node, owner) => {
          if (props.onWheel) {
            owner.use(listen(node, "wheel", props.onWheel, { passive: false }));
          }
        },
      },
      thumb,
    );
  });
}
