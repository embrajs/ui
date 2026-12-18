import { scopeOne, timeout } from "@embra/disposable";
import { listen, trackPointerDrag, type View, view } from "@embra/dom";
import { derived, type Readable, writable } from "@embra/reactivity";

/** Interactive state of a {@link Sash}. */
export type SashState = "enabled" | "disabled" | "min" | "max";

/** Payload emitted during {@link Sash} pointer drag. */
export interface SashDragEvent {
  readonly startX: number;
  readonly startY: number;
  readonly currentX: number;
  readonly currentY: number;
  readonly deltaX: number;
  readonly deltaY: number;
  readonly altKey: boolean;
}

/** Handle allowing corner sashes to forward pointer drag along an orthogonal axis. */
export interface SashDragForwarder {
  startDrag(e: PointerEvent): void;
  moveDrag(e: PointerEvent): void;
  endDrag(): void;
  setHover(hovered: boolean): void;
}

/** Props for {@link Sash}. */
export interface SashProps {
  /** Axis of the divider line (`"vertical"` separates left/right panes; `"horizontal"` separates top/bottom). */
  readonly orientation: "vertical" | "horizontal";
  /** Position in pixels (`left` for vertical sash, `top` for horizontal sash). */
  readonly position$: Readable<number>;
  /** Interactive hit area thickness in pixels. Defaults to `4`. */
  readonly size?: number;
  /** Hover highlight delay in milliseconds. Defaults to `300`. */
  readonly hoverDelay?: number;
  /** Keyboard arrow step size in pixels (Shift multiplies by 5). Defaults to `20`. */
  readonly keyboardStep?: number;
  /** Interactive/limit state controlling cursor and drag enablement. */
  readonly state$?: Readable<SashState>;
  /** Accessible label for `role="separator"`. */
  readonly ariaLabel?: string;
  readonly className?: string;
  /** Optional orthogonal sash meeting at the start corner (top for vertical, left for horizontal). */
  readonly orthogonalStart?: SashDragForwarder;
  /** Optional orthogonal sash meeting at the end corner (bottom for vertical, right for horizontal). */
  readonly orthogonalEnd?: SashDragForwarder;
  /** Corner hit-zone length in pixels when orthogonal sashes are attached. Defaults to `12`. */
  readonly cornerSize?: number;
  readonly onStart?: (event: SashDragEvent) => void;
  readonly onChange: (event: SashDragEvent) => void;
  readonly onEnd?: () => void;
  readonly onReset?: () => void;
  readonly onStep?: (delta: number) => void;
}

/** View returned by {@link Sash} with optional forwarding hooks for corner coordination. */
export interface SashView extends View<HTMLDivElement> {
  readonly forwarder: SashDragForwarder;
}

const ENABLED$ = /* @__PURE__ */ writable<SashState>("enabled");

function cursorFor(orientation: "vertical" | "horizontal", state: SashState): string {
  if (state === "disabled") return "default";
  if (orientation === "vertical") {
    if (state === "min") return "e-resize";
    if (state === "max") return "w-resize";
    return "col-resize";
  }
  if (state === "min") return "s-resize";
  if (state === "max") return "n-resize";
  return "row-resize";
}

function cornerCursor(isVertical: boolean, edge: "start" | "end"): string {
  // Vertical sash: start = top (north), end = bottom (south). Horizontal sash: start = left (west), end = right (east).
  if (isVertical) {
    return edge === "start" ? "nesw-resize" : "nwse-resize";
  }
  return edge === "start" ? "nwse-resize" : "nesw-resize";
}

/**
 * Resizable divider handle primitive inspired by VS Code's `Sash`.
 * Supports pointer capture drag, hover delay, double-click reset, keyboard resizing, and orthogonal corners.
 */
