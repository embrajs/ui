import { type ScopeOne, scopeOne, timeout } from "@embra/disposable";
import { listen, trackPointerDrag, type View, viewScope } from "@embra/dom";
import { derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { boolAttr, cx } from "./shared";

/** Interactive state of a {@link Sash}. */
export type SashState = "enabled" | "disabled" | "min" | "max";

/** Payload emitted during {@link Sash} pointer drag. */
export interface SashDragEvent {
  /** Pointer `clientX` at drag start. */
  readonly startX: number;
  /** Pointer `clientY` at drag start. */
  readonly startY: number;
  /** Current pointer `clientX`. */
  readonly currentX: number;
  /** Current pointer `clientY`. */
  readonly currentY: number;
  /** Horizontal pointer displacement (`currentX - startX`). */
  readonly deltaX: number;
  /** Vertical pointer displacement (`currentY - startY`). */
  readonly deltaY: number;
  /** Whether the `Alt` / `Option` modifier key is pressed. */
  readonly altKey: boolean;
}

/** Handle allowing corner sashes to forward pointer drag along an orthogonal axis. */
export interface SashDragForwarder {
  /** Begin a forwarded pointer drag on this sash. */
  startDrag(e: PointerEvent): void;
  /** Forward a pointer move event during an active corner drag. */
  moveDrag(e: PointerEvent): void;
  /** End a forwarded pointer drag on this sash. */
  endDrag(): void;
  /** Synchronize corner hover feedback on this sash. */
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
  /** Extra CSS class name(s) appended to `.embra-sash` on the divider element. */
  readonly className?: string;
  /** Optional orthogonal sash meeting at the start corner (top for vertical, left for horizontal). */
  readonly orthogonalStart?: SashDragForwarder;
  /** Optional orthogonal sash meeting at the end corner (bottom for vertical, right for horizontal). */
  readonly orthogonalEnd?: SashDragForwarder;
  /** Corner hit-zone length in pixels when orthogonal sashes are attached. Defaults to `12`. */
  readonly cornerSize?: number;
  /** Callback fired once when pointer drag starts. */
  readonly onStart?: (event: SashDragEvent) => void;
  /** Callback fired on each pointer move during an active drag. */
  readonly onChange: (event: SashDragEvent) => void;
  /** Callback fired when pointer drag finishes or is cancelled. */
  readonly onEnd?: () => void;
  /** Callback fired on double-click or `Enter` key press. */
  readonly onReset?: () => void;
  /** Callback fired on arrow-key resize with signed pixel delta (Shift multiplies `keyboardStep` by 5). */
  readonly onStep?: (delta: number) => void;
}

/** Resizable divider handle view with forwarding hooks for corner coordination. */
export interface Sash extends View<HTMLDivElement> {
  /** Forwarding handle passed to perpendicular sashes' `orthogonalStart` / `orthogonalEnd`. */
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

  readonly scope_ = viewScope();
  readonly opts_: SashProps;
  readonly state$_: Readable<SashState>;
  readonly hovered$_: Owned<Writable<boolean>>;
  readonly dragging$_: Owned<Writable<boolean>>;
  readonly timer_: ScopeOne;
  readonly delay_: number;
  x_ = 0;
  y_ = 0;
  active_ = false;
  orthogonal_: SashDragForwarder | undefined;

  constructor(props: SashProps) {
    this.opts_ = props;
    this.state$_ = props.state$ ?? ENABLED$;
    this.delay_ = props.hoverDelay ?? 300;
    this.hovered$_ = this.scope_.use(writable(false));
    this.dragging$_ = this.scope_.use(writable(false));
    this.timer_ = this.scope_.use(scopeOne());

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
            this.orthogonal_ = orthogonal;
          },
        },
      });

    const offsetExpr$ = derived(props.position$, (pos) => `${Math.round(pos - size / 2)}px`);

    this.el = s.h(
      "div",
      {
        className: cx("embra-sash", props.className),
        tabIndex: derived(this.state$_, (st) => (st === "disabled" ? -1 : 0)),
        attrs: {
          role: "separator",
          "aria-orientation": props.orientation,
          "aria-label": props.ariaLabel,
          "aria-disabled": derived(this.state$_, (st) => (st === "disabled" ? "true" : undefined)),
          "data-embra-sash": "",
          "data-orientation": props.orientation,
          "data-state": this.state$_,
          "data-hover": boolAttr(this.hovered$_),
          "data-dragging": boolAttr(this.dragging$_),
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
          pointerenter: () => this.hover_(true),
          pointerleave: () => this.hover_(false),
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
                  this.orthogonal_ = undefined;
                  return false;
                }
                e.preventDefault();
                this.dragging$_.set(true);
                this.startDrag(e);
                this.orthogonal_?.startDrag(e);
              },
              onMove: (e) => {
                this.moveDrag(e);
                this.orthogonal_?.moveDrag(e);
              },
              onEnd: () => {
                this.dragging$_.set(false);
                this.endDrag();
                this.orthogonal_?.endDrag();
                this.orthogonal_ = undefined;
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
    this.x_ = e.clientX;
    this.y_ = e.clientY;
    this.active_ = true;
    this.opts_.onStart?.(this.event_(e));
  }

  moveDrag(e: PointerEvent): void {
    if (!this.active_) return;
    this.opts_.onChange(this.event_(e));
  }

  endDrag(): void {
    if (!this.active_) return;
    this.active_ = false;
    this.opts_.onEnd?.();
  }

  setHover(hovered: boolean): void {
    this.timer_.flush();
    this.hovered$_.set(hovered);
  }

  dispose(): void {
    this.scope_.dispose();
  }

  event_(e: PointerEvent): SashDragEvent {
    return {
      startX: this.x_,
      startY: this.y_,
      currentX: e.clientX,
      currentY: e.clientY,
      deltaX: e.clientX - this.x_,
      deltaY: e.clientY - this.y_,
      altKey: e.altKey,
    };
  }

  hover_(hovered: boolean): void {
    this.timer_.flush();
    if (!hovered || this.delay_ <= 0) {
      this.hovered$_.set(hovered);
    } else {
      this.timer_.use(timeout(() => this.hovered$_.set(true), this.delay_));
    }
  }
}

/**
 * Resizable divider handle primitive inspired by VS Code's `Sash`.
 * Supports pointer capture drag, hover delay, double-click reset, keyboard resizing, and orthogonal corners.
 *
 * DOM attributes: root `el` sets `role="separator"`, `aria-orientation`, `aria-label`, `aria-disabled`
 * (when `"disabled"`), `data-embra-sash`, `data-orientation` (`"vertical" | "horizontal"`),
 * `data-state` (`"enabled" | "disabled" | "min" | "max"`), `data-hover`, and `data-dragging`
 * (`"true" | "false"`). Attached corner zones carry `data-embra-sash-corner="start" | "end"`.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (baseline stacking) or
 * `@embra/ui/styles.css` (hover/drag accent divider).
 */
export function Sash(props: SashProps): Sash {
  return new SashImpl(props);
}
