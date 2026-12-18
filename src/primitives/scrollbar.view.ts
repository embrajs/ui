import { listen, trackPointerDrag, type View, view } from "@embra/dom";
import { derived, type Readable, writable } from "@embra/reactivity";
import {
  computeScrollbarMetrics,
  scrollPositionFromThumbDelta,
  scrollPositionFromTrackOffset,
  scrollPositionFromTrackPage,
} from "./scrollbar-state";

/** Visibility mode for {@link Scrollbar}. */
export type ScrollbarVisibility = "auto" | "visible" | "hidden";

/** Props for {@link Scrollbar}. */
export interface ScrollbarProps {
  readonly orientation: "vertical" | "horizontal";
  readonly visibleSize$: Readable<number>;
  readonly scrollSize$: Readable<number>;
  readonly scrollPosition$: Readable<number>;
  readonly oppositeSize$?: Readable<number>;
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
  readonly className?: string;
  readonly onScrollTo: (position: number, smooth?: boolean) => void;
  readonly onWheel?: (event: WheelEvent) => void;
  readonly onDragStateChange?: (dragging: boolean) => void;
}

const ZERO$ = /* @__PURE__ */ writable(0);
const AUTO_VISIBILITY$ = /* @__PURE__ */ writable<ScrollbarVisibility>("auto");
const FALSE$ = /* @__PURE__ */ writable(false);

/**
 * Reusable overlay scrollbar primitive driven by reactive size/position signals.
 *
 * Works identically atop native scroll containers (`ScrollArea`) or virtual `Scrollable` models.
 */
export function Scrollbar(props: ScrollbarProps): View<HTMLDivElement> {
  return view(
    (s) => {
      const isVertical = props.orientation === "vertical";
      const thickness = props.size ?? 10;
      const pageJump = props.pageJumpOnTrackClick ?? true;

      const opposite$ = props.oppositeSize$ ?? ZERO$;
      const visibility$ = props.visibility$ ?? AUTO_VISIBILITY$;
      const active$ = props.active$ ?? FALSE$;

      const hovered$ = s.use(writable(false));
      const dragging$ = s.use(writable(false));

      const metrics$ = derived(
        [props.visibleSize$, props.scrollSize$, props.scrollPosition$, opposite$],
        (visibleSize, scrollSize, scrollPosition, oppositeSize) =>
          computeScrollbarMetrics({
            visibleSize,
            scrollSize,
            scrollPosition,
            oppositeSize,
            minThumbSize: props.minThumbSize,
          }),
      );

      const visible$ = derived([metrics$, visibility$, active$, hovered$, dragging$], (m, vis, active, hov, drag) => {
        if (!m.needed || vis === "hidden") return false;
        if (vis === "visible") return true;
        return active || hov || drag;
      });

      const thumbStyleTransform$ = derived(metrics$, (m) =>
        isVertical ? `translate3d(0, ${m.thumbPosition}px, 0)` : `translate3d(${m.thumbPosition}px, 0, 0)`,
      );
      const thumbMainSize$ = derived(metrics$, (m) => `${m.thumbSize}px`);
      const trackMainSize$ = derived(metrics$, (m) => `${m.trackSize}px`);

      let dragStartCoord = 0;
      let dragStartScroll = 0;

      const thumb = s.h("div", {
        className: "embra-scrollbar-thumb",
        attrs: {
          "data-embra-scrollbar-thumb": "",
        },
        style: {
          position: "absolute",
          top: isVertical ? "0" : "2px",
          left: isVertical ? "2px" : "0",
          width: isVertical ? `${Math.max(4, thickness - 4)}px` : thumbMainSize$,
          height: isVertical ? thumbMainSize$ : `${Math.max(4, thickness - 4)}px`,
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
                const next = scrollPositionFromThumbDelta(dragStartScroll, delta, metrics$.peek());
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
          className: props.className ? `embra-scrollbar ${props.className}` : "embra-scrollbar",
          attrs: {
            role: "scrollbar",
            "aria-orientation": props.orientation,
            "aria-controls": props.controlsId,
            "aria-valuemin": "0",
            "aria-valuemax": derived(metrics$, (m) => String(Math.round(m.maxScroll))),
            "aria-valuenow": derived(props.scrollPosition$, (p) => String(Math.round(p))),
            "aria-hidden": derived(metrics$, (m) => (m.needed ? undefined : "true")),
            "data-embra-scrollbar": "",
            "data-orientation": props.orientation,
            "data-needed": derived(metrics$, (m) => (m.needed ? "true" : "false")),
            "data-visible": derived(visible$, (v) => (v ? "true" : "false")),
            "data-dragging": derived(dragging$, (d) => (d ? "true" : "false")),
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
            pointerEvents: derived(metrics$, (m) => (m.needed ? "auto" : "none")),
            opacity: derived(visible$, (v) => (v ? "1" : "0")),
          },
          on: {
            pointerenter: () => hovered$.set(true),
            pointerleave: () => hovered$.set(false),
            pointerdown: (e) => {
              if (e.button !== 0 || e.target === thumb) return;
              const m = metrics$.peek();
              if (!m.needed) return;
              e.preventDefault();
              const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const offset = isVertical ? e.clientY - rect.top : e.clientX - rect.left;
              const directJump = !pageJump || e.altKey || e.shiftKey;
              const next = directJump
                ? scrollPositionFromTrackOffset(offset, m)
                : scrollPositionFromTrackPage(props.scrollPosition$.peek(), props.visibleSize$.peek(), offset, m);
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
    },
    { name: "Scrollbar" },
  );
}
