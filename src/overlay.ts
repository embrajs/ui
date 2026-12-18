import { type IDisposable, type OwnedScope, scope } from "@embra/disposable";
import { el, listen, type MountTarget, mount, trackSize, type ViewScope, viewScope } from "@embra/dom";
import { batch, computed, isReadable, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import {
  type AriaRole,
  focusTrap,
  type Layout2DResult,
  layout2d,
  type PlacementAlign,
  type PlacementSide,
  type Rect,
  type Size,
} from "@embra/ui/primitives";
import { getElementRect, getElementSize, getMaybeReadable, getViewportRect, rectEqual, sizeEqual } from "./shared";

/** Reason passed to {@link OverlayOptions.onClose}. */
export type OverlayCloseReason = "escape" | "outside-click";

/** Anchor element, reactive rect signal, or virtual rect supplier for {@link Overlay}. */
export type OverlayAnchor = HTMLElement | Readable<Rect | null> | (() => Rect | null);

/** Options for {@link Overlay}. */
export interface OverlayOptions {
  /** Target element, reactive rect signal, or callback supplying the anchor bounding rect. */
  readonly anchor: OverlayAnchor;
  /** Reactive open state controlling Top Layer mounting and content lifetime. */
  readonly open$: Readable<boolean>;
  /** Preferred placement side. Defaults to `"bottom"`. */
  readonly side?: PlacementSide | Readable<PlacementSide>;
  /** Cross-axis alignment. Defaults to `"start"`. */
  readonly align?: PlacementAlign | Readable<PlacementAlign>;
  /** Gap in pixels between anchor and overlay. Defaults to `6`. */
  readonly offset?: number | Readable<number>;
  /** Viewport edge padding in pixels. Defaults to `8`. */
  readonly padding?: number | Readable<number>;
  /** Flip to opposite side when overflowing viewport. Defaults to `true`. */
  readonly flip?: boolean | Readable<boolean>;
  /** Shift along cross axis to stay inside viewport. Defaults to `true`. */
  readonly shift?: boolean | Readable<boolean>;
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
  readonly render: (s: ViewScope, surface: HTMLDivElement) => MountTarget;
}

/**
 * Top Layer (`popover="manual"`) collision-aware floating surface controller.
 */
export interface Overlay extends IDisposable {
  /** Mounted Top Layer surface element while open, or `null` while closed. */
  readonly el: HTMLDivElement | null;
  /** Reactive placement snapshot derived from geometry and layout inputs (`null` while closed). */
  readonly placement$: Readable<Layout2DResult | null>;
  /**
   * Re-read DOM geometry (`viewport`, `surface`, and non-reactive `anchor`) into the placement
   * signals. Only needed as an escape hatch when an element anchor shifts without scroll or resize.
   */
  reposition(): void;
}

interface OpenSession {
  readonly scope_: OwnedScope<ViewScope>;
  readonly surface_: HTMLDivElement;
  readonly viewport$_: Owned<Writable<Rect>>;
  readonly surfaceSize$_: Owned<Writable<Size>>;
  readonly anchorRect$_: Readable<Rect | null>;
  readonly writableAnchor$_?: Owned<Writable<Rect | null>>;
}

function resolveAnchorRect(anchor: HTMLElement | (() => Rect | null)): Rect | null {
  if (typeof anchor === "function") {
    return anchor();
  }
  return anchor.isConnected ? getElementRect(anchor) : null;
}

function placementEqual(a: Layout2DResult | null, b: Layout2DResult | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.round(a.top) === Math.round(b.top) &&
    Math.round(a.left) === Math.round(b.left) &&
    Math.round(a.maxWidth) === Math.round(b.maxWidth) &&
    Math.round(a.maxHeight) === Math.round(b.maxHeight) &&
    Math.round(a.arrowOffset) === Math.round(b.arrowOffset) &&
    a.side === b.side &&
    a.align === b.align &&
    a.flipped === b.flipped
  );
}

