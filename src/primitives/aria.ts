import { scope } from "@embra/disposable";
import { el, type View } from "@embra/dom";

/** Default maximum announcement length to avoid browser freezes on huge strings. */
const DEFAULT_MAX_MESSAGE_LENGTH = 20_000;

/** Curated WAI-ARIA roles with open string fallback. */
export type AriaRole =
  | "alert"
  | "alertdialog"
  | "application"
  | "button"
  | "checkbox"
  | "combobox"
  | "dialog"
  | "grid"
  | "gridcell"
  | "group"
  | "heading"
  | "link"
  | "list"
  | "listbox"
  | "listitem"
  | "log"
  | "menu"
  | "menubar"
  | "menuitem"
  | "menuitemcheckbox"
  | "menuitemradio"
  | "navigation"
  | "none"
  | "option"
  | "presentation"
  | "progressbar"
  | "radio"
  | "radiogroup"
  | "region"
  | "row"
  | "scrollbar"
  | "searchbox"
  | "separator"
  | "slider"
  | "spinbutton"
  | "status"
  | "switch"
  | "tab"
  | "table"
  | "tablist"
  | "tabpanel"
  | "textbox"
  | "toolbar"
  | "tooltip"
  | "tree"
  | "treegrid"
  | "treeitem"
  | (string & {});

/** Options for {@link ariaLive}. */
export interface AriaLiveOptions {
  /** Optional host node to append the live region into automatically. */
  readonly host?: Node;
  /** Maximum characters kept per announcement. Defaults to `20_000`. */
  readonly maxLength?: number;
}

/** Dual-container ARIA live announcer implementing {@link View}. */
export interface AriaLive extends View<HTMLDivElement> {
  /** Announce an assertive message (`role="alert"`). */
  alert(message: string): void;
  /** Announce a polite status update (`aria-live="polite"`). */
  status(message: string): void;
  /** Clear all live announcement containers. */
  clear(): void;
}

const SR_ONLY_STYLE = {
  position: "fixed",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: "0",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
  border: "0",
  pointerEvents: "none",
} as const;

function writeMessage(target: HTMLElement, text: string): void {
  target.textContent = text;
  // Toggle visibility to nudge screen readers to re-announce reliably.
  target.style.visibility = "hidden";
  target.style.visibility = "visible";
}

function announcePair(primary: HTMLElement, secondary: HTMLElement, message: string, maxLength: number): void {
  const text = message.length > maxLength ? message.slice(0, maxLength) : message;
  if (primary.textContent !== text) {
    secondary.textContent = "";
    writeMessage(primary, text);
  } else {
    primary.textContent = "";
    writeMessage(secondary, text);
  }
}

class AriaLiveImpl implements AriaLive {
  readonly el: HTMLDivElement;

  readonly scope_ = scope();
  readonly max_: number;
  readonly alertA_: HTMLDivElement;
  readonly alertB_: HTMLDivElement;
  readonly statusA_: HTMLDivElement;
  readonly statusB_: HTMLDivElement;

  constructor(options?: AriaLiveOptions) {
    this.max_ = options?.maxLength ?? DEFAULT_MAX_MESSAGE_LENGTH;
    const alertAttrs = { role: "alert", "aria-atomic": "true" };
    const statusAttrs = { role: "status", "aria-live": "polite", "aria-atomic": "true" };
    this.alertA_ = el("div", { attrs: alertAttrs });
    this.alertB_ = el("div", { attrs: alertAttrs });
    this.statusA_ = el("div", { attrs: statusAttrs });
    this.statusB_ = el("div", { attrs: statusAttrs });

    this.el = el(
      "div",
      {
        style: SR_ONLY_STYLE,
        attrs: { "data-embra-aria-live": "" },
      },
      this.alertA_,
      this.alertB_,
      this.statusA_,
      this.statusB_,
    );

    if (options?.host) {
      options.host.appendChild(this.el);
    }

    this.scope_.use(() => {
      this.el.remove();
    });
  }

  alert(message: string): void {
    if (this.scope_.disposed) return;
    announcePair(this.alertA_, this.alertB_, message, this.max_);
  }

  status(message: string): void {
    if (this.scope_.disposed) return;
    announcePair(this.statusA_, this.statusB_, message, this.max_);
  }

  clear(): void {
    this.alertA_.textContent = "";
    this.alertB_.textContent = "";
    this.statusA_.textContent = "";
    this.statusB_.textContent = "";
  }

  dispose(): void {
    this.scope_.dispose();
  }
}

/**
 * Create a disposable dual-container ARIA live region (`alert` and polite `status`).
 *
 * Alternates between twin nodes per channel so repeated identical messages are
 * still announced by screen readers, with inline visually-hidden geometry so no CSS is required.
 *
 * DOM attributes: root `el` sets `data-embra-aria-live`; internal channel nodes carry
 * `role="alert"` / `role="status"`, `aria-live="polite"`, and `aria-atomic="true"`.
 */
export function ariaLive(options?: AriaLiveOptions): AriaLive {
  return new AriaLiveImpl(options);
}
