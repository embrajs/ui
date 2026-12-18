import { type Disposer, type IDisposable, type ScopeOne, scope, scopeOne } from "@embra/disposable";
import { derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";

/** Viewport and content dimensions for {@link Scrollable}. */
export interface ScrollDimensions {
  /** Viewport width in pixels. */
  readonly width: number;
  /** Viewport height in pixels. */
  readonly height: number;
  /** Total scrollable content width in pixels. */
  readonly scrollWidth: number;
  /** Total scrollable content height in pixels. */
  readonly scrollHeight: number;
}

/** Scroll offsets along both axes. */
export interface ScrollPosition {
  /** Horizontal scroll offset in pixels. */
  readonly scrollLeft: number;
  /** Vertical scroll offset in pixels. */
  readonly scrollTop: number;
}

/** Immutable snapshot exposed by {@link Scrollable.state$}. */
export interface ScrollState extends ScrollDimensions, ScrollPosition {
  /** `true` while a smooth scroll animation is actively ticking. */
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
  /** Reactive immutable snapshot of dimensions, scroll offsets, and animation status. */
  readonly state$: Readable<ScrollState>;
  /** Reactive vertical scroll offset derived from `state$`. */
  readonly scrollTop$: Readable<number>;
  /** Reactive horizontal scroll offset derived from `state$`. */
  readonly scrollLeft$: Readable<number>;
  /** Read current viewport and scrollable content dimensions. */
  getDimensions(): ScrollDimensions;
  /** Read current clamped `{ scrollLeft, scrollTop }` offsets. */
  getPosition(): ScrollPosition;
  /** Target position of an active smooth animation, or current position when idle. */
  getFuturePosition(): ScrollPosition;
  /** Return `true` when a smooth scroll animation frame is currently scheduled. */
  hasPendingAnimation(): boolean;
  /** Update the smooth scroll animation duration in milliseconds (`0` disables smooth scrolling). */
  setSmoothScrollDuration(durationMs: number): void;
  /** Update viewport/content dimensions and re-clamp current scroll offsets. */
  setDimensions(dimensions: Partial<ScrollDimensions>): void;
  /** Set absolute scroll position immediately or animate smoothly toward it. */
  setPosition(position: Partial<ScrollPosition>, options?: { smooth?: boolean; reuseAnimation?: boolean }): void;
  /** Adjust scroll position by a relative delta (chaining smoothly onto any active animation). */
  scrollBy(delta: Partial<ScrollPosition>, options?: { smooth?: boolean }): void;
}

type AnimationCurve = (progress: number) => number;

interface SmoothOp {
  fromLeft_: number;
  fromTop_: number;
  toLeft_: number;
  toTop_: number;
  start_: number;
  duration_: number;
  leftCurve_: AnimationCurve;
  topCurve_: AnimationCurve;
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

  readonly scope_ = scope();
  readonly forceInt_: boolean;
  readonly scheduleFrame_: (cb: () => void) => Disposer;
  readonly now_: () => number;
  readonly slot_: ScopeOne;
  duration_: number;
  anim_: SmoothOp | null = null;

  constructor(options?: ScrollableOptions) {
    this.forceInt_ = options?.forceIntegerValues ?? true;
    this.duration_ = options?.smoothScrollDuration ?? 0;
    this.scheduleFrame_ = options?.scheduleFrame ?? defaultScheduleFrame;
    this.now_ = options?.now ?? Date.now;
    this.state$ = this.scope_.use(writable<ScrollState>(INITIAL_STATE, { equal: statesEqual }));
    this.scrollTop$ = this.scope_.use(derived(this.state$, (st) => st.scrollTop));
    this.scrollLeft$ = this.scope_.use(derived(this.state$, (st) => st.scrollLeft));
    this.slot_ = this.scope_.use(scopeOne());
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
    if (this.anim_) {
      return { scrollLeft: this.anim_.toLeft_, scrollTop: this.anim_.toTop_ };
    }
    const st = this.state$.peek();
    return { scrollLeft: st.scrollLeft, scrollTop: st.scrollTop };
  }

  hasPendingAnimation(): boolean {
    return this.anim_ !== null;
  }

  setSmoothScrollDuration(durationMs: number): void {
    this.duration_ = Math.max(durationMs, 0);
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
      this.anim_ !== null,
    );
    this.state$.set(next);
    if (this.anim_) {
      const clampedTarget = clampPosition(
        this.forceInt_,
        next.width,
        next.height,
        next.scrollWidth,
        next.scrollHeight,
        this.anim_.toLeft_,
        this.anim_.toTop_,
        true,
      );
      this.anim_.toLeft_ = clampedTarget.scrollLeft;
      this.anim_.toTop_ = clampedTarget.scrollTop;
      this.anim_.leftCurve_ = createScrollCurve(this.anim_.fromLeft_, this.anim_.toLeft_, next.width);
      this.anim_.topCurve_ = createScrollCurve(this.anim_.fromTop_, this.anim_.toTop_, next.height);
    }
  }

  setPosition(pos: Partial<ScrollPosition>, opts?: { smooth?: boolean; reuseAnimation?: boolean }): void {
    if (!opts?.smooth || this.duration_ <= 0) {
      if (this.anim_) this.stop_();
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
    const baseLeft = this.anim_ ? this.anim_.toLeft_ : cur.scrollLeft;
    const baseTop = this.anim_ ? this.anim_.toTop_ : cur.scrollTop;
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
      this.stop_();
      return;
    }

    if (this.anim_ && this.anim_.toLeft_ === target.scrollLeft && this.anim_.toTop_ === target.scrollTop) {
      return;
    }

    const prevOp = opts.reuseAnimation ? this.anim_ : null;
    const fromLeft = prevOp ? prevOp.fromLeft_ : cur.scrollLeft;
    const fromTop = prevOp ? prevOp.fromTop_ : cur.scrollTop;
    const start = prevOp ? prevOp.start_ : this.now_() - 10;
    const duration = prevOp ? prevOp.duration_ : this.duration_ + 10;

    this.anim_ = {
      fromLeft_: fromLeft,
      fromTop_: fromTop,
      toLeft_: target.scrollLeft,
      toTop_: target.scrollTop,
      start_: start,
      duration_: duration,
      leftCurve_: createScrollCurve(fromLeft, target.scrollLeft, cur.width),
      topCurve_: createScrollCurve(fromTop, target.scrollTop, cur.height),
    };
    this.slot_.use(this.scheduleFrame_(this.tick_));
  }

  scrollBy(delta: Partial<ScrollPosition>, opts?: { smooth?: boolean }): void {
    const anim = this.anim_;
    const cur = anim ? null : this.state$.peek();
    const baseLeft = anim ? anim.toLeft_ : (cur as ScrollState).scrollLeft;
    const baseTop = anim ? anim.toTop_ : (cur as ScrollState).scrollTop;
    this.setPosition(
      {
        scrollLeft: delta.scrollLeft !== undefined ? baseLeft + delta.scrollLeft : undefined,
        scrollTop: delta.scrollTop !== undefined ? baseTop + delta.scrollTop : undefined,
      },
      opts,
    );
  }

  dispose(): void {
    this.anim_ = null;
    this.scope_.dispose();
  }

  stop_(): void {
    this.slot_.flush();
    this.anim_ = null;
  }

  readonly tick_ = (): void => {
    const op = this.anim_ as SmoothOp;
    const cur = this.state$.peek();
    const progress = (this.now_() - op.start_) / op.duration_;
    if (progress >= 1) {
      this.anim_ = null;
      this.state$.set(
        clampPosition(
          this.forceInt_,
          cur.width,
          cur.height,
          cur.scrollWidth,
          cur.scrollHeight,
          op.toLeft_,
          op.toTop_,
          false,
        ),
      );
      return;
    }
    const nextLeft = op.leftCurve_(progress);
    const nextTop = op.topCurve_(progress);
    this.state$.set(
      clampPosition(this.forceInt_, cur.width, cur.height, cur.scrollWidth, cur.scrollHeight, nextLeft, nextTop, true),
    );
    if (this.anim_ === op) {
      this.slot_.use(this.scheduleFrame_(this.tick_));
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