function showTopLayer(node: HTMLElement): void {
  if (typeof node.showPopover === "function") {
    node.setAttribute("popover", "manual");
    try {
      node.showPopover();
    } catch {
      // Ignore if already open.
    }
  }
}

function hideTopLayer(node: HTMLElement): void {
  if (typeof node.hidePopover === "function") {
    try {
      node.hidePopover();
    } catch {
      // Ignore if already closed.
    }
  }
}

function createPlacementApplier(surface: HTMLDivElement): (result: Layout2DResult | null) => void {
  const style = surface.style;
  let prevHidden = false;
  let prevTop = Number.NaN;
  let prevLeft = Number.NaN;
  let prevMaxW = Number.NaN;
  let prevMaxH = Number.NaN;
  let prevArrow = Number.NaN;
  let prevSide = "";
  let prevAlign = "";
  let prevFlipped = "";

  return (result) => {
    if (!result) {
      prevHidden = true;
      style.visibility = "hidden";
      return;
    }
    if (prevHidden) {
      prevHidden = false;
      style.visibility = "";
    }
    const top = Math.round(result.top);
    if (top !== prevTop) style.top = `${(prevTop = top)}px`;
    const left = Math.round(result.left);
    if (left !== prevLeft) style.left = `${(prevLeft = left)}px`;
    const maxW = Math.round(result.maxWidth);
    if (maxW !== prevMaxW) style.setProperty("--embra-overlay-max-width", `${(prevMaxW = maxW)}px`);
    const maxH = Math.round(result.maxHeight);
    if (maxH !== prevMaxH) style.setProperty("--embra-overlay-max-height", `${(prevMaxH = maxH)}px`);
    const arrow = Math.round(result.arrowOffset);
    if (arrow !== prevArrow) style.setProperty("--embra-arrow-offset", `${(prevArrow = arrow)}px`);
    if (result.side !== prevSide) surface.setAttribute("data-side", (prevSide = result.side));
    if (result.align !== prevAlign) surface.setAttribute("data-align", (prevAlign = result.align));
    const flipped = result.flipped ? "true" : "false";
    if (flipped !== prevFlipped) surface.setAttribute("data-flipped", (prevFlipped = flipped));
  };
}

class OverlayImpl implements Overlay {
  readonly placement$: Owned<Readable<Layout2DResult | null>>;

  readonly scope_ = scope();
  readonly opts_: OverlayOptions;
  readonly session$_: Owned<Writable<OpenSession | null>>;

  constructor(options: OverlayOptions) {
    this.opts_ = options;
    this.session$_ = this.scope_.use(writable<OpenSession | null>(null));
    this.placement$ = this.scope_.use(
      computed<Layout2DResult | null>(
        () => {
          const session = this.session$_.value;
          if (!session) return null;
          const anchorRect = session.anchorRect$_.value;
          if (!anchorRect) return null;
          return layout2d(session.viewport$_.value, session.surfaceSize$_.value, anchorRect, {
            side: getMaybeReadable(this.opts_.side) ?? "bottom",
            align: getMaybeReadable(this.opts_.align) ?? "start",
            offset: getMaybeReadable(this.opts_.offset) ?? 6,
            padding: getMaybeReadable(this.opts_.padding) ?? 8,
            flip: getMaybeReadable(this.opts_.flip) ?? true,
            shift: getMaybeReadable(this.opts_.shift) ?? true,
          });
        },
        { equal: placementEqual },
      ),
    );
    this.scope_.use(this.close_);

    try {
      this.scope_.use(
        options.open$.subscribe(
          (isOpen) => {
            if (isOpen) {
              this.open_();
            } else {
              this.close_();
            }
          },
          { sync: true },
        ),
      );
    } catch (err) {
      this.dispose();
      throw err;
    }
  }

  get el(): HTMLDivElement | null {
    return this.session$_.peek()?.surface_ ?? null;
  }

