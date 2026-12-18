import { type Disposer, scope, scopeOne } from "@embra/disposable";
import { derived, type Readable, writable } from "@embra/reactivity";

/** Viewport and content dimensions for {@link Scrollable}. */
export interface ScrollDimensions {
  readonly width: number;
  readonly height: number;
  readonly scrollWidth: number;
  readonly scrollHeight: number;
}

/** Scroll offsets along both axes. */
export interface ScrollPosition {
  readonly scrollLeft: number;
  readonly scrollTop: number;
}

/** Immutable snapshot exposed by {@link Scrollable.state$}. */
export interface ScrollState extends ScrollDimensions, ScrollPosition {
  readonly inSmoothScrolling: boolean;
}

/** Options for {@link createScrollable}. */
export interface ScrollableOptions {
  /** Round dimensions and scroll offsets to integers. Defaults to `true`. */
  readonly forceIntegerValues?: boolean;
  /** Duration in milliseconds for smooth scroll animations (`0` disables). Defaults to `0`. */
  readonly smoothScrollDuration?: number;
  /** Frame scheduler override (defaults to `requestAnimationFrame`). */
  readonly scheduleFrame?: (cb: () => void) => Disposer;
  /** Clock override in milliseconds (defaults to `Date.now`). */
  readonly now?: () => number;
}

/** Reactive scroll model inspired by VS Code's `Scrollable`. */
export interface Scrollable {
  readonly state$: Readable<ScrollState>;
  readonly scrollTop$: Readable<number>;
  readonly scrollLeft$: Readable<number>;
  getDimensions(): ScrollDimensions;
  getPosition(): ScrollPosition;
  /** Target position of an active smooth animation, or current position when idle. */
  getFuturePosition(): ScrollPosition;
  hasPendingAnimation(): boolean;
  setSmoothScrollDuration(durationMs: number): void;
  setDimensions(dimensions: Partial<ScrollDimensions>): void;
  setPosition(position: Partial<ScrollPosition>, options?: { smooth?: boolean; reuseAnimation?: boolean }): void;
  scrollBy(delta: Partial<ScrollPosition>, options?: { smooth?: boolean }): void;
  readonly dispose: Disposer;
}

type AnimationCurve = (progress: number) => number;

interface SmoothOp {
  fromLeft: number;
  fromTop: number;
  toLeft: number;
  toTop: number;
  startTime: number;
  duration: number;
  leftCurve: AnimationCurve;
  topCurve: AnimationCurve;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function createEaseOut(from: number, to: number): AnimationCurve {
  const delta = to - from;
  return (t) => from + delta * easeOutCubic(t);
}

function createScrollCurve(from: number, to: number, viewportSize: number): AnimationCurve {
  const delta = Math.abs(to - from);
  if (viewportSize > 0 && delta > 2.5 * viewportSize) {
    const dir = from < to ? 1 : -1;
    const stop1 = from + dir * 0.75 * viewportSize;
    const stop2 = to - dir * 0.75 * viewportSize;
    const first = createEaseOut(from, stop1);
    const second = createEaseOut(stop2, to);
    return (t) => (t < 0.33 ? first(t / 0.33) : second((t - 0.33) / 0.67));
  }
  return createEaseOut(from, to);
}

function clampPosition(
  forceInt: boolean,
  width: number,
  height: number,
  scrollWidth: number,
  scrollHeight: number,
  scrollLeft: number,
  scrollTop: number,
  inSmoothScrolling: boolean,
): ScrollState {
  if (forceInt) {
    width = Math.round(width);
    height = Math.round(height);
    scrollWidth = Math.round(scrollWidth);
    scrollHeight = Math.round(scrollHeight);
    scrollLeft = Math.round(scrollLeft);
    scrollTop = Math.round(scrollTop);
  }
  const w = Math.max(width, 0);
  const h = Math.max(height, 0);
  const sw = Math.max(scrollWidth, w);
  const sh = Math.max(scrollHeight, h);
  const maxLeft = sw - w;
  const maxTop = sh - h;
  const left = scrollLeft < 0 ? 0 : Math.min(scrollLeft, maxLeft);
  const top = scrollTop < 0 ? 0 : Math.min(scrollTop, maxTop);

  return {
    width: w,
    height: h,
    scrollWidth: sw,
    scrollHeight: sh,
    scrollLeft: left,
    scrollTop: top,
    inSmoothScrolling,
  };
}

function statesEqual(a: ScrollState, b: ScrollState): boolean {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.scrollWidth === b.scrollWidth &&
    a.scrollHeight === b.scrollHeight &&
    a.scrollLeft === b.scrollLeft &&
    a.scrollTop === b.scrollTop &&
    a.inSmoothScrolling === b.inSmoothScrolling
  );
}

