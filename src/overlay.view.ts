import { type Disposer, scope, scopeOne } from "@embra/disposable";
import { listen, trackSize, type View, type ViewScope, view, viewScope } from "@embra/dom";
import { derived, type Readable, writable } from "@embra/reactivity";
import {
  type AriaRole,
  focusTrap,
  type Layout2DResult,
  layout2d,
  type PlacementAlign,
  type PlacementSide,
  type Rect,
} from "@embra/ui/primitives";

/** Reason passed to {@link OverlayProps.onClose}. */
export type OverlayCloseReason = "escape" | "outside-click";

/** Anchor element or virtual rect supplier for {@link Overlay}. */
export type OverlayAnchor = HTMLElement | (() => Rect | null);

/** Props for {@link Overlay}. */
export interface OverlayProps {
  /** Target element or callback supplying the anchor bounding rect. */
  readonly anchor: OverlayAnchor;
  /** Reactive open state controlling Top Layer mounting and content lifetime. */
  readonly open$: Readable<boolean>;
  /** Preferred placement side. Defaults to `"bottom"`. */
  readonly side?: PlacementSide;
  /** Cross-axis alignment. Defaults to `"start"`. */
  readonly align?: PlacementAlign;
  /** Gap in pixels between anchor and overlay. Defaults to `6`. */
  readonly offset?: number;
  /** Viewport edge padding in pixels. Defaults to `8`. */
  readonly padding?: number;
  /** Flip to opposite side when overflowing viewport. Defaults to `true`. */
  readonly flip?: boolean;
  /** Shift along cross axis to stay inside viewport. Defaults to `true`. */
  readonly shift?: boolean;
  /** Dismiss on Escape key. Defaults to `true`. */
  readonly closeOnEscape?: boolean;
  /** Dismiss on pointerdown outside overlay and anchor. Defaults to `true`. */
  readonly closeOnOutsideClick?: boolean;
  /** Trap Tab focus inside overlay while open. Defaults to `false`. */
  readonly trapFocus?: boolean;
  /** Restore focus to previously focused element when closed. Defaults to `false`. */
  readonly restoreFocus?: boolean;
  /** Host element receiving the Top Layer node. Defaults to `document.body`. */
  readonly host?: HTMLElement;
  /** Optional `id` on the overlay surface element. */
  readonly id?: string;
  readonly role?: AriaRole;
  readonly ariaLabel?: string;
  readonly className?: string;
  /** Non-interactive overlays (e.g. simple tooltips) disable pointer events on the surface. */
  readonly pointerEvents?: "auto" | "none";
  /** Callback invoked when the user requests dismissal. */
  readonly onClose?: (reason: OverlayCloseReason) => void;
  /** Lazy renderer invoked only while open; its scope disposes immediately on close. */
  readonly render: (s: ViewScope) => Node | View<Node>;
}

/** View and controller returned by {@link Overlay}. */
export interface OverlayView extends View<HTMLDivElement> {
  readonly placement$: Readable<Layout2DResult | null>;
  /** Re-measure anchor and overlay and update coordinates immediately. */
  reposition(): void;
}