  reposition(): void {
    const session = this.session$_.peek();
    if (!session || !session.surface_.isConnected) return;
    batch(() => {
      session.viewport$_.set(getViewportRect(session.surface_.ownerDocument));
      session.surfaceSize$_.set(getElementSize(session.surface_));
      if (session.writableAnchor$_) {
        session.writableAnchor$_.set(resolveAnchorRect(this.opts_.anchor as HTMLElement | (() => Rect | null)));
      }
    });
  }

  dispose(): void {
    this.scope_.dispose();
  }

  open_(): void {
    if (this.session$_.peek()) return;
    const opts = this.opts_;
    const openScope = viewScope();

    try {
      const surface = el("div", {
        id: opts.id,
        className: opts.className ? `embra-overlay ${opts.className}` : "embra-overlay",
        attrs: {
          role: opts.role,
          "aria-label": opts.ariaLabel,
          "data-embra-overlay": "",
          "data-state": "open",
        },
        style: {
          position: "fixed",
          inset: "auto",
          margin: "0",
          zIndex: "9999",
          pointerEvents: opts.pointerEvents ?? "auto",
        },
      });

      openScope.use(mount(surface, opts.render(openScope, surface)));

      const readableAnchor = isReadable<Rect | null>(opts.anchor);
      const elementAnchor = !readableAnchor && typeof opts.anchor !== "function" ? opts.anchor : null;
      const host = opts.host ?? (elementAnchor ? elementAnchor.ownerDocument.body : document.body);
      openScope.use(mount(host, surface));
      showTopLayer(surface);
      openScope.use(() => hideTopLayer(surface));

      const doc = surface.ownerDocument;
      const win = doc.defaultView as Window;
      const viewport$ = openScope.use(writable(getViewportRect(doc), { equal: sizeEqual }));
      const surfaceSize$ = openScope.use(writable<Size>(getElementSize(surface), { equal: sizeEqual }));
      const writableAnchor$ = readableAnchor
        ? undefined
        : openScope.use(
            writable(resolveAnchorRect(opts.anchor as HTMLElement | (() => Rect | null)), { equal: rectEqual }),
          );

      const session: OpenSession = {
        scope_: openScope,
        surface_: surface,
        viewport$_: viewport$,
        surfaceSize$_: surfaceSize$,
        anchorRect$_: readableAnchor ? opts.anchor : (writableAnchor$ as Owned<Writable<Rect | null>>),
        writableAnchor$_: writableAnchor$,
      };

      this.session$_.set(session);
      openScope.use(this.placement$.subscribe(createPlacementApplier(surface), { sync: true }));

      openScope.use(
        trackSize(surface, () => {
          surfaceSize$.set(getElementSize(surface));
        }),
      );
      let rafId = 0;
      const schedule = () => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          this.reposition();
        });
      };
      openScope.use(() => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      });

      openScope.use(listen(win, "resize", schedule, { passive: true }));
      if (writableAnchor$) {
        if (elementAnchor) {
          openScope.use(
            trackSize(elementAnchor, () => {
              writableAnchor$.set(resolveAnchorRect(elementAnchor));
            }),
          );
        }
        openScope.use(listen(win, "scroll", schedule, { capture: true, passive: true }));
      }

      if (opts.closeOnEscape ?? true) {
        openScope.use(
          listen(win, "keydown", (e) => {
            if (e.key === "Escape") {
              opts.onClose?.("escape");
            }
          }),
        );
      }

      if (opts.closeOnOutsideClick ?? true) {
        openScope.use(
          listen(
            doc,
            "pointerdown",
            (e) => {
              const target = e.target as Node;
              if (surface.contains(target)) return;
              if (elementAnchor?.contains(target)) return;
              opts.onClose?.("outside-click");
            },
            true,
          ),
        );
      }

      if (opts.trapFocus) {
        openScope.use(focusTrap(surface, { restoreFocus: opts.restoreFocus }));
      }
    } catch (err) {
      this.session$_.set(null);
      openScope.dispose();
      throw err;
    }
  }

  readonly close_ = (): void => {
    const session = this.session$_.peek();
    if (!session) return;
    this.session$_.set(null);
    session.scope_.dispose();
  };
}

