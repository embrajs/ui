import { type Disposer, type IDisposable, scope, scopeOne, timeout } from "@embra/disposable";
import { listen, type View, type ViewScope } from "@embra/dom";
import { type Readable, writable } from "@embra/reactivity";
import { type PlacementAlign, type PlacementSide, SafeTriangle } from "@embra/ui/primitives";
import { Overlay, type OverlayView } from "./overlay.view";

/** Content accepted by {@link attachTooltip}. */
export type TooltipContent = string | Readable<string> | ((s: ViewScope) => Node | View<Node>);

/** Options for {@link createHoverGroup}. */
export interface HoverGroupOptions {
  /** Delay before opening the first tooltip in the group (ms). Defaults to `400`. */
  readonly openDelay?: number;
  /** Delay before closing after pointer leaves (ms). Defaults to `120`. */
  readonly closeDelay?: number;
  /** Warm window after closing during which sibling tooltips open immediately (ms). Defaults to `300`. */
  readonly warmupTimeout?: number;
}

/** Coordinator sharing warm-open state across a group of tooltips (like VS Code `groupId`). */
export interface HoverGroup extends IDisposable {
  readonly openDelay: number;
  readonly closeDelay: number;
  /** Close any active tooltip in the group immediately. */
  hideAll(): void;
  /** @internal */
  readonly _registerActive: (closeFn: () => void) => void;
  /** @internal */
  readonly _notifyClosed: (closeFn: () => void) => void;
  /** @internal */
  readonly _isWarm: () => boolean;
}

/**
 * Create a hover group so moving between adjacent triggers skips `openDelay` while warm,
 * ensuring only one tooltip in the group is visible at a time.
 */
export function createHoverGroup(options?: HoverGroupOptions): HoverGroup {
  const s = scope({ name: "HoverGroup" });
  const openDelay = options?.openDelay ?? 400;
  const closeDelay = options?.closeDelay ?? 120;
  const warmupTimeout = options?.warmupTimeout ?? 300;
  const warmTimer = s.use(scopeOne());

  let activeClose: (() => void) | null = null;
  let warm = false;

  const hideAll = () => {
    const fn = activeClose;
    activeClose = null;
    fn?.();
  };

  s.use(hideAll);

  return {
    openDelay,
    closeDelay,
    hideAll,
    _registerActive(closeFn) {
      if (activeClose && activeClose !== closeFn) {
        activeClose();
      }
      activeClose = closeFn;
      warmTimer.flush();
      warm = true;
    },
    _notifyClosed(closeFn) {
      if (activeClose === closeFn) {
        activeClose = null;
      }
      if (warmupTimeout > 0) {
        warm = true;
        warmTimer.use(
          timeout(() => {
            warm = false;
          }, warmupTimeout),
        );
      } else {
        warm = false;
      }
    },
    _isWarm() {
      return warm;
    },
    dispose: s.dispose,
  };
}

/** Options for {@link attachTooltip}. */
export interface TooltipOptions {
  /** Plain text, reactive string, or rich view factory rendered inside the tooltip. */
  readonly content: TooltipContent;
  /** Preferred side relative to trigger. Defaults to `"top"`. */
  readonly side?: PlacementSide;
  /** Cross-axis alignment. Defaults to `"center"`. */
  readonly align?: PlacementAlign;
  /** Gap in pixels between trigger and tooltip. Defaults to `8` when `showArrow` is true, `6` otherwise. */
  readonly offset?: number;
  /** Viewport edge margin in pixels. Defaults to `8`. */
  readonly padding?: number;
  /** Open delay in milliseconds (defaults to group's `openDelay` or `400`). */
  readonly openDelay?: number;
  /** Close delay in milliseconds (defaults to group's `closeDelay` or `120`). */
  readonly closeDelay?: number;
  /** Allow hovering/focusing inside the tooltip using a {@link SafeTriangle} pointer corridor. Defaults to `false`. */
  readonly interactive?: boolean;
  /** Render a directional pointer arrow inside the tooltip. Defaults to `true`. */
  readonly showArrow?: boolean;
  /** Open when the trigger receives keyboard focus. Defaults to `true`. */
  readonly openOnFocus?: boolean;
  /** Optional shared {@link HoverGroup} for instant warm handoff between sibling triggers. */
  readonly group?: HoverGroup;
  readonly className?: string;
  readonly host?: HTMLElement;
}

/** Disposable controller returned by {@link attachTooltip}. */
export interface TooltipHandle extends IDisposable {
  readonly open$: Readable<boolean>;
  readonly overlay: OverlayView;
  open(): void;
  close(): void;
  readonly dispose: Disposer;
}

let tooltipIdSeq = 0;

function addDescribedBy(el: HTMLElement, id: string): void {
  const cur = el.getAttribute("aria-describedby");
  if (!cur) {
    el.setAttribute("aria-describedby", id);
    return;
  }
  const tokens = cur.split(/\s+/);
  if (!tokens.includes(id)) {
    el.setAttribute("aria-describedby", `${cur} ${id}`);
  }
}

function removeDescribedBy(el: HTMLElement, id: string): void {
  const cur = el.getAttribute("aria-describedby");
  if (!cur) return;
  const next = cur
    .split(/\s+/)
    .filter((t) => t && t !== id)
    .join(" ");
  if (next) {
    el.setAttribute("aria-describedby", next);
  } else {
    el.removeAttribute("aria-describedby");
  }
}

/**
 * Attach a Top Layer tooltip / interactive hover card to any native DOM element.
 *
 * Supports warm {@link HoverGroup} coordination, {@link SafeTriangle} diagonal hover corridors,
 * keyboard focus & Escape dismissal, and automatic `aria-describedby` wiring.
 */
