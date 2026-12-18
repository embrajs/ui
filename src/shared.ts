import { isReadable, type Readable, writable } from "@embra/reactivity";
import type { Rect, ScrollbarVisibility, Size } from "@embra/ui/primitives";

export function getMaybeReadable<T>(value: T | Readable<T>): T {
  return isReadable<T>(value) ? value.value : value;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(v, max));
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

export const SCROLLBAR_VISIBILITY: Readonly<Record<ScrollbarVisibility, Readable<ScrollbarVisibility> | undefined>> = {
  auto: undefined,
  visible: /* @__PURE__ */ writable<ScrollbarVisibility>("visible"),
  hidden: /* @__PURE__ */ writable<ScrollbarVisibility>("hidden"),
};
