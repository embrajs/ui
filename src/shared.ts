import { type Scope, scopeOne, timeout } from "@embra/disposable";
import type { ViewScope } from "@embra/dom";
import { derived, isReadable, type Readable, writable } from "@embra/reactivity";
import type { Rect, ScrollbarVisibility, Size } from "@embra/ui/primitives";

export function getMaybeReadable<T>(value: T | Readable<T>): T {
  return isReadable<T>(value) ? value.value : value;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(v, max));
}

export function boolStr(value: boolean): "true" | "false" {
  return value ? "true" : "false";
}

export function boolAttr(source$: Readable<boolean>): Readable<"true" | "false"> {
  return derived(source$, boolStr);
}

export function cx(base: string, extra?: string): string {
  return extra ? `${base} ${extra}` : base;
}

export function scrollShadow(s: ViewScope, edge: "top" | "left", visible$: Readable<boolean>): HTMLDivElement {
  return s.h("div", {
    className: `embra-scroll-shadow embra-scroll-shadow-${edge}`,
    attrs: {
      "aria-hidden": "true",
      "data-embra-scroll-shadow": edge,
      "data-visible": boolAttr(visible$),
    },
    style: {
      position: "absolute",
      top: "0",
      left: "0",
      right: edge === "top" ? "0" : undefined,
      bottom: edge === "left" ? "0" : undefined,
      pointerEvents: "none",
    },
  });
}

export function sizeEqual(a: Size, b: Size): boolean {
  return a.width === b.width && a.height === b.height;
}

export function rectEqual(a: Rect | null, b: Rect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;
}

export function getElementSize(el: Element): Size {
  const r = el.getBoundingClientRect();
  return { width: r.width, height: r.height };
}

export function getElementRect(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function getViewportRect(doc: Document): Rect {
  const win = doc.defaultView as Window;
  return {
    top: 0,
    left: 0,
    width: win.innerWidth,
    height: win.innerHeight,
  };
}

export interface ScrollReveal {
  readonly active$: Readable<boolean>;
  readonly pulse_: () => void;
}

export function scrollReveal(s: Scope, delay: number): ScrollReveal {
  const active$ = s.use(writable(false));
  const timer = s.use(scopeOne());
  let hideAt = 0;
  const check = () => {
    const remaining = hideAt - Date.now();
    if (remaining > 0) {
      timer.use(timeout(check, remaining));
    } else {
      active$.set(false);
    }
  };
  return {
    active$,
    pulse_: () => {
      hideAt = Date.now() + delay;
      if (!active$.peek()) {
        active$.set(true);
        timer.use(timeout(check, delay));
      }
    },
  };
}

export const SCROLLBAR_VISIBILITY: Readonly<Record<ScrollbarVisibility, Readable<ScrollbarVisibility> | undefined>> = {
  auto: undefined,
  visible: /* @__PURE__ */ writable<ScrollbarVisibility>("visible"),
  hidden: /* @__PURE__ */ writable<ScrollbarVisibility>("hidden"),
};
