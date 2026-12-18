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

/** Options for {@link createAriaLive}. */
export interface AriaLiveOptions {
  /** Optional host node to append the live region into automatically. */
  readonly host?: Node;
  /** Maximum characters kept per announcement. Defaults to `20_000`. */
  readonly maxLength?: number;
}

/** Dual-container ARIA live announcer implementing {@link View}. */
export interface AriaLiveRegion extends View<HTMLDivElement> {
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

/**
 * Create a disposable dual-container ARIA live region (`alert` and polite `status`).
 *
 * Alternates between twin nodes per channel so repeated identical messages are
 * still announced by screen readers, with inline visually-hidden geometry so no CSS is required.
 */
export function createAriaLive(options?: AriaLiveOptions): AriaLiveRegion {
  const maxLength = options?.maxLength ?? DEFAULT_MAX_MESSAGE_LENGTH;
  const s = scope({ name: "AriaLive" });

  const createAlert = () =>
    el("div", {
      attrs: { role: "alert", "aria-atomic": "true" },
    });
  const createStatus = () =>
    el("div", {
      attrs: { role: "status", "aria-live": "polite", "aria-atomic": "true" },
    });

  const alertA = createAlert();
  const alertB = createAlert();
  const statusA = createStatus();
  const statusB = createStatus();

  const root = el(
    "div",
    {
      style: SR_ONLY_STYLE,
      attrs: { "data-embra-aria-live": "" },
    },
    alertA,
    alertB,
    statusA,
    statusB,
  );

  if (options?.host) {
    options.host.appendChild(root);
  }

  s.use(() => {
    root.remove();
  });

  return {
    el: root,
    alert(message: string) {
      if (s.disposed) return;
      announcePair(alertA, alertB, message, maxLength);
    },
    status(message: string) {
      if (s.disposed) return;
      announcePair(statusA, statusB, message, maxLength);
    },
    clear() {
      alertA.textContent = "";
      alertB.textContent = "";
      statusA.textContent = "";
      statusB.textContent = "";
    },
    dispose: s.dispose,
  };
}