function defaultScheduleFrame(cb: () => void): Disposer {
  const id = requestAnimationFrame(cb);
  return () => cancelAnimationFrame(id);
}

const INITIAL_STATE: ScrollState = {
  width: 0,
  height: 0,
  scrollWidth: 0,
  scrollHeight: 0,
  scrollLeft: 0,
  scrollTop: 0,
  inSmoothScrolling: false,
};

/**
 * Create a reactive {@link Scrollable} model supporting clamped dimensions,
 * instant positioning, and cubic ease-out smooth scrolling.
 */
export function createScrollable(options?: ScrollableOptions): Scrollable {
  const s = scope({ name: "Scrollable" });
  const forceInt = options?.forceIntegerValues ?? true;
  let smoothDuration = options?.smoothScrollDuration ?? 0;
  const scheduleFrame = options?.scheduleFrame ?? defaultScheduleFrame;
  const now = options?.now ?? Date.now;

  const state$ = s.use(writable<ScrollState>(INITIAL_STATE, { equal: statesEqual }));
  const scrollTop$ = derived(state$, (st) => st.scrollTop);
  const scrollLeft$ = derived(state$, (st) => st.scrollLeft);
  const frameSlot = s.use(scopeOne());
  let smoothOp: SmoothOp | null = null;

  const cancelAnimation = () => {
    frameSlot.flush();
    smoothOp = null;
  };

  const commit = (next: ScrollState) => {
    state$.set(next);
  };

  const tick = () => {
    const op = smoothOp as SmoothOp;
    const cur = state$.peek();
    const progress = (now() - op.startTime) / op.duration;
    if (progress >= 1) {
      smoothOp = null;
      commit(
        clampPosition(forceInt, cur.width, cur.height, cur.scrollWidth, cur.scrollHeight, op.toLeft, op.toTop, false),
      );
      return;
    }
    const nextLeft = op.leftCurve(progress);
    const nextTop = op.topCurve(progress);
    commit(clampPosition(forceInt, cur.width, cur.height, cur.scrollWidth, cur.scrollHeight, nextLeft, nextTop, true));
    if (smoothOp === op) {
      frameSlot.use(scheduleFrame(tick));
    }
  };

  const setPositionNow = (pos: Partial<ScrollPosition>) => {
    cancelAnimation();
    const cur = state$.peek();
    commit(
      clampPosition(
        forceInt,
        cur.width,
        cur.height,
        cur.scrollWidth,
        cur.scrollHeight,
        pos.scrollLeft ?? cur.scrollLeft,
        pos.scrollTop ?? cur.scrollTop,
        false,
      ),
    );
  };

  const setPosition = (pos: Partial<ScrollPosition>, opts?: { smooth?: boolean; reuseAnimation?: boolean }) => {
    if (!opts?.smooth || smoothDuration <= 0) {
      setPositionNow(pos);
      return;
    }

    const cur = state$.peek();
    const baseLeft = smoothOp ? smoothOp.toLeft : cur.scrollLeft;
    const baseTop = smoothOp ? smoothOp.toTop : cur.scrollTop;
    const target = clampPosition(
      forceInt,
      cur.width,
      cur.height,
      cur.scrollWidth,
      cur.scrollHeight,
      pos.scrollLeft ?? baseLeft,
      pos.scrollTop ?? baseTop,
      false,
    );

    if (target.scrollLeft === cur.scrollLeft && target.scrollTop === cur.scrollTop) {
      cancelAnimation();
      return;
    }

    if (smoothOp && smoothOp.toLeft === target.scrollLeft && smoothOp.toTop === target.scrollTop) {
      return;
    }

    const prevOp = opts.reuseAnimation ? smoothOp : null;
    const fromLeft = prevOp ? prevOp.fromLeft : cur.scrollLeft;
    const fromTop = prevOp ? prevOp.fromTop : cur.scrollTop;
    const startTime = prevOp ? prevOp.startTime : now() - 10;
    const duration = prevOp ? prevOp.duration : smoothDuration + 10;

    smoothOp = {
      fromLeft,
      fromTop,
      toLeft: target.scrollLeft,
      toTop: target.scrollTop,
      startTime,
      duration,
      leftCurve: createScrollCurve(fromLeft, target.scrollLeft, cur.width),
      topCurve: createScrollCurve(fromTop, target.scrollTop, cur.height),
    };
    frameSlot.use(scheduleFrame(tick));
  };

  return {
    state$,
    scrollTop$,
    scrollLeft$,
    getDimensions() {
      const st = state$.peek();
      return { width: st.width, height: st.height, scrollWidth: st.scrollWidth, scrollHeight: st.scrollHeight };
    },
    getPosition() {
      const st = state$.peek();
      return { scrollLeft: st.scrollLeft, scrollTop: st.scrollTop };
    },
    getFuturePosition() {
      if (smoothOp) {
        return { scrollLeft: smoothOp.toLeft, scrollTop: smoothOp.toTop };
      }
      const st = state$.peek();
      return { scrollLeft: st.scrollLeft, scrollTop: st.scrollTop };
    },
    hasPendingAnimation() {
      return smoothOp !== null;
    },
    setSmoothScrollDuration(durationMs: number) {
      smoothDuration = Math.max(durationMs, 0);
    },
    setDimensions(dims: Partial<ScrollDimensions>) {
      const cur = state$.peek();
      const next = clampPosition(
        forceInt,
        dims.width ?? cur.width,
        dims.height ?? cur.height,
        dims.scrollWidth ?? cur.scrollWidth,
        dims.scrollHeight ?? cur.scrollHeight,
        cur.scrollLeft,
        cur.scrollTop,
        smoothOp !== null,
      );
      commit(next);
      if (smoothOp) {
        const clampedTarget = clampPosition(
          forceInt,
          next.width,
          next.height,
          next.scrollWidth,
          next.scrollHeight,
          smoothOp.toLeft,
          smoothOp.toTop,
          true,
        );
        smoothOp.toLeft = clampedTarget.scrollLeft;
        smoothOp.toTop = clampedTarget.scrollTop;
        smoothOp.leftCurve = createScrollCurve(smoothOp.fromLeft, smoothOp.toLeft, next.width);
        smoothOp.topCurve = createScrollCurve(smoothOp.fromTop, smoothOp.toTop, next.height);
      }
    },
    setPosition,
    scrollBy(delta: Partial<ScrollPosition>, opts?: { smooth?: boolean }) {
      const base = smoothOp ? { scrollLeft: smoothOp.toLeft, scrollTop: smoothOp.toTop } : state$.peek();
      setPosition(
        {
          scrollLeft: delta.scrollLeft !== undefined ? base.scrollLeft + delta.scrollLeft : undefined,
          scrollTop: delta.scrollTop !== undefined ? base.scrollTop + delta.scrollTop : undefined,
        },
        opts,
      );
    },
    dispose: s.dispose,
  };
}