export function attachTooltip(target: HTMLElement, input: TooltipContent | TooltipOptions): TooltipHandle {
  const opts: TooltipOptions =
    typeof input === "object" && input !== null && "content" in input ? input : { content: input };

  const s = scope({ name: "Tooltip" });
  const tooltipId = `embra-tooltip-${++tooltipIdSeq}`;
  const open$ = s.use(writable(false));
  const timer = s.use(scopeOne());
  const triangleSlot = s.use(scopeOne());

  const interactive = opts.interactive ?? false;
  const showArrow = opts.showArrow ?? true;
  const openOnFocus = opts.openOnFocus ?? true;
  const openDelay = opts.openDelay ?? opts.group?.openDelay ?? 400;
  const closeDelay = opts.closeDelay ?? opts.group?.closeDelay ?? 120;

  const closeImmediate = () => {
    timer.flush();
    triangleSlot.flush();
    if (!open$.peek()) return;
    open$.set(false);
    removeDescribedBy(target, tooltipId);
    opts.group?._notifyClosed(closeImmediate);
  };

  const openImmediate = () => {
    timer.flush();
    triangleSlot.flush();
    opts.group?._registerActive(closeImmediate);
    if (open$.peek()) return;
    open$.set(true);
    addDescribedBy(target, tooltipId);
  };

  const scheduleOpen = () => {
    triangleSlot.flush();
    if (open$.peek()) {
      timer.flush();
      return;
    }
    const delay = opts.group?._isWarm() ? 0 : openDelay;
    if (delay <= 0) {
      openImmediate();
    } else {
      timer.use(timeout(openImmediate, delay));
    }
  };

  const scheduleClose = () => {
    timer.flush();
    if (closeDelay <= 0) {
      closeImmediate();
    } else {
      timer.use(timeout(closeImmediate, closeDelay));
    }
  };

  const overlay = s.use(
    Overlay({
      id: tooltipId,
      anchor: target,
      open$,
      side: opts.side ?? "top",
      align: opts.align ?? "center",
      offset: opts.offset ?? (showArrow ? 8 : 6),
      padding: opts.padding ?? 8,
      role: "tooltip",
      className: opts.className ? `embra-tooltip ${opts.className}` : "embra-tooltip",
      pointerEvents: interactive ? "auto" : "none",
      closeOnEscape: true,
      closeOnOutsideClick: false,
      host: opts.host,
      onClose: closeImmediate,
      render: (contentScope) => {
        const arrow = showArrow
          ? contentScope.h("span", {
              className: "embra-tooltip-arrow",
              attrs: { "aria-hidden": "true", "data-embra-tooltip-arrow": "" },
            })
          : null;

        let body: Node;
        if (typeof opts.content === "function") {
          const built = opts.content(contentScope);
          body = built instanceof Node ? built : contentScope.h(built);
        } else {
          body = contentScope.h("span", { className: "embra-tooltip-text" }, opts.content);
        }

        if (interactive) {
          contentScope.use(
            listen(overlay.el, "pointerenter", () => {
              timer.flush();
              triangleSlot.flush();
            }),
          );
          contentScope.use(
            listen(overlay.el, "pointerleave", () => {
              scheduleClose();
            }),
          );
          contentScope.use(
            listen(overlay.el, "focusin", () => {
              timer.flush();
            }),
          );
          contentScope.use(
            listen(overlay.el, "focusout", (e) => {
              const next = e.relatedTarget as Node | null;
              if (next && (overlay.el.contains(next) || target.contains(next))) return;
              scheduleClose();
            }),
          );
        }

        const bodyEl = contentScope.h(
          "div",
          {
            className: "embra-tooltip-body",
            attrs: { "data-embra-tooltip-body": "" },
          },
          body,
        );
        if (!arrow) return bodyEl;
        const frag = target.ownerDocument.createDocumentFragment();
        frag.append(arrow, bodyEl);
        return frag;
      },
    }),
  );

  const win = target.ownerDocument.defaultView as Window;

  s.use(listen(target, "pointerenter", scheduleOpen));
  s.use(
    listen(target, "pointerleave", (e) => {
      if (!open$.peek()) {
        timer.flush();
        return;
      }
      if (!interactive) {
        scheduleClose();
        return;
      }

      const rect = overlay.el.getBoundingClientRect();
      const tri = new SafeTriangle(
        e.clientX,
        e.clientY,
        { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
        6,
      );
      triangleSlot.use(
        listen(win, "pointermove", (moveEvent) => {
          if (!tri.contains(moveEvent.clientX, moveEvent.clientY)) {
            triangleSlot.flush();
            scheduleClose();
          }
        }),
      );
      // Fallback close if the pointer leaves the window without moving further
      timer.use(timeout(closeImmediate, Math.max(closeDelay, 250)));
    }),
  );

  s.use(
    listen(target, "pointerdown", () => {
      if (!interactive) {
        closeImmediate();
      }
    }),
  );

  if (openOnFocus) {
    s.use(listen(target, "focusin", openImmediate));
    s.use(
      listen(target, "focusout", (e) => {
        const next = e.relatedTarget as Node | null;
        if (interactive && next && overlay.el.contains(next)) return;
        closeImmediate();
      }),
    );
  }

  s.use(listen(win, "blur", closeImmediate));
  s.use(closeImmediate);

  return {
    open$,
    overlay,
    open: openImmediate,
    close: closeImmediate,
    dispose: s.dispose,
  };
}
