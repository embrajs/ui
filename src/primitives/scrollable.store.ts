import { type Disposer, type IDisposable, type ScopeOne, scope, scopeOne } from "@embra/disposable";
import { derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";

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

/** Options for {@link scrollable}. */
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
export interface Scrollable extends IDisposable {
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

class ScrollableImpl implements Scrollable {
  readonly state$: Owned<Writable<ScrollState>>;
  readonly scrollTop$: Owned<Readable<number>>;
  readonly scrollLeft$: Owned<Readable<number>>;

  readonly scope_ = scope({ name: "Scrollable" });
  readonly forceInt_: boolean;
  readonly scheduleFrame_: (cb: () => void) => Disposer;
  readonly now_: () => number;
  readonly frameSlot_: ScopeOne;
  smoothDuration_: number;
  smoothOp_: SmoothOp | null = null;

  constructor(options?: ScrollableOptions) {
    this.forceInt_ = options?.forceIntegerValues ?? true;
    this.smoothDuration_ = options?.smoothScrollDuration ?? 0;
    this.scheduleFrame_ = options?.scheduleFrame ?? defaultScheduleFrame;
    this.now_ = options?.now ?? Date.now;
    this.state$ = this.scope_.use(writable<ScrollState>(INITIAL_STATE, { equal: statesEqual }));
    this.scrollTop$ = this.scope_.use(derived(this.state$, (st) => st.scrollTop));
    this.scrollLeft$ = this.scope_.use(derived(this.state$, (st) => st.scrollLeft));
    this.frameSlot_ = this.scope_.use(scopeOne());
  }

  getDimensions(): ScrollDimensions {
    const st = this.state$.peek();
    return { width: st.width, height: st.height, scrollWidth: st.scrollWidth, scrollHeight: st.scrollHeight };
  }

  getPosition(): ScrollPosition {
    const st = this.state$.peek();
    return { scrollLeft: st.scrollLeft, scrollTop: st.scrollTop };
  }

  getFuturePosition(): ScrollPosition {
    if (this.smoothOp_) {
      return { scrollLeft: this.smoothOp_.toLeft, scrollTop: this.smoothOp_.toTop };
    }
    const st = this.state$.peek();
    return { scrollLeft: st.scrollLeft, scrollTop: st.scrollTop };
  }

  hasPendingAnimation(): boolean {
    return this.smoothOp_ !== null;
  }

  setSmoothScrollDuration(durationMs: number): void {
    this.smoothDuration_ = Math.max(durationMs, 0);
  }

  setDimensions(dims: Partial<ScrollDimensions>): void {
    const cur = this.state$.peek();
    const next = clampPosition(
      this.forceInt_,
      dims.width ?? cur.width,
      dims.height ?? cur.height,
      dims.scrollWidth ?? cur.scrollWidth,
      dims.scrollHeight ?? cur.scrollHeight,
      cur.scrollLeft,
      cur.scrollTop,
      this.smoothOp_ !== null,
    );
    this.state$.set(next);
    if (this.smoothOp_) {
      const clampedTarget = clampPosition(
        this.forceInt_,
        next.width,
        next.height,
        next.scrollWidth,
        next.scrollHeight,
        this.smoothOp_.toLeft,
        this.smoothOp_.toTop,
        true,
      );
      this.smoothOp_.toLeft = clampedTarget.scrollLeft;
      this.smoothOp_.toTop = clampedTarget.scrollTop;
      this.smoothOp_.leftCurve = createScrollCurve(this.smoothOp_.fromLeft, this.smoothOp_.toLeft, next.width);
      this.smoothOp_.topCurve = createScrollCurve(this.smoothOp_.fromTop, this.smoothOp_.toTop, next.height);
    }
  }

  setPosition(pos: Partial<ScrollPosition>, opts?: { smooth?: boolean; reuseAnimation?: boolean }): void {
    if (!opts?.smooth || this.smoothDuration_ <= 0) {
      this.cancelAnimation_();
      const cur = this.state$.peek();
      this.state$.set(
        clampPosition(
          this.forceInt_,
          cur.width,
          cur.height,
          cur.scrollWidth,
          cur.scrollHeight,
          pos.scrollLeft ?? cur.scrollLeft,
          pos.scrollTop ?? cur.scrollTop,
          false,
        ),
      );
      return;
    }

    const cur = this.state$.peek();
    const baseLeft = this.smoothOp_ ? this.smoothOp_.toLeft : cur.scrollLeft;
    const baseTop = this.smoothOp_ ? this.smoothOp_.toTop : cur.scrollTop;
    const target = clampPosition(
      this.forceInt_,
      cur.width,
      cur.height,
      cur.scrollWidth,
      cur.scrollHeight,
      pos.scrollLeft ?? baseLeft,
      pos.scrollTop ?? baseTop,
      false,
    );

    if (target.scrollLeft === cur.scrollLeft && target.scrollTop === cur.scrollTop) {
      this.cancelAnimation_();
      return;
    }

    if (this.smoothOp_ && this.smoothOp_.toLeft === target.scrollLeft && this.smoothOp_.toTop === target.scrollTop) {
      return;
    }

    const prevOp = opts.reuseAnimation ? this.smoothOp_ : null;
    const fromLeft = prevOp ? prevOp.fromLeft : cur.scrollLeft;
    const fromTop = prevOp ? prevOp.fromTop : cur.scrollTop;
    const startTime = prevOp ? prevOp.startTime : this.now_() - 10;
    const duration = prevOp ? prevOp.duration : this.smoothDuration_ + 10;

    this.smoothOp_ = {
      fromLeft,
      fromTop,
      toLeft: target.scrollLeft,
      toTop: target.scrollTop,
      startTime,
      duration,
      leftCurve: createScrollCurve(fromLeft, target.scrollLeft, cur.width),
      topCurve: createScrollCurve(fromTop, target.scrollTop, cur.height),
    };
    this.frameSlot_.use(this.scheduleFrame_(this.tick_));
  }

  scrollBy(delta: Partial<ScrollPosition>, opts?: { smooth?: boolean }): void {
    const base = this.smoothOp_
      ? { scrollLeft: this.smoothOp_.toLeft, scrollTop: this.smoothOp_.toTop }
      : this.state$.peek();
    this.setPosition(
      {
        scrollLeft: delta.scrollLeft !== undefined ? base.scrollLeft + delta.scrollLeft : undefined,
        scrollTop: delta.scrollTop !== undefined ? base.scrollTop + delta.scrollTop : undefined,
      },
      opts,
    );
  }

  dispose(): void {
    this.smoothOp_ = null;
    this.scope_.dispose();
  }

  cancelAnimation_(): void {
    this.frameSlot_.flush();
    this.smoothOp_ = null;
  }

  readonly tick_ = (): void => {
    const op = this.smoothOp_ as SmoothOp;
    const cur = this.state$.peek();
    const progress = (this.now_() - op.startTime) / op.duration;
    if (progress >= 1) {
      this.smoothOp_ = null;
      this.state$.set(
        clampPosition(
          this.forceInt_,
          cur.width,
          cur.height,
          cur.scrollWidth,
          cur.scrollHeight,
          op.toLeft,
          op.toTop,
          false,
        ),
      );
      return;
    }
    const nextLeft = op.leftCurve(progress);
    const nextTop = op.topCurve(progress);
    this.state$.set(
      clampPosition(this.forceInt_, cur.width, cur.height, cur.scrollWidth, cur.scrollHeight, nextLeft, nextTop, true),
    );
    if (this.smoothOp_ === op) {
      this.frameSlot_.use(this.scheduleFrame_(this.tick_));
    }
  };
}

/**
 * Create a reactive {@link Scrollable} model supporting clamped dimensions,
 * instant positioning, and cubic ease-out smooth scrolling.
 */
export function scrollable(options?: ScrollableOptions): Scrollable {
  return new ScrollableImpl(options);
}
