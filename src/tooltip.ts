import { type IDisposable, type ScopeOne, scope, scopeOne, timeout } from "@embra/disposable";
import { el, listen, type MountTarget, mount, type ViewScope, when } from "@embra/dom";
import { derived, isReadable, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { type PlacementAlign, type PlacementSide, safeTriangle } from "@embra/ui/primitives";
import { Overlay } from "./overlay";
import { cx, getElementRect } from "./shared";

/** Content accepted by {@link Tooltip}. */
export type TooltipContent = string | Readable<string> | ((s: ViewScope) => MountTarget);

/** Options for {@link HoverGroup}. */
export interface HoverGroupOptions {
  /** Delay before opening the first tooltip in the group (ms). Defaults to `400`. */
  readonly openDelay?: number;
  /** Delay before closing after pointer leaves (ms). Defaults to `120`. */
  readonly closeDelay?: number;
  /** Warm window after closing during which sibling tooltips open immediately (ms). Defaults to `300`. */
  readonly warmupTimeout?: number;
}

/**
 * Coordinator sharing warm-open state across sibling {@link Tooltip} instances
 * so moving between adjacent triggers skips `openDelay` while warm.
 */
export interface HoverGroup extends IDisposable {
  /** Configured open delay in milliseconds for tooltips joining this group. */
  readonly openDelay: number;
  /** Configured close delay in milliseconds for tooltips joining this group. */
  readonly closeDelay: number;
  /** Close any active tooltip in the group immediately. */
  hideAll(): void;
}

class HoverGroupImpl implements HoverGroup {
  readonly openDelay: number;
  readonly closeDelay: number;

  readonly scope_ = scope();
  readonly timer_: ScopeOne;
  readonly delay_: number;
  active_: Tooltip | null = null;
  warm_ = false;

  constructor(options?: HoverGroupOptions) {
    this.timer_ = this.scope_.use(scopeOne());
    this.openDelay = options?.openDelay ?? 400;
    this.closeDelay = options?.closeDelay ?? 120;
    this.delay_ = options?.warmupTimeout ?? 300;
    this.scope_.use(() => {
      this.warm_ = false;
      this.hideAll();
    });
  }

  hideAll(): void {
    const active = this.active_;
    this.active_ = null;
    active?.close();
  }

  dispose(): void {
    this.scope_.dispose();
  }

  activate_(tip: Tooltip): void {
    if (this.scope_.disposed) return;
    if (this.active_ && this.active_ !== tip) {
      this.active_.close();
    }
    this.active_ = tip;
    this.timer_.flush();
    this.warm_ = true;
  }

  deactivate_(tip: Tooltip): void {
    if (this.active_ === tip) {
      this.active_ = null;
    }
    if (this.scope_.disposed) return;
    if (this.delay_ > 0) {
      this.warm_ = true;
      this.timer_.use(
        timeout(() => {
          this.warm_ = false;
        }, this.delay_),
      );
    } else {
      this.warm_ = false;
    }
  }
}

/**
 * Create a hover group sharing warm-open state across sibling {@link Tooltip} instances
 * so moving between adjacent triggers skips `openDelay` while warm.
 */
export function HoverGroup(options?: HoverGroupOptions): HoverGroup {
  return new HoverGroupImpl(options);
}

/** Options for {@link Tooltip}. */
export interface TooltipOptions {
  /** Plain text, reactive string, or rich view factory rendered inside the tooltip. */
  readonly content: TooltipContent;
  /** Preferred side relative to trigger. Defaults to `"top"`. */
  readonly side?: PlacementSide | Readable<PlacementSide>;
  /** Cross-axis alignment. Defaults to `"center"`. */
  readonly align?: PlacementAlign | Readable<PlacementAlign>;
  /** Gap in pixels between trigger and tooltip. Defaults to `8` when `showArrow` is true, `6` otherwise. */
  readonly offset?: number | Readable<number>;
  /** Viewport edge margin in pixels. Defaults to `8`. */
  readonly padding?: number | Readable<number>;
  /** Open delay in milliseconds (defaults to group's `openDelay` or `400`). */
  readonly openDelay?: number;
  /** Close delay in milliseconds (defaults to group's `closeDelay` or `120`). */
  readonly closeDelay?: number;
  /** Allow hovering/focusing inside the tooltip using a {@link safeTriangle} pointer corridor. Defaults to `false`. */
  readonly interactive?: boolean;
  /** Render a directional pointer arrow inside the tooltip. Defaults to `true`. */
  readonly showArrow?: boolean | Readable<boolean>;
  /** Open when the trigger receives keyboard focus. Defaults to `true`. */
  readonly openOnFocus?: boolean;
  /** Optional shared {@link HoverGroup} for instant warm handoff between sibling triggers. */
  readonly group?: HoverGroup;
  /** Extra CSS class name(s) appended to `.embra-overlay.embra-tooltip` on the surface element. */
  readonly className?: string;
  /** Host element or ShadowRoot receiving the Top Layer node. Defaults to `target`'s ShadowRoot or `document.body`. */
  readonly host?: Element | ShadowRoot;
}

/**
 * Top Layer tooltip / interactive hover card attached to a native DOM element.
 */
export interface Tooltip extends IDisposable {
  /** Reactive open state of the tooltip. */
  readonly open$: Readable<boolean>;
  /** Underlying {@link Overlay} surface controller (`role="tooltip"`). */
  readonly overlay: Overlay;
  /** Open the tooltip immediately, canceling any pending delay timer. */
  open(): void;
  /** Close the tooltip immediately, canceling any pending delay timer or safe-triangle corridor. */
  close(): void;
}

let tooltipIdSeq = 0;

function addDescribedBy(node: HTMLElement, id: string): void {
  const cur = node.getAttribute("aria-describedby");
  if (!cur) {
    node.setAttribute("aria-describedby", id);
    return;
  }
  if (!cur.split(/\s+/).includes(id)) {
    node.setAttribute("aria-describedby", `${cur} ${id}`);
  }
}

function removeDescribedBy(node: HTMLElement, id: string): void {
  const cur = node.getAttribute("aria-describedby");
  if (!cur) return;
  const next = cur
    .split(/\s+/)
    .filter((t) => t && t !== id)
    .join(" ");
  if (next) {
    node.setAttribute("aria-describedby", next);
  } else {
    node.removeAttribute("aria-describedby");
  }
}

function createArrow(): HTMLSpanElement {
  return el("span", {
    className: "embra-tooltip-arrow",
    attrs: { "aria-hidden": "true", "data-embra-tooltip-arrow": "" },
  });
}

class TooltipImpl implements Tooltip {
  readonly open$: Owned<Writable<boolean>>;
  readonly overlay: Overlay;

  readonly scope_ = scope();
  readonly el_: HTMLElement;
  readonly id_: string;
  readonly opts_: TooltipOptions;
  readonly group_: HoverGroupImpl | undefined;
  readonly slot_: ScopeOne;
  readonly openDelay_: number;
  readonly closeDelay_: number;

  constructor(target: HTMLElement, input: TooltipContent | TooltipOptions) {
    const opts: TooltipOptions =
      typeof input === "object" && input !== null && "content" in input ? input : { content: input };

    this.el_ = target;
    this.id_ = `embra-tooltip-${++tooltipIdSeq}`;
    this.opts_ = opts;
    this.group_ = opts.group as HoverGroupImpl | undefined;
    this.openDelay_ = opts.openDelay ?? opts.group?.openDelay ?? 400;
    this.closeDelay_ = opts.closeDelay ?? opts.group?.closeDelay ?? 120;
    this.open$ = this.scope_.use(writable(false));
    this.slot_ = this.scope_.use(scopeOne());

    const interactive = opts.interactive ?? false;
    const offset =
      opts.offset ??
      (isReadable(opts.showArrow)
        ? this.scope_.use(derived(opts.showArrow, (show) => (show ? 8 : 6)))
        : (opts.showArrow ?? true)
          ? 8
          : 6);

    this.overlay = this.scope_.use(
      Overlay({
        id: this.id_,
        anchor: target,
        open$: this.open$,
        side: opts.side ?? "top",
        align: opts.align ?? "center",
        offset,
        padding: opts.padding ?? 8,
        role: "tooltip",
        className: cx("embra-tooltip", opts.className),
        pointerEvents: interactive ? "auto" : "none",
        closeOnEscape: true,
        closeOnOutsideClick: interactive,
        host: opts.host,
        onClose: this.close,
        render: this.render_,
      }),
    );

    this.scope_.use(listen(target, "pointerenter", this.scheduleOpen_));
    this.scope_.use(listen(target, "pointerleave", this.onTargetLeave_));

    if (opts.openOnFocus ?? true) {
      this.scope_.use(listen(target, "focusin", this.open));
    }

    this.scope_.use(this.close);
  }

  readonly open = (): void => {
    this.slot_.flush();
    if (this.open$.peek()) return;
    this.group_?.activate_(this);
    try {
      this.open$.set(true);
    } catch (err) {
      this.open$.set(false);
      this.group_?.deactivate_(this);
      throw err;
    }
  };

  readonly close = (): void => {
    this.slot_.flush();
    if (!this.open$.peek()) return;
    this.open$.set(false);
    this.group_?.deactivate_(this);
  };

  dispose(): void {
    this.scope_.dispose();
  }

  readonly scheduleOpen_ = (): void => {
    this.slot_.flush();
    if (this.open$.peek()) return;
    const delay = this.group_?.warm_ ? 0 : this.openDelay_;
    if (delay <= 0) {
      this.open();
    } else {
      this.slot_.use(timeout(this.open, delay));
    }
  };

  scheduleClose_(): void {
    this.slot_.flush();
    if (this.closeDelay_ <= 0) {
      this.close();
    } else {
      this.slot_.use(timeout(this.close, this.closeDelay_));
    }
  }

  readonly onTargetLeave_ = (e: PointerEvent): void => {
    if (!this.open$.peek()) {
      this.slot_.flush();
      return;
    }
    if (!this.opts_.interactive) {
      this.scheduleClose_();
      return;
    }

    const tri = safeTriangle(e.clientX, e.clientY, getElementRect(this.overlay.el as HTMLDivElement), 6);
    const win = this.el_.ownerDocument.defaultView ?? window;
    const corridor = scope([
      listen(win, "pointermove", (moveEvent) => {
        if (!tri.contains(moveEvent.clientX, moveEvent.clientY)) {
          this.scheduleClose_();
        }
      }),
      // Fallback close if the pointer leaves the window without moving further.
      timeout(this.close, Math.max(this.closeDelay_, 250)),
    ]);
    this.slot_.use(corridor);
  };

  readonly render_ = (contentScope: ViewScope, surface: HTMLDivElement): MountTarget => {
    const target = this.el_;
    const opts = this.opts_;
    const interactive = opts.interactive ?? false;
    const win = target.ownerDocument.defaultView ?? window;

    addDescribedBy(target, this.id_);
    contentScope.use(() => removeDescribedBy(target, this.id_));

    contentScope.use(listen(win, "blur", this.close));

    if (!interactive) {
      contentScope.use(listen(target, "pointerdown", this.close));
    }

    let pointerInSurface = false;

    if (opts.openOnFocus ?? true) {
      contentScope.use(
        listen(target, "focusout", (e) => {
          const next = e.relatedTarget as Node | null;
          if (interactive && (next ? surface.contains(next) : pointerInSurface)) return;
          this.close();
        }),
      );
    }

    if (interactive) {
      const cancelPending = () => this.slot_.flush();
      const enterSurface = () => {
        pointerInSurface = true;
        cancelPending();
      };
      contentScope.use(listen(surface, "pointerenter", enterSurface));
      contentScope.use(listen(surface, "pointerdown", enterSurface));
      contentScope.use(
        listen(surface, "pointerleave", () => {
          pointerInSurface = false;
          this.scheduleClose_();
        }),
      );
      contentScope.use(listen(surface, "focusin", cancelPending));
      contentScope.use(
        listen(surface, "focusout", (e) => {
          const next = e.relatedTarget as Node | null;
          if (next ? surface.contains(next) || target.contains(next) : pointerInSurface) return;
          this.close();
        }),
      );
    }

    if (isReadable(opts.showArrow)) {
      contentScope.use(mount(surface, when(opts.showArrow, createArrow)));
    } else if (opts.showArrow ?? true) {
      surface.append(createArrow());
    }

    const bodyEl = contentScope.h(
      "div",
      {
        className: "embra-tooltip-body",
        attrs: { "data-embra-tooltip-body": "" },
      },
      typeof opts.content === "function"
        ? undefined
        : contentScope.h("span", { className: "embra-tooltip-text" }, opts.content),
    );
    if (typeof opts.content === "function") {
      contentScope.use(mount(bodyEl, opts.content(contentScope)));
    }
    return bodyEl;
  };
}

/**
 * Attach a Top Layer tooltip / interactive hover card to a native DOM element.
 *
 * Allocates zero DOM nodes or global `window` listeners while closed; supports warm
 * {@link HoverGroup} handoff, {@link safeTriangle} diagonal hover corridors, keyboard focus
 * & Escape dismissal, and automatic `aria-describedby` wiring on `target`.
 *
 * DOM attributes on the mounted surface: `role="tooltip"`, `data-embra-overlay`, `data-side`,
 * `data-align`, `data-flipped`, `--embra-arrow-offset`, `--embra-overlay-max-width`,
 * `--embra-overlay-max-height`, plus inner `data-embra-tooltip-body` and optional
 * `data-embra-tooltip-arrow` elements.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (mechanical popover reset + theme-inheriting
 * 4-side arrow geometry via `background: inherit; border: inherit;`, tunable via
 * `--embra-tooltip-arrow-size`, `--embra-border-width`, and `--embra-radius-sm`) or
 * `@embra/ui/styles.css` (full visual system).
 */
export function Tooltip(target: HTMLElement, input: TooltipContent | TooltipOptions): Tooltip {
  return new TooltipImpl(target, input);
}
