import type { Rect } from "@embra/ui/primitives";
import { vi } from "vitest";

export interface PointerInit {
  pointerId?: number;
  button?: number;
  buttons?: number;
  clientX?: number;
  clientY?: number;
  altKey?: boolean;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

export function makePointerEvent(type: string, init: PointerInit = {}): PointerEvent {
  const e = new Event(type, { bubbles: true, cancelable: true, composed: true }) as PointerEvent;
  Object.defineProperties(e, {
    pointerId: { value: init.pointerId ?? 1 },
    button: { value: init.button ?? 0 },
    buttons: { value: init.buttons ?? 1 },
    clientX: { value: init.clientX ?? 0 },
    clientY: { value: init.clientY ?? 0 },
    altKey: { value: init.altKey ?? false },
    shiftKey: { value: init.shiftKey ?? false },
    ctrlKey: { value: init.ctrlKey ?? false },
    metaKey: { value: init.metaKey ?? false },
  });
  return e;
}

export class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  readonly observed = new Set<Element>();
  disconnected = false;
  readonly #cb: ResizeObserverCallback;

  constructor(cb: ResizeObserverCallback) {
    this.#cb = cb;
    MockResizeObserver.instances.push(this);
  }

  observe(target: Element): void {
    this.observed.add(target);
  }

  unobserve(target: Element): void {
    this.observed.delete(target);
  }

  disconnect(): void {
    this.disconnected = true;
    this.observed.clear();
  }

  trigger(target: Element, width: number, height: number): void {
    if (!this.observed.has(target)) return;
    const entry: ResizeObserverEntry = {
      target,
      contentRect: {
        width,
        height,
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: height,
        toJSON: () => ({}),
      },
      borderBoxSize: [{ inlineSize: width, blockSize: height }],
      contentBoxSize: [{ inlineSize: width, blockSize: height }],
      devicePixelContentBoxSize: [{ inlineSize: width, blockSize: height }],
    };
    this.#cb([entry], this as unknown as ResizeObserver);
  }

  static triggerAll(target: Element, width: number, height: number): void {
    for (const inst of MockResizeObserver.instances) {
      inst.trigger(target, width, height);
    }
  }
}

export function installMockResizeObserver(): () => void {
  const original = globalThis.ResizeObserver;
  MockResizeObserver.instances = [];
  globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
  return () => {
    MockResizeObserver.instances = [];
    globalThis.ResizeObserver = original;
  };
}

export function mockRect(node: Element, rect: Rect): void {
  vi.spyOn(node, "getBoundingClientRect").mockReturnValue({
    ...rect,
    x: rect.left,
    y: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    toJSON: () => {},
  });
}
