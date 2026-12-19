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
import {
  boolStr,
  cx,
  getElementRect,
  getElementSize,
  getMaybeReadable,
  getViewportRect,
  rectEqual,
  sizeEqual,
} from "./shared";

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
  /**
   * Host element or ShadowRoot receiving the Top Layer node.
   * For element anchors, defaults to the nearest ancestor carrying `[data-theme]` or `[data-density]`
   * (so Top Layer overlays inherit subtree theme/density tokens), then the anchor's `ShadowRoot`, or
   * `document.body`. Virtual `Rect` anchors default to `document.body`; pass `host` explicitly inside
   * Shadow DOM or themed subtrees.
   */
  readonly host?: Element | ShadowRoot;
  /** Optional `id` on the overlay surface element. */
  readonly id?: string;
  /** WAI-ARIA role applied to the overlay surface element. */
  readonly role?: AriaRole;
  /** Accessible label (`aria-label`) applied to the overlay surface element. */
  readonly ariaLabel?: string;
  /** Extra CSS class name(s) appended to `.embra-overlay` on the surface element. */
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
 *
 * While open, the surface `el` carries `data-embra-overlay`, `data-state="open"`,
 * `data-side` (`"top" | "bottom" | "left" | "right"`), `data-align` (`"start" | "center" | "end"`),
 * `data-flipped` (`"true" | "false"`), and CSS custom properties `--embra-overlay-max-width`,
 * `--embra-overlay-max-height`, and `--embra-arrow-offset`.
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
  readonly el_: HTMLDivElement;
  readonly viewport$_: Owned<Writable<Rect>>;
  readonly size$_: Owned<Writable<Size>>;
  readonly anchor$_: Readable<Rect | null>;
  readonly anchorW$_?: Owned<Writable<Rect | null>>;
}

function getShadowRoot(node: Node | null): ShadowRoot | null {
  const root = node?.getRootNode();
  return root && root.nodeType === 11 && "host" in root ? (root as ShadowRoot) : null;
}

function collectClosedHosts(node: Node | null, hosts: Element[] | null): Element[] | null {
  let shadow = getShadowRoot(node);
  while (shadow) {
    if (shadow.mode === "closed") {
      if (!hosts) hosts = [];
      if (!hosts.includes(shadow.host)) hosts.push(shadow.host);
    }
    shadow = getShadowRoot(shadow.host);
  }
  return hosts;
}