export function Sash(props: SashProps): SashView {
  const isVertical = props.orientation === "vertical";
  const size = props.size ?? 4;
  const hoverDelay = props.hoverDelay ?? 300;
  const keyboardStep = props.keyboardStep ?? 20;
  const cornerSize = props.cornerSize ?? 12;
  const state$ = props.state$ ?? ENABLED$;

  let startX = 0;
  let startY = 0;
  let active = false;
  let setHoverExternal!: (hovered: boolean) => void;

  const buildEvent = (e: PointerEvent): SashDragEvent => ({
    startX,
    startY,
    currentX: e.clientX,
    currentY: e.clientY,
    deltaX: e.clientX - startX,
    deltaY: e.clientY - startY,
    altKey: e.altKey,
  });

  const forwarder: SashDragForwarder = {
    startDrag(e: PointerEvent) {
      if (state$.peek() === "disabled") return;
      startX = e.clientX;
      startY = e.clientY;
      active = true;
      props.onStart?.(buildEvent(e));
    },
    moveDrag(e: PointerEvent) {
      if (!active) return;
      props.onChange(buildEvent(e));
    },
    endDrag() {
      if (!active) return;
      active = false;
      props.onEnd?.();
    },
    setHover(hovered: boolean) {
      setHoverExternal(hovered);
    },
  };

  const v = view(
    (s) => {
      const hovered$ = s.use(writable(false));
      const dragging$ = s.use(writable(false));
      const hoverTimer = s.use(scopeOne());

      const setHoverImmediate = (hovered: boolean) => {
        hoverTimer.flush();
        hovered$.set(hovered);
      };
      setHoverExternal = setHoverImmediate;

      const scheduleHover = (hovered: boolean) => {
        hoverTimer.flush();
        if (!hovered || hoverDelay <= 0) {
          hovered$.set(hovered);
        } else {
          hoverTimer.use(timeout(() => hovered$.set(true), hoverDelay));
        }
      };

      let activeOrthogonal: SashDragForwarder | undefined;

      const makeCorner = (edge: "start" | "end", orthogonal: SashDragForwarder) =>
        s.h("div", {
          attrs: { "data-embra-sash-corner": edge },
          style: {
            position: "absolute",
            top: isVertical ? (edge === "start" ? "0" : undefined) : "0",
            bottom: isVertical && edge === "end" ? "0" : undefined,
            left: isVertical ? "0" : edge === "start" ? "0" : undefined,
            right: !isVertical && edge === "end" ? "0" : undefined,
            width: isVertical ? "100%" : `${cornerSize}px`,
            height: isVertical ? `${cornerSize}px` : "100%",
            cursor: cornerCursor(isVertical, edge),
          },
          on: {
            pointerenter: () => orthogonal.setHover(true),
            pointerleave: () => orthogonal.setHover(false),
            pointerdown: () => {
              activeOrthogonal = orthogonal;
            },
          },
        });

      const offsetExpr$ = derived(props.position$, (pos) => `${Math.round(pos - size / 2)}px`);

      return s.h(
        "div",
        {
          className: props.className ? `embra-sash ${props.className}` : "embra-sash",
          tabIndex: derived(state$, (st) => (st === "disabled" ? -1 : 0)),
          attrs: {
            role: "separator",
            "aria-orientation": props.orientation,
            "aria-label": props.ariaLabel,
            "aria-disabled": derived(state$, (st) => (st === "disabled" ? "true" : undefined)),
            "data-embra-sash": "",
            "data-orientation": props.orientation,
            "data-state": state$,
            "data-hover": derived(hovered$, (h) => (h ? "true" : "false")),
            "data-dragging": derived(dragging$, (d) => (d ? "true" : "false")),
          },
          style: {
            position: "absolute",
            top: isVertical ? "0" : offsetExpr$,
            bottom: isVertical ? "0" : undefined,
            left: isVertical ? offsetExpr$ : "0",
            right: isVertical ? undefined : "0",
            width: isVertical ? `${size}px` : undefined,
            height: isVertical ? undefined : `${size}px`,
            cursor: derived(state$, (st) => cursorFor(props.orientation, st)),
            userSelect: "none",
            touchAction: "none",
            pointerEvents: derived(state$, (st) => (st === "disabled" ? "none" : "auto")),
          },
          on: {
            pointerenter: () => scheduleHover(true),
            pointerleave: () => scheduleHover(false),
            dblclick: () => {
              if (state$.peek() !== "disabled") {
                props.onReset?.();
              }
            },
            keydown: (e) => {
              if (state$.peek() === "disabled") return;
              if (e.key === "Enter") {
                e.preventDefault();
                props.onReset?.();
                return;
              }
              const step = e.shiftKey ? keyboardStep * 5 : keyboardStep;
              if (isVertical && e.key === "ArrowLeft") {
                e.preventDefault();
                props.onStep?.(-step);
              } else if (isVertical && e.key === "ArrowRight") {
                e.preventDefault();
                props.onStep?.(step);
              } else if (!isVertical && e.key === "ArrowUp") {
                e.preventDefault();
                props.onStep?.(-step);
              } else if (!isVertical && e.key === "ArrowDown") {
                e.preventDefault();
                props.onStep?.(step);
              }
            },
          },
          setup: (node, owner) => {
            owner.use(
              trackPointerDrag(node, {
                onStart(e) {
                  if (e.button !== 0 || state$.peek() === "disabled") {
                    activeOrthogonal = undefined;
                    return false;
                  }
                  e.preventDefault();
                  dragging$.set(true);
                  forwarder.startDrag(e);
                  activeOrthogonal?.startDrag(e);
                },
                onMove(e) {
                  forwarder.moveDrag(e);
                  activeOrthogonal?.moveDrag(e);
                },
                onEnd() {
                  dragging$.set(false);
                  forwarder.endDrag();
                  activeOrthogonal?.endDrag();
                  activeOrthogonal = undefined;
                },
              }),
            );
            owner.use(
              listen(node, "blur", () => {
                if (!dragging$.peek()) {
                  setHoverImmediate(false);
                }
              }),
            );
          },
        },
        props.orthogonalStart ? makeCorner("start", props.orthogonalStart) : null,
        props.orthogonalEnd ? makeCorner("end", props.orthogonalEnd) : null,
      );
    },
    { name: "Sash" },
  );

  return {
    el: v.el,
    dispose: v.dispose,
    forwarder,
  };
}
