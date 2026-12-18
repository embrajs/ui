import { type ScopeOne, scopeOne, timeout } from "@embra/disposable";
import { listen, trackPointerDrag, type View, viewScope } from "@embra/dom";
import { derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";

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

/** Resizable divider handle view with forwarding hooks for corner coordination. */
export interface Sash extends View<HTMLDivElement> {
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

class SashImpl implements Sash, SashDragForwarder {
  readonly el: HTMLDivElement;
  readonly forwarder: SashDragForwarder = this;

  readonly scope_ = viewScope({ name: "Sash" });
  readonly props_: SashProps;
  readonly state$_: Readable<SashState>;
  readonly hovered$_: Owned<Writable<boolean>>;
  readonly dragging$_: Owned<Writable<boolean>>;
  readonly hoverTimer_: ScopeOne;
  readonly hoverDelay_: number;
  startX_ = 0;
  startY_ = 0;
  active_ = false;
  activeOrthogonal_: SashDragForwarder | undefined;

  constructor(props: SashProps) {
    this.props_ = props;
    this.state$_ = props.state$ ?? ENABLED$;
    this.hoverDelay_ = props.hoverDelay ?? 300;
    this.hovered$_ = this.scope_.use(writable(false));
    this.dragging$_ = this.scope_.use(writable(false));
    this.hoverTimer_ = this.scope_.use(scopeOne());

    const s = this.scope_;
    const isVertical = props.orientation === "vertical";
    const size = props.size ?? 4;
    const keyboardStep = props.keyboardStep ?? 20;
    const cornerSize = props.cornerSize ?? 12;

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
            this.activeOrthogonal_ = orthogonal;
          },
        },
      });

    const offsetExpr$ = derived(props.position$, (pos) => `${Math.round(pos - size / 2)}px`);

    this.el = s.h(
      "div",
      {
        className: props.className ? `embra-sash ${props.className}` : "embra-sash",
        tabIndex: derived(this.state$_, (st) => (st === "disabled" ? -1 : 0)),
        attrs: {
          role: "separator",
          "aria-orientation": props.orientation,
          "aria-label": props.ariaLabel,
          "aria-disabled": derived(this.state$_, (st) => (st === "disabled" ? "true" : undefined)),
          "data-embra-sash": "",
          "data-orientation": props.orientation,
          "data-state": this.state$_,
          "data-hover": derived(this.hovered$_, (h) => (h ? "true" : "false")),
          "data-dragging": derived(this.dragging$_, (d) => (d ? "true" : "false")),
        },
        style: {
          position: "absolute",
          top: isVertical ? "0" : offsetExpr$,
          bottom: isVertical ? "0" : undefined,
          left: isVertical ? offsetExpr$ : "0",
          right: isVertical ? undefined : "0",
          width: isVertical ? `${size}px` : undefined,
          height: isVertical ? undefined : `${size}px`,
          cursor: derived(this.state$_, (st) => cursorFor(props.orientation, st)),
          userSelect: "none",
          touchAction: "none",
          pointerEvents: derived(this.state$_, (st) => (st === "disabled" ? "none" : "auto")),
        },
        on: {
          pointerenter: () => this.scheduleHover_(true),
          pointerleave: () => this.scheduleHover_(false),
          dblclick: () => {
            if (this.state$_.peek() !== "disabled") {
              props.onReset?.();
            }
          },
          keydown: (e) => {
            if (this.state$_.peek() === "disabled") return;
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
              onStart: (e) => {
                if (e.button !== 0 || this.state$_.peek() === "disabled") {
                  this.activeOrthogonal_ = undefined;
                  return false;
                }
                e.preventDefault();
                this.dragging$_.set(true);
                this.startDrag(e);
                this.activeOrthogonal_?.startDrag(e);
              },
              onMove: (e) => {
                this.moveDrag(e);
                this.activeOrthogonal_?.moveDrag(e);
              },
              onEnd: () => {
                this.dragging$_.set(false);
                this.endDrag();
                this.activeOrthogonal_?.endDrag();
                this.activeOrthogonal_ = undefined;
              },
            }),
          );
          owner.use(
            listen(node, "blur", () => {
              if (!this.dragging$_.peek()) {
                this.setHover(false);
              }
            }),
          );
        },
      },
      props.orthogonalStart ? makeCorner("start", props.orthogonalStart) : null,
      props.orthogonalEnd ? makeCorner("end", props.orthogonalEnd) : null,
    );
  }

  startDrag(e: PointerEvent): void {
    if (this.state$_.peek() === "disabled") return;
    this.startX_ = e.clientX;
    this.startY_ = e.clientY;
    this.active_ = true;
    this.props_.onStart?.(this.buildEvent_(e));
  }

  moveDrag(e: PointerEvent): void {
    if (!this.active_) return;
    this.props_.onChange(this.buildEvent_(e));
  }

  endDrag(): void {
    if (!this.active_) return;
    this.active_ = false;
    this.props_.onEnd?.();
  }

  setHover(hovered: boolean): void {
    this.hoverTimer_.flush();
    this.hovered$_.set(hovered);
  }

  dispose(): void {
    this.scope_.dispose();
  }

  buildEvent_(e: PointerEvent): SashDragEvent {
    return {
      startX: this.startX_,
      startY: this.startY_,
      currentX: e.clientX,
      currentY: e.clientY,
      deltaX: e.clientX - this.startX_,
      deltaY: e.clientY - this.startY_,
      altKey: e.altKey,
    };
  }

  scheduleHover_(hovered: boolean): void {
    this.hoverTimer_.flush();
    if (!hovered || this.hoverDelay_ <= 0) {
      this.hovered$_.set(hovered);
    } else {
      this.hoverTimer_.use(timeout(() => this.hovered$_.set(true), this.hoverDelay_));
    }
  }
}

/**
 * Resizable divider handle primitive inspired by VS Code's `Sash`.
 * Supports pointer capture drag, hover delay, double-click reset, keyboard resizing, and orthogonal corners.
 */
export function Sash(props: SashProps): Sash {
  return new SashImpl(props);
}