/**
 * Create a Top Layer (`popover="manual"`) collision-aware floating surface built on {@link layout2d}.
 *
 * Allocates zero DOM nodes, observers, or global listeners while closed; constructs and mounts
 * its surface lazily only while `open$` is `true`, derives `placement$` reactively from geometry
 * and layout signals, and tears down deterministically on close.
 */
export function Overlay(options: OverlayOptions): Overlay {
  return new OverlayImpl(options);
}

/** Options for {@link Popover}. */
export interface PopoverOptions extends Omit<OverlayOptions, "anchor" | "open$" | "onClose"> {
  /** Trigger element anchoring and toggling the popover. */
  readonly trigger: HTMLElement;
  /** Initial open state. Defaults to `false`. */
  readonly defaultOpen?: boolean;
  /** Bind click on `trigger` to toggle popover automatically. Defaults to `true`. */
  readonly toggleOnClick?: boolean;
  /** Callback fired when open state changes. */
  readonly onOpenChange?: (open: boolean) => void;
}

/**
 * Stateful trigger-bound popover controller wrapping {@link Overlay} with ARIA trigger wiring
 * (`aria-expanded`, `aria-controls`) and click toggle.
 */
export interface Popover extends IDisposable {
  readonly open$: Readable<boolean>;
  readonly overlay: Overlay;
  open(): void;
  close(): void;
  toggle(): void;
}

let popoverIdSeq = 0;

class PopoverImpl implements Popover {
  readonly open$: Owned<Writable<boolean>>;
  readonly overlay: Overlay;

  readonly scope_ = scope();
  readonly onOpenChange_: ((open: boolean) => void) | undefined;

  constructor(options: PopoverOptions) {
    const { trigger, defaultOpen = false, toggleOnClick = true, onOpenChange, ...overlayOpts } = options;
    this.onOpenChange_ = onOpenChange;
    this.open$ = this.scope_.use(writable(defaultOpen));

    try {
      const id = overlayOpts.id ?? `embra-popover-${++popoverIdSeq}`;
      trigger.setAttribute("aria-controls", id);
      this.scope_.use(() => {
        trigger.removeAttribute("aria-expanded");
        trigger.removeAttribute("aria-controls");
      });
      this.scope_.use(
        this.open$.subscribe(
          (isOpen) => {
            trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
          },
          { sync: true },
        ),
      );

      this.overlay = this.scope_.use(
        Overlay({
          ...overlayOpts,
          id,
          anchor: trigger,
          open$: this.open$,
          role: overlayOpts.role ?? "dialog",
          onClose: this.close,
        }),
      );

      if (toggleOnClick) {
        this.scope_.use(listen(trigger, "click", this.toggle));
      }
    } catch (err) {
      this.dispose();
      throw err;
    }
  }

  open(): void {
    this.setOpen_(true);
  }

  readonly close = (): void => {
    this.setOpen_(false);
  };

  readonly toggle = (): void => {
    this.setOpen_(!this.open$.peek());
  };

  dispose(): void {
    this.scope_.dispose();
  }

  setOpen_(next: boolean): void {
    if (this.open$.peek() === next) return;
    try {
      this.open$.set(next);
    } catch (err) {
      this.open$.set(false);
      throw err;
    }
    this.onOpenChange_?.(next);
  }
}

/**
 * Create a stateful trigger-bound popover controller wrapping {@link Overlay} with ARIA trigger wiring
 * (`aria-expanded`, `aria-controls`) and click toggle.
 */
export function Popover(options: PopoverOptions): Popover {
  return new PopoverImpl(options);
}
