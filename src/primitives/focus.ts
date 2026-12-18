import { type Disposer, type IDisposable, scope } from "@embra/disposable";
import { listen } from "@embra/dom";
import { type Owned, type Readable, type Writable, writable } from "@embra/reactivity";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "summary",
  "[tabindex]",
  '[contenteditable]:not([contenteditable="false"])',
].join(",");

function isElementInertOrHidden(el: HTMLElement, stopAt: HTMLElement): boolean {
  let cur: HTMLElement | null = el;
  while (cur && cur !== stopAt) {
    if (cur.hidden || cur.hasAttribute("inert")) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

/**
 * Return keyboard-focusable descendants of `container` in DOM order.
 * Excludes disabled, hidden, inert, and negative `tabIndex` elements.
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const result: HTMLElement[] = [];
  const candidates = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
  for (let i = 0; i < candidates.length; i++) {
    const node = candidates[i];
    if (node.tabIndex < 0) continue;
    if (isElementInertOrHidden(node, container)) continue;
    result.push(node);
  }
  return result;
}

/** Return the deepest active element across open ShadowRoot boundaries. */
export function getDeepActiveElement(doc: Document = document): Element | null {
  let active: Element | null = doc.activeElement;
  while (active && active.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

/** Options for {@link focusTrap}. */
export interface FocusTrapOptions {
  /**
   * Element to focus immediately on activation.
   * `true` (default) focuses the first focusable descendant (or `container` if focusable).
   * `false` skips initial focus.
   */
  readonly autoFocus?: boolean | HTMLElement | (() => HTMLElement | null);
  /**
   * Element to restore focus to on dispose.
   * `true` (default) restores the previously active element if still connected.
   */
  readonly restoreFocus?: boolean | HTMLElement;
}

/**
 * Trap `Tab` and `Shift+Tab` keyboard focus inside `container` until disposed.
 */
export function focusTrap(container: HTMLElement, options?: FocusTrapOptions): Disposer {
  const s = scope({ name: "focusTrap" });
  const doc = container.ownerDocument;
  const previousActive = getDeepActiveElement(doc) as HTMLElement | null;

  const autoFocus = options?.autoFocus ?? true;
  if (autoFocus !== false) {
    let target: HTMLElement | null = null;
    if (autoFocus === true) {
      target = getFocusableElements(container)[0] ?? (container.tabIndex >= 0 ? container : null);
    } else if (typeof autoFocus === "function") {
      target = autoFocus();
    } else {
      target = autoFocus;
    }
    target?.focus();
  }

  s.use(
    listen(container, "keydown", (e) => {
      if (e.key !== "Tab") return;
      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        if (container.tabIndex >= 0) {
          container.focus();
        }
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = getDeepActiveElement(doc) as HTMLElement | null;

      if (!active || !container.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }

      if (e.shiftKey) {
        if (active === first || active === container) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        e.preventDefault();
        first.focus();
      }
    }),
  );

  const restoreFocus = options?.restoreFocus ?? true;
  if (restoreFocus !== false) {
    s.use(() => {
      const target = restoreFocus === true ? previousActive : restoreFocus;
      if (target && target.isConnected) {
        target.focus();
      }
    });
  }

  return s.dispose;
}

/** Orientation for {@link rovingFocus}. */
export type RovingOrientation = "vertical" | "horizontal" | "both";

/** Options for {@link rovingFocus}. */
export interface RovingFocusOptions {
  /** Arrow navigation axis. Defaults to `"vertical"`. */
  readonly orientation?: RovingOrientation;
  /** Wrap around at start/end boundaries. Defaults to `true`. */
  readonly loop?: boolean;
  /** Initial active item index. Defaults to `0`. */
  readonly initialIndex?: number;
  /** Optional CSS selector or getter returning navigable items inside `container`. */
  readonly getItems?: () => readonly HTMLElement[];
  /** Explicit RTL flag or callback. Auto-detects `dir="rtl"` when omitted. */
  readonly rtl?: boolean | (() => boolean);
  /** Callback fired whenever the active index changes. */
  readonly onActiveChange?: (index: number, item: HTMLElement) => void;
}

/** Controller returned by {@link rovingFocus}. */
export interface RovingFocus extends IDisposable {
  /** Reactive active item index (`-1` when empty). */
  readonly activeIndex$: Readable<number>;
  /** Move roving tabIndex and DOM focus to `index`. */
  focus(index: number): void;
  /** Re-synchronize `tabIndex` attributes after DOM items change. */
  sync(): void;
}

function isRtl(container: HTMLElement, option?: boolean | (() => boolean)): boolean {
  if (typeof option === "boolean") return option;
  if (typeof option === "function") return option();
  return container.dir === "rtl" || container.ownerDocument.documentElement.dir === "rtl";
}

function defaultGetItems(container: HTMLElement): HTMLElement[] {
  const result: HTMLElement[] = [];
  const children = container.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i] as HTMLElement;
    if (child.hidden || child.hasAttribute("inert") || child.hasAttribute("disabled")) continue;
    result.push(child);
  }
  return result;
}

class RovingFocusImpl implements RovingFocus {
  readonly activeIndex$: Owned<Writable<number>>;

  readonly scope_ = scope({ name: "rovingFocus" });
  readonly container_: HTMLElement;
  readonly orientation_: RovingOrientation;
  readonly loop_: boolean;
  readonly getItems_: () => readonly HTMLElement[];
  readonly rtl_: boolean | (() => boolean) | undefined;
  readonly onActiveChange_: ((index: number, item: HTMLElement) => void) | undefined;

  constructor(container: HTMLElement, options?: RovingFocusOptions) {
    this.container_ = container;
    this.orientation_ = options?.orientation ?? "vertical";
    this.loop_ = options?.loop ?? true;
    this.getItems_ = options?.getItems ?? (() => defaultGetItems(container));
    this.rtl_ = options?.rtl;
    this.onActiveChange_ = options?.onActiveChange;
    this.activeIndex$ = this.scope_.use(writable(options?.initialIndex ?? 0));

    this.applyTabIndices_(this.getItems_(), options?.initialIndex ?? 0);

    this.scope_.use(listen(container, "focusin", this.onFocusIn_));
    this.scope_.use(listen(container, "keydown", this.onKeyDown_));
  }

  focus(index: number): void {
    const items = this.getItems_();
    if (items.length === 0) {
      this.activeIndex$.set(-1);
      return;
    }
    const idx = this.loop_
      ? ((index % items.length) + items.length) % items.length
      : Math.max(0, Math.min(index, items.length - 1));
    const prev = this.activeIndex$.peek();
    const applied = this.applyTabIndices_(items, idx);
    items[applied].focus();
    if (applied !== prev) {
      this.onActiveChange_?.(applied, items[applied]);
    }
  }

  sync(): void {
    const cur = this.activeIndex$.peek();
    this.applyTabIndices_(this.getItems_(), Math.max(cur, 0));
  }

  dispose(): void {
    this.scope_.dispose();
  }

  applyTabIndices_(items: readonly HTMLElement[], targetIndex: number): number {
    if (items.length === 0) {
      this.activeIndex$.set(-1);
      return -1;
    }
    const clamped = Math.max(0, Math.min(targetIndex, items.length - 1));
    for (let i = 0; i < items.length; i++) {
      items[i].tabIndex = i === clamped ? 0 : -1;
    }
    this.activeIndex$.set(clamped);
    return clamped;
  }

  readonly onFocusIn_ = (e: FocusEvent): void => {
    const items = this.getItems_();
    const idx = items.indexOf(e.target as HTMLElement);
    if (idx !== -1 && idx !== this.activeIndex$.peek()) {
      this.applyTabIndices_(items, idx);
      this.onActiveChange_?.(idx, items[idx]);
    }
  };

  readonly onKeyDown_ = (e: KeyboardEvent): void => {
    const items = this.getItems_();
    if (items.length === 0) return;

    const base = Math.max(this.activeIndex$.peek(), 0);
    const allowV = this.orientation_ === "vertical" || this.orientation_ === "both";
    const allowH = this.orientation_ === "horizontal" || this.orientation_ === "both";
    const rtl = isRtl(this.container_, this.rtl_);

    let next: number | null = null;
    if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = items.length - 1;
    } else if (allowV && e.key === "ArrowDown") {
      next = base + 1;
    } else if (allowV && e.key === "ArrowUp") {
      next = base - 1;
    } else if (allowH && e.key === "ArrowRight") {
      next = base + (rtl ? -1 : 1);
    } else if (allowH && e.key === "ArrowLeft") {
      next = base + (rtl ? 1 : -1);
    }

    if (next !== null) {
      e.preventDefault();
      this.focus(next);
    }
  };
}

/**
 * Manage WAI-ARIA roving `tabIndex` keyboard navigation within `container`.
 */
export function rovingFocus(container: HTMLElement, options?: RovingFocusOptions): RovingFocus {
  return new RovingFocusImpl(container, options);
}