function findThemeHost(anchor: HTMLElement): Element | null {
  const doc = anchor.ownerDocument;
  let cur = anchor.parentElement;
  while (cur && cur !== doc.documentElement && cur !== doc.body) {
    if (cur.hasAttribute("data-theme") || cur.hasAttribute("data-density")) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

function resolveDefaultHost(anchor: HTMLElement | null): Element | ShadowRoot {
  if (!anchor) return document.body;
  return findThemeHost(anchor) ?? getShadowRoot(anchor) ?? anchor.ownerDocument.body;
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
  let prevTop = NaN;
  let prevLeft = NaN;
  let prevMaxW = NaN;
  let prevMaxH = NaN;
  let prevArrow = NaN;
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
    const flipped = boolStr(result.flipped);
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
          const anchorRect = session.anchor$_.value;
          if (!anchorRect) return null;
          return layout2d(session.viewport$_.value, session.size$_.value, anchorRect, {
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
    return this.session$_.peek()?.el_ ?? null;
  }

  reposition(): void {
    const session = this.session$_.peek();
    if (!session || !session.el_.isConnected) return;
    batch(() => {
      session.viewport$_.set(getViewportRect(session.el_.ownerDocument));
      session.size$_.set(getElementSize(session.el_));
      if (session.anchorW$_) {
        session.anchorW$_.set(resolveAnchorRect(this.opts_.anchor as HTMLElement | (() => Rect | null)));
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
        className: cx("embra-overlay", opts.className),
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
          pointerEvents: opts.pointerEvents ?? "auto",
        },
      });

      const readableAnchor = isReadable<Rect | null>(opts.anchor);
      const elementAnchor = !readableAnchor && typeof opts.anchor !== "function" ? opts.anchor : null;
      const host = opts.host ?? resolveDefaultHost(elementAnchor);
      openScope.use(mount(host, surface));
      openScope.use(mount(surface, opts.render(openScope, surface)));
      showTopLayer(surface);
      openScope.use(() => hideTopLayer(surface));

      const doc = surface.ownerDocument;
      const win = doc.defaultView ?? window;
      const viewport$ = openScope.use(writable(getViewportRect(doc), { equal: sizeEqual }));
      const surfaceSize$ = openScope.use(writable<Size>(getElementSize(surface), { equal: sizeEqual }));
      const writableAnchor$ = readableAnchor
        ? undefined
        : openScope.use(
            writable(resolveAnchorRect(opts.anchor as HTMLElement | (() => Rect | null)), { equal: rectEqual }),
          );

      const session: OpenSession = {
        scope_: openScope,
        el_: surface,
        viewport$_: viewport$,
        size$_: surfaceSize$,
        anchor$_: readableAnchor ? opts.anchor : (writableAnchor$ as Owned<Writable<Rect | null>>),
        anchorW$_: writableAnchor$,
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
        rafId = win.requestAnimationFrame(() => {
          rafId = 0;
          this.reposition();
        });
      };
      openScope.use(() => {
        if (rafId) {
          win.cancelAnimationFrame(rafId);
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
        let cur: Node | null = elementAnchor;
        while (cur) {
          const slot = (cur as Element).assignedSlot;
          if (slot) {
            cur = slot;
            continue;
          }
          const parent = cur.parentNode;
          if (parent && parent.nodeType === 11 && "host" in parent) {
            openScope.use(listen(parent, "scroll", schedule, { capture: true, passive: true }));
            cur = (parent as ShadowRoot).host;
          } else {
            cur = parent;
          }
        }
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
        const closedHosts = collectClosedHosts(elementAnchor, collectClosedHosts(surface, null));

        const isInside = (path: EventTarget[]) =>
          path.includes(surface) || (elementAnchor !== null && path.includes(elementAnchor));

        if (!closedHosts) {
          openScope.use(
            listen(
              doc,
              "pointerdown",
              (e) => {
                if (isInside(e.composedPath())) return;
                opts.onClose?.("outside-click");
              },
              true,
            ),
          );
        } else {
          let insideEvent: Event | null = null;
          const markInside = (e: Event) => {
            insideEvent = e;
          };
          const hitsClosed = (path: EventTarget[]) => {
            for (let i = 0; i < closedHosts.length; i++) {
              if (path.includes(closedHosts[i])) return true;
            }
            return false;
          };
          openScope.use(listen(surface, "pointerdown", markInside, true));
          if (elementAnchor) {
            openScope.use(listen(elementAnchor, "pointerdown", markInside, true));
          }
          openScope.use(
            listen(
              doc,
              "pointerdown",
              (e) => {
                const path = e.composedPath();
                if (isInside(path) || hitsClosed(path)) return;
                opts.onClose?.("outside-click");
              },
              true,
            ),
          );
          openScope.use(
            listen(doc, "pointerdown", (e) => {
              const wasInside = insideEvent === e;
              insideEvent = null;
              if (!wasInside && hitsClosed(e.composedPath())) {
                opts.onClose?.("outside-click");
              }
            }),
          );
        }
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
 *
 * DOM attributes & CSS vars on the mounted surface (`el`): `data-embra-overlay`, `data-state="open"`,
 * `data-side`, `data-align`, `data-flipped`, `--embra-overlay-max-width`, `--embra-overlay-max-height`,
 * and `--embra-arrow-offset`.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (mechanical popover UA reset + baseline
 * `z-index`, zero aesthetic opinion) or `@embra/ui/styles.css` (full visual system).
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
  /** Reactive open state synchronized with `trigger[aria-expanded]` and `overlay`. */
  readonly open$: Readable<boolean>;
  /** Underlying {@link Overlay} surface controller (defaults to `role="dialog"`). */
  readonly overlay: Overlay;
  /** Open the popover if currently closed. */
  open(): void;
  /** Close the popover if currently open. */
  close(): void;
  /** Toggle between open and closed states. */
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
            trigger.setAttribute("aria-expanded", boolStr(isOpen));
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
 * (`aria-expanded`, `aria-controls`), default surface `role="dialog"`, and click toggle.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (mechanical base) or
 * `@embra/ui/styles.css` (full visual system).
 */
export function Popover(options: PopoverOptions): Popover {
  return new PopoverImpl(options);
}