function resolveAnchorRect(anchor: OverlayAnchor): Rect | null {
  if (typeof anchor === "function") {
    return anchor();
  }
  if (!anchor.isConnected) return null;
  const r = anchor.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function getViewportRect(doc: Document): Rect {
  const win = doc.defaultView as Window;
  return {
    top: 0,
    left: 0,
    width: win.innerWidth,
    height: win.innerHeight,
  };
}

function showTopLayer(el: HTMLElement): void {
  if (typeof el.showPopover === "function") {
    el.setAttribute("popover", "manual");
    try {
      el.showPopover();
    } catch {
      // Ignore if already open.
    }
  }
}

function hideTopLayer(el: HTMLElement): void {
  if (typeof el.hidePopover === "function") {
    try {
      el.hidePopover();
    } catch {
      // Ignore if already closed.
    }
  }
}

/**
 * Top Layer (`popover="manual"`) collision-aware floating surface built on {@link layout2d}.
 *
 * Mounts its surface in the browser Top Layer (bypassing `overflow: hidden` and `z-index` traps),
 * constructs content lazily only while `open$` is true, and disposes content cleanly on close.
 */
export function Overlay(props: OverlayProps): OverlayView {
  const side = props.side ?? "bottom";
  const align = props.align ?? "start";
  const offset = props.offset ?? 6;
  const padding = props.padding ?? 8;
  const flip = props.flip ?? true;
  const shift = props.shift ?? true;
  const closeOnEscape = props.closeOnEscape ?? true;
  const closeOnOutsideClick = props.closeOnOutsideClick ?? true;
  const enableFocusTrap = props.trapFocus ?? false;
  const restoreFocus = props.restoreFocus ?? false;
  const pointerEvents = props.pointerEvents ?? "auto";

  let placementSignal!: Readable<Layout2DResult | null>;
  let repositionFn!: () => void;

  const v = view(
    (s) => {
      const placement$ = s.use(writable<Layout2DResult | null>(null));
      placementSignal = placement$;

      const activeSlot = s.use(scopeOne());
      const frameSlot = s.use(scopeOne());

      const surface = s.h("div", {
        id: props.id,
        className: props.className ? `embra-overlay ${props.className}` : "embra-overlay",
        hidden: true,
        attrs: {
          role: props.role,
          "aria-label": props.ariaLabel,
          "data-embra-overlay": "",
          "data-state": derived(props.open$, (open) => (open ? "open" : "closed")),
          "data-side": derived(placement$, (p) => p?.side),
          "data-align": derived(placement$, (p) => p?.align),
          "data-flipped": derived(placement$, (p) => (p?.flipped ? "true" : "false")),
        },
        style: {
          position: "fixed",
          inset: "auto",
          margin: "0",
          zIndex: "9999",
          top: derived(placement$, (p) => (p ? `${Math.round(p.top)}px` : "0px")),
          left: derived(placement$, (p) => (p ? `${Math.round(p.left)}px` : "0px")),
          pointerEvents,
          "--embra-overlay-max-width": derived(placement$, (p) => (p ? `${Math.round(p.maxWidth)}px` : "")),
          "--embra-overlay-max-height": derived(placement$, (p) => (p ? `${Math.round(p.maxHeight)}px` : "")),
          "--embra-arrow-offset": derived(placement$, (p) => (p ? `${Math.round(p.arrowOffset)}px` : "0px")),
        },
      });

      const reposition = () => {
        if (!props.open$.peek() || !surface.isConnected) return;
        const anchorRect = resolveAnchorRect(props.anchor);
        if (!anchorRect) return;
        const rect = surface.getBoundingClientRect();
        const doc = surface.ownerDocument;
        const result = layout2d(getViewportRect(doc), { width: rect.width, height: rect.height }, anchorRect, {
          side,
          align,
          offset,
          padding,
          flip,
          shift,
        });
        placement$.set(result);
      };

      const scheduleReposition = () => {
        const id = requestAnimationFrame(reposition);
        frameSlot.use(() => cancelAnimationFrame(id));
      };

      repositionFn = reposition;

      const teardownSurface = () => {
        frameSlot.flush();
        activeSlot.flush();
        hideTopLayer(surface);
        surface.hidden = true;
        surface.remove();
        placement$.set(null);
      };

      s.use(teardownSurface);

      s.use(
        props.open$.subscribe(
          (isOpen) => {
            if (!isOpen) {
              teardownSurface();
              return;
            }

            const openScope = viewScope({ name: "Overlay:open" });
            activeSlot.use(openScope);

            const built = props.render(openScope);
            const contentNode = built instanceof Node ? built : openScope.h(built);
            surface.appendChild(contentNode);
            openScope.use(() => {
              surface.textContent = "";
            });

            const host =
              props.host ?? (typeof props.anchor === "function" ? document.body : props.anchor.ownerDocument.body);
            host.appendChild(surface);
            surface.hidden = false;
            showTopLayer(surface);

            reposition();

            const doc = surface.ownerDocument;
            const win = doc.defaultView as Window;
            openScope.use(trackSize(surface, reposition));
            openScope.use(listen(win, "resize", scheduleReposition, { passive: true }));
            openScope.use(listen(win, "scroll", scheduleReposition, { capture: true, passive: true }));

            if (closeOnEscape) {
              openScope.use(
                listen(win, "keydown", (e) => {
                  if (e.key === "Escape") {
                    props.onClose?.("escape");
                  }
                }),
              );
            }

            if (closeOnOutsideClick) {
              openScope.use(
                listen(
                  doc,
                  "pointerdown",
                  (e) => {
                    const target = e.target as Node;
                    if (surface.contains(target)) return;
                    if (typeof props.anchor !== "function" && props.anchor.contains(target)) return;
                    props.onClose?.("outside-click");
                  },
                  true,
                ),
              );
            }

            if (enableFocusTrap) {
              openScope.use(focusTrap(surface, { restoreFocus }));
            }
          },
          { sync: true },
        ),
      );

      return surface;
    },
    { name: "Overlay" },
  );

  return {
    el: v.el,
    placement$: placementSignal,
    reposition: repositionFn,
    dispose: v.dispose,
  };
}

/** Props for {@link createPopover}. */
export interface PopoverProps extends Omit<OverlayProps, "anchor" | "open$" | "onClose"> {
  /** Trigger element anchoring and toggling the popover. */
  readonly trigger: HTMLElement;
  /** Initial open state. Defaults to `false`. */
  readonly defaultOpen?: boolean;
  /** Bind click on `trigger` to toggle popover automatically. Defaults to `true`. */
  readonly toggleOnClick?: boolean;
  /** Callback fired when open state changes. */
  readonly onOpenChange?: (open: boolean) => void;
}

/** Controller returned by {@link createPopover}. */
export interface PopoverController {
  readonly open$: Readable<boolean>;
  readonly overlay: OverlayView;
  open(): void;
  close(): void;
  toggle(): void;
  readonly dispose: Disposer;
}

let popoverIdSeq = 0;

/**
 * Stateful trigger-bound popover controller wrapping {@link Overlay} with ARIA trigger wiring
 * (`aria-expanded`, `aria-controls`) and click toggle.
 */
export function createPopover(props: PopoverProps): PopoverController {
  const s = scope({ name: "Popover" });
  const id = props.id ?? `embra-popover-${++popoverIdSeq}`;
  const open$ = s.use(writable(props.defaultOpen ?? false));
  const trigger = props.trigger;

  const setOpen = (next: boolean) => {
    if (open$.peek() === next) return;
    open$.set(next);
    props.onOpenChange?.(next);
  };

  const overlay = s.use(
    Overlay({
      ...props,
      id,
      anchor: trigger,
      open$,
      role: props.role ?? "dialog",
      onClose: () => setOpen(false),
    }),
  );

  trigger.setAttribute("aria-controls", id);
  s.use(
    open$.subscribe(
      (isOpen) => {
        trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
      },
      { sync: true },
    ),
  );
  s.use(() => {
    trigger.removeAttribute("aria-expanded");
    trigger.removeAttribute("aria-controls");
  });

  if (props.toggleOnClick ?? true) {
    s.use(
      listen(trigger, "click", () => {
        setOpen(!open$.peek());
      }),
    );
  }

  return {
    open$,
    overlay,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!open$.peek()),
    dispose: s.dispose,
  };
}
