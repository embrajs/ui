import { type ScopeOne, scope, scopeOne } from "@embra/disposable";
import { listen, trackSize, type View, viewScope } from "@embra/dom";
import { batch, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { Sash, type SashDragEvent, type SashState } from "@embra/ui/primitives";
import { boolStr, clamp, cx } from "./shared";

/** Resize absorption priority when `proportionalLayout` is `false`. */
export type SplitPriority = "low" | "normal" | "high";

/** Pane configuration for {@link SplitView}. */
export interface SplitPaneConfig {
  /** Existing DOM node to place in the pane (owned by caller). */
  readonly el?: Node;
  /** Child {@link View} adopted by the {@link SplitView}. */
  readonly view?: View<Node>;
  /** Initial size in pixels. Omitted panes share remaining space equally. */
  readonly size?: number;
  /** Minimum size in pixels when visible. Defaults to `0`. */
  readonly minSize?: number;
  /** Maximum size in pixels when visible. Defaults to `Infinity`. */
  readonly maxSize?: number;
  /** Resize priority when `proportionalLayout` is `false`. Defaults to `"normal"`. */
  readonly priority?: SplitPriority;
  /** Allow snapping closed/open when dragged past half `minSize`. Defaults to `false`. */
  readonly snap?: boolean;
  /** Initial visibility. Defaults to `true`. */
  readonly visible?: boolean;
  /** Participate in proportional container resize. Defaults to `true`. */
  readonly proportional?: boolean;
  /** Extra CSS class name(s) appended to `.embra-split-pane` on this pane wrapper. */
  readonly className?: string;
  /** Called whenever this pane's size or offset changes. */
  readonly onLayout?: (size: number, offset: number) => void;
}

/** Props for {@link SplitView}. */
export interface SplitViewProps {
  /** Axis along which panes are arranged (`"horizontal"` = left-to-right, `"vertical"` = top-to-bottom). Defaults to `"horizontal"`. */
  readonly orientation?: "horizontal" | "vertical";
  /** Ordered list of panes. */
  readonly panes: readonly SplitPaneConfig[];
  /** Scale panes proportionally when container resizes. Defaults to `true`. */
  readonly proportionalLayout?: boolean;
  /** Sash interactive thickness in pixels. Defaults to `4`. */
  readonly sashSize?: number;
  /** Sash hover delay in milliseconds. Defaults to `300`. */
  readonly sashHoverDelay?: number;
  /** Initial container size in pixels before `ResizeObserver` reports. Defaults to `0`. */
  readonly initialSize?: number;
  /** Extra CSS class name(s) appended to `.embra-split-view` on the root container. */
  readonly className?: string;
  /** Fired whenever pane sizes change. */
  readonly onResize?: (sizes: readonly number[]) => void;
  /** Fired when a sash is double-clicked or reset via Enter (defaults to `distribute()`). */
  readonly onSashReset?: (sashIndex: number) => void;
}

/** Multi-pane resizable layout view and controller. */
export interface SplitView extends View<HTMLDivElement> {
  /** Reactive snapshot of rounded pane sizes in pixels along the main axis. */
  readonly sizes$: Readable<readonly number[]>;
  /** Lay out panes for a new main-axis container size in pixels. */
  layout(containerSize: number): void;
  /** Programmatically resize the pane at `index` to `size` pixels and redistribute remaining space. */
  resizePane(index: number, size: number): void;
  /** Show or hide the pane at `index`, caching/restoring its last visible size. */
  setPaneVisible(index: number, visible: boolean): void;
  /** Return whether the pane at `index` is currently visible. */
  isPaneVisible(index: number): boolean;
  /** Distribute available flexible space evenly across all flexible visible panes. */
  distribute(): void;
}

interface PaneRecord {
  readonly opts_: SplitPaneConfig;
  readonly el_: HTMLDivElement;
  readonly min_: number;
  readonly max_: number;
  readonly priority_: SplitPriority;
  readonly snap_: boolean;
  readonly proportional_: boolean;
  size_: number;
  visible_: boolean;
  cached_: number;
}

interface SashRecord {
  readonly pos$_: Writable<number>;
  readonly state$_: Writable<SashState>;
}

interface SnapLimit {
  readonly index_: number;
  readonly limit_: number;
}

interface DragState {
  readonly index_: number;
  start_: number;
  current_: number;
  sizes_: number[];
  min_: number;
  max_: number;
  alt_: boolean;
  snapBefore_: SnapLimit | undefined;
  snapAfter_: SnapLimit | undefined;
}

function effMin(p: PaneRecord): number {
  return p.visible_ ? p.min_ : 0;
}

function effMax(p: PaneRecord): number {
  return p.visible_ ? p.max_ : 0;
}

class SplitViewImpl implements SplitView {
  readonly el: HTMLDivElement;
  readonly sizes$: Owned<Writable<readonly number[]>>;

  readonly scope_ = viewScope();
  readonly opts_: SplitViewProps;
  readonly horiz_: boolean;
  readonly slot_: ScopeOne;
  readonly panes_: PaneRecord[] = [];
  readonly sashes_: SashRecord[] = [];
  size_: number;
  proportions_: (number | undefined)[] | null = null;
  drag_: DragState | null = null;

  constructor(props: SplitViewProps) {
    const s = this.scope_;
    this.opts_ = props;
    const orientation = props.orientation ?? "horizontal";
    this.horiz_ = orientation === "horizontal";
    const sashSize = props.sashSize ?? 4;
    const sashHoverDelay = props.sashHoverDelay ?? 300;
    this.size_ = props.initialSize ?? 0;

    this.sizes$ = s.use(writable<readonly number[]>([]));
    this.slot_ = s.use(scopeOne());

    for (let i = 0; i < props.panes.length; i++) {
      const cfg = props.panes[i];
      const minSize = cfg.minSize ?? 0;
      const maxSize = cfg.maxSize ?? Infinity;
      const visible = cfg.visible ?? true;
      const initialPaneSize = visible ? clamp(cfg.size ?? minSize, minSize, maxSize) : 0;
      const childNode = cfg.view ? s.h(cfg.view) : (cfg.el ?? null);

      const wrapper = s.h(
        "div",
        {
          className: cx("embra-split-pane", cfg.className),
          attrs: {
            "data-embra-split-pane": "",
            "data-visible": boolStr(visible),
          },
          style: {
            position: "absolute",
            top: "0",
            left: "0",
            width: this.horiz_ ? "0px" : "100%",
            height: this.horiz_ ? "100%" : "0px",
            overflow: "hidden",
          },
        },
        childNode,
      );

      this.panes_.push({
        opts_: cfg,
        el_: wrapper,
        min_: minSize,
        max_: maxSize,
        priority_: cfg.priority ?? "normal",
        snap_: cfg.snap ?? false,
        proportional_: cfg.proportional ?? true,
        size_: initialPaneSize,
        visible_: visible,
        cached_: clamp(cfg.size ?? Math.max(minSize, 100), minSize, maxSize),
      });
    }

    const sashViews: Node[] = [];
    for (let i = 0; i < Math.max(0, this.panes_.length - 1); i++) {
      const position$ = s.use(writable(0));
      const state$ = s.use(writable<SashState>("enabled"));
      this.sashes_.push({ pos$_: position$, state$_: state$ });

      const sashIndex = i;
      const sash = Sash({
        orientation: this.horiz_ ? "vertical" : "horizontal",
        position$,
        state$,
        size: sashSize,
        hoverDelay: sashHoverDelay,
        ariaLabel: `Resize pane ${i + 1}`,
        onStart: (e: SashDragEvent) => this.onSashStart_(sashIndex, e),
        onChange: (e: SashDragEvent) => this.onSashChange_(sashIndex, e),
        onEnd: this.onSashEnd_,
        onReset: () => {
          if (props.onSashReset) {
            props.onSashReset(sashIndex);
          } else {
            this.distribute();
          }
        },
        onStep: (stepDelta) => {
          this.resizeAt_(sashIndex, stepDelta, this.copySizes_());
          this.distribute_();
          this.apply_();
          this.save_();
        },
      });
      sashViews.push(s.h(sash));
    }

    // Perform initial distribution if initialSize > 0
    if (this.size_ > 0) {
      let assigned = 0;
      let autoCount = 0;
      for (let i = 0; i < this.panes_.length; i++) {
        if (!this.panes_[i].visible_) continue;
        if (this.panes_[i].opts_.size !== undefined) {
          assigned += this.panes_[i].size_;
        } else {
          autoCount++;
        }
      }
      if (autoCount > 0) {
        const share = Math.max(0, Math.floor((this.size_ - assigned) / autoCount));
        for (let i = 0; i < this.panes_.length; i++) {
          const p = this.panes_[i];
          if (p.visible_ && p.opts_.size === undefined) {
            p.size_ = clamp(share, p.min_, p.max_);
          }
        }
      }
      this.distribute_();
      this.apply_();
      this.save_();
    } else {
      this.apply_();
    }

    this.el = s.h(
      "div",
      {
        className: cx("embra-split-view", props.className),
        attrs: {
          "data-embra-split-view": "",
          "data-orientation": orientation,
        },
        style: {
          position: "relative",
          overflow: "hidden",
          width: "100%",
          height: "100%",
        },
        setup: (node, owner) => {
          owner.use(
            trackSize(node, (entry) => {
              const next = Math.round(this.horiz_ ? entry.contentRect.width : entry.contentRect.height);
              if (next > 0 && next !== this.size_) {
                this.layout(next);
              }
            }),
          );
        },
      },
      this.panes_.map((p) => p.el_),
      sashViews,
    );
  }

  layout(size: number): void {
    const nextSize = Math.max(0, Math.round(size));
    const prevSize = Math.max(this.size_, this.totalSize_());
    this.size_ = nextSize;

    if (!this.proportions_) {
      this.resizeAt_(
        this.panes_.length - 1,
        nextSize - prevSize,
        this.copySizes_(),
        undefined,
        undefined,
        undefined,
        undefined,
        this.priorities_(),
      );
    } else {
      let totalProp = 0;
      let remaining = nextSize;
      for (let i = 0; i < this.panes_.length; i++) {
        const prop = this.proportions_[i];
        if (typeof prop === "number") {
          totalProp += prop;
        } else {
          this.panes_[i].size_ = clamp(this.panes_[i].size_, effMin(this.panes_[i]), effMax(this.panes_[i]));
          remaining -= this.panes_[i].size_;
        }
      }
      for (let i = 0; i < this.panes_.length; i++) {
        const prop = this.proportions_[i];
        if (typeof prop === "number" && totalProp > 0) {
          this.panes_[i].size_ = clamp(
            Math.round((prop * Math.max(0, remaining)) / totalProp),
            effMin(this.panes_[i]),
            effMax(this.panes_[i]),
          );
        }
      }
    }

    this.distribute_();
    this.apply_();
  }

  resizePane(index: number, size: number): void {
    if (index < 0 || index >= this.panes_.length) return;
    const p = this.panes_[index];
    p.size_ = clamp(Math.round(size), effMin(p), Math.min(effMax(p), this.size_));
    this.distribute_(index);
    this.apply_();
    this.save_();
  }

  setPaneVisible(index: number, visible: boolean): void {
    if (index < 0 || index >= this.panes_.length) return;
    const p = this.panes_[index];
    if (p.visible_ === visible) return;
    if (visible) {
      p.visible_ = true;
      p.size_ = clamp(p.cached_, p.min_, p.max_);
    } else {
      p.cached_ = p.size_;
      p.visible_ = false;
      p.size_ = 0;
    }
    this.distribute_(index);
    this.apply_();
    this.save_();
  }

  isPaneVisible(index: number): boolean {
    return index >= 0 && index < this.panes_.length ? this.panes_[index].visible_ : false;
  }

  distribute(): void {
    const flexible: PaneRecord[] = [];
    let flexibleSize = 0;
    for (let i = 0; i < this.panes_.length; i++) {
      const p = this.panes_[i];
      if (effMax(p) - effMin(p) > 0) {
        flexible.push(p);
        flexibleSize += p.size_;
      }
    }
    if (flexible.length === 0) return;
    const share = Math.floor(flexibleSize / flexible.length);
    for (let i = 0; i < flexible.length; i++) {
      flexible[i].size_ = clamp(share, effMin(flexible[i]), effMax(flexible[i]));
    }
    this.distribute_();
    this.apply_();
    this.save_();
  }

  dispose(): void {
    this.scope_.dispose();
  }

  totalSize_(): number {
    let sum = 0;
    for (let i = 0; i < this.panes_.length; i++) sum += this.panes_[i].size_;
    return sum;
  }

  copySizes_(): number[] {
    const len = this.panes_.length;
    const out = new Array<number>(len);
    for (let i = 0; i < len; i++) out[i] = this.panes_[i].size_;
    return out;
  }

  save_(): void {
    if (this.opts_.proportionalLayout === false) return;
    const contentSize = this.totalSize_();
    if (contentSize <= 0) return;
    const len = this.panes_.length;
    const props = new Array<number | undefined>(len);
    for (let i = 0; i < len; i++) {
      const p = this.panes_[i];
      props[i] = p.proportional_ && p.visible_ ? p.size_ / contentSize : undefined;
    }
    this.proportions_ = props;
  }

  resizeAt_(
    sashIndex: number,
    rawDelta: number,
    baseSizes: readonly number[],
    minLimit = -Infinity,
    maxLimit = Infinity,
    snapBefore?: SnapLimit,
    snapAfter?: SnapLimit,
    priorityOrder?: readonly number[],
  ): number {
    const len = this.panes_.length;
    if (len === 0) return 0;

    if (snapBefore) {
      const p = this.panes_[snapBefore.index_];
      const shouldBeVisible = rawDelta >= snapBefore.limit_;
      if (p.visible_ !== shouldBeVisible) {
        p.visible_ = shouldBeVisible;
        if (!shouldBeVisible) {
          p.cached_ = Math.max(p.min_, baseSizes[snapBefore.index_]);
        }
      }
    }
    if (snapAfter) {
      const p = this.panes_[snapAfter.index_];
      const shouldBeVisible = rawDelta <= snapAfter.limit_;
      if (p.visible_ !== shouldBeVisible) {
        p.visible_ = shouldBeVisible;
        if (!shouldBeVisible) {
          p.cached_ = Math.max(p.min_, baseSizes[snapAfter.index_]);
        }
      }
    }

    let minDeltaUp = 0;
    let maxDeltaUp = 0;
    for (let i = sashIndex; i >= 0; i--) {
      const p = this.panes_[i];
      minDeltaUp += effMin(p) - baseSizes[i];
      maxDeltaUp += effMax(p) - baseSizes[i];
    }

    let maxDeltaDown = Infinity;
    let minDeltaDown = -Infinity;
    if (sashIndex + 1 < len) {
      maxDeltaDown = 0;
      minDeltaDown = 0;
      for (let i = sashIndex + 1; i < len; i++) {
        const p = this.panes_[i];
        maxDeltaDown += baseSizes[i] - effMin(p);
        minDeltaDown += baseSizes[i] - effMax(p);
      }
    }

    const clampedMin = Math.max(minDeltaUp, minDeltaDown, minLimit);
    const clampedMax = Math.min(maxDeltaDown, maxDeltaUp, maxLimit);
    const delta = clamp(rawDelta, clampedMin, clampedMax);

    let remUp = delta;
    if (priorityOrder) {
      for (let i = 0; i < priorityOrder.length; i++) {
        const idx = priorityOrder[i];
        const p = this.panes_[idx];
        const next = clamp(baseSizes[idx] + remUp, effMin(p), effMax(p));
        remUp -= next - baseSizes[idx];
        p.size_ = next;
      }
    } else {
      for (let idx = sashIndex; idx >= 0; idx--) {
        const p = this.panes_[idx];
        const next = clamp(baseSizes[idx] + remUp, effMin(p), effMax(p));
        remUp -= next - baseSizes[idx];
        p.size_ = next;
      }
    }

    let remDown = delta;
    for (let idx = sashIndex + 1; idx < len; idx++) {
      const p = this.panes_[idx];
      const next = clamp(baseSizes[idx] - remDown, effMin(p), effMax(p));
      remDown -= baseSizes[idx] - next;
      p.size_ = next;
    }

    return delta;
  }

  priorities_(exclude?: number): number[] {
    const high: number[] = [];
    const normal: number[] = [];
    const low: number[] = [];
    for (let i = this.panes_.length - 1; i >= 0; i--) {
      if (i === exclude) continue;
      const pr = this.panes_[i].priority_;
      if (pr === "high") high.push(i);
      else if (pr === "low") low.push(i);
      else normal.push(i);
    }
    if (exclude !== undefined) low.push(exclude);
    return [...high, ...normal, ...low];
  }

  distribute_(lowPriorityIndex?: number): void {
    let diff = this.size_ - this.totalSize_();
    if (diff === 0 || this.panes_.length === 0) return;

    const order = this.priorities_(lowPriorityIndex);
    for (let i = 0; i < order.length && diff !== 0; i++) {
      const p = this.panes_[order[i]];
      const next = clamp(p.size_ + diff, effMin(p), effMax(p));
      diff -= next - p.size_;
      p.size_ = next;
    }
  }

  apply_(): void {
    let offset = 0;
    const snapshot: number[] = [];
    batch(() => {
      for (let i = 0; i < this.panes_.length; i++) {
        const p = this.panes_[i];
        const rounded = Math.round(p.size_);
        snapshot.push(rounded);
        p.el_.setAttribute("data-visible", boolStr(p.visible_));
        if (this.horiz_) {
          p.el_.style.left = `${offset}px`;
          p.el_.style.width = `${rounded}px`;
        } else {
          p.el_.style.top = `${offset}px`;
          p.el_.style.height = `${rounded}px`;
        }
        p.opts_.onLayout?.(rounded, offset);
        offset += rounded;

        if (i < this.sashes_.length) {
          this.sashes_[i].pos$_.set(offset);
        }
      }

      // Update sash limit cursors
      for (let i = 0; i < this.sashes_.length; i++) {
        let canShrinkUp = false;
        let canGrowUp = false;
        for (let u = i; u >= 0; u--) {
          if (this.panes_[u].size_ > effMin(this.panes_[u]) || (this.panes_[u].snap_ && this.panes_[u].visible_)) {
            canShrinkUp = true;
          }
          if (this.panes_[u].size_ < effMax(this.panes_[u]) || (this.panes_[u].snap_ && !this.panes_[u].visible_)) {
            canGrowUp = true;
          }
        }
        let canShrinkDown = false;
        let canGrowDown = false;
        for (let d = i + 1; d < this.panes_.length; d++) {
          if (this.panes_[d].size_ > effMin(this.panes_[d]) || (this.panes_[d].snap_ && this.panes_[d].visible_)) {
            canShrinkDown = true;
          }
          if (this.panes_[d].size_ < effMax(this.panes_[d]) || (this.panes_[d].snap_ && !this.panes_[d].visible_)) {
            canGrowDown = true;
          }
        }
        const canMoveLeftOrUp = canShrinkUp && canGrowDown;
        const canMoveRightOrDown = canGrowUp && canShrinkDown;
        let state: SashState = "enabled";
        if (!canMoveLeftOrUp && !canMoveRightOrDown) state = "disabled";
        else if (!canMoveLeftOrUp) state = "min";
        else if (!canMoveRightOrDown) state = "max";
        this.sashes_[i].state$_.set(state);
      }
    });
    this.sizes$.set(snapshot);
    this.opts_.onResize?.(snapshot);
  }

  initDrag_(sashIndex: number, startCoord: number, alt: boolean): void {
    const sizes = this.copySizes_();
    let minDelta = -Infinity;
    let maxDelta = Infinity;
    let snapBefore: SnapLimit | undefined;
    let snapAfter: SnapLimit | undefined;

    if (alt) {
      const isLastSash = sashIndex === this.sashes_.length - 1;
      const target = isLastSash ? this.panes_[sashIndex] : this.panes_[sashIndex + 1];
      if (isLastSash) {
        minDelta = (effMin(target) - target.size_) / 2;
        maxDelta = (effMax(target) - target.size_) / 2;
      } else {
        minDelta = (target.size_ - effMax(target)) / 2;
        maxDelta = (target.size_ - effMin(target)) / 2;
      }
    } else {
      let minDeltaUp = 0;
      let maxDeltaUp = 0;
      let sbIdx = -1;
      for (let i = sashIndex; i >= 0; i--) {
        const p = this.panes_[i];
        minDeltaUp += effMin(p) - sizes[i];
        maxDeltaUp += p.max_ - sizes[i];
        if (sbIdx < 0 && p.snap_) sbIdx = i;
      }
      let maxDeltaDown = 0;
      let minDeltaDown = 0;
      let saIdx = -1;
      for (let i = sashIndex + 1; i < this.panes_.length; i++) {
        const p = this.panes_[i];
        maxDeltaDown += sizes[i] - effMin(p);
        minDeltaDown += sizes[i] - p.max_;
        if (saIdx < 0 && p.snap_) saIdx = i;
      }
      const effectiveMin = Math.max(minDeltaUp, minDeltaDown);
      const effectiveMax = Math.min(maxDeltaDown, maxDeltaUp);

      if (sbIdx >= 0) {
        const p = this.panes_[sbIdx];
        const half = Math.floor(p.min_ / 2);
        snapBefore = { index_: sbIdx, limit_: p.visible_ ? effectiveMin - half : effectiveMin + half };
      }

      if (saIdx >= 0) {
        const p = this.panes_[saIdx];
        const half = Math.floor(p.min_ / 2);
        snapAfter = { index_: saIdx, limit_: p.visible_ ? effectiveMax + half : effectiveMax - half };
      }
    }

    this.drag_ = {
      index_: sashIndex,
      start_: startCoord,
      current_: startCoord,
      sizes_: sizes,
      min_: minDelta,
      max_: maxDelta,
      alt_: alt,
      snapBefore_: snapBefore,
      snapAfter_: snapAfter,
    };
  }

  onSashStart_(sashIndex: number, e: SashDragEvent): void {
    for (let p = 0; p < this.panes_.length; p++) {
      this.panes_[p].el_.style.pointerEvents = "none";
    }
    const coord = this.horiz_ ? e.startX : e.startY;
    this.initDrag_(sashIndex, coord, e.altKey);

    const doc = this.el.ownerDocument;
    const onAltKey = (ke: KeyboardEvent) => {
      const cur = this.drag_ as DragState;
      if (ke.altKey !== cur.alt_) {
        this.initDrag_(sashIndex, cur.current_, ke.altKey);
      }
    };
    this.slot_.use(scope([listen(doc, "keydown", onAltKey), listen(doc, "keyup", onAltKey)]));
  }

  onSashChange_(sashIndex: number, e: SashDragEvent): void {
    const cur = this.drag_ as DragState;
    const current = this.horiz_ ? e.currentX : e.currentY;
    cur.current_ = current;
    const delta = current - cur.start_;
    const applied = this.resizeAt_(sashIndex, delta, cur.sizes_, cur.min_, cur.max_, cur.snapBefore_, cur.snapAfter_);
    if (cur.alt_ && this.sashes_.length > 1) {
      const isLastSash = sashIndex === this.sashes_.length - 1;
      const mirrorIndex = isLastSash ? sashIndex - 1 : sashIndex + 1;
      this.resizeAt_(mirrorIndex, -applied, this.copySizes_());
    }
    this.distribute_();
    this.apply_();
  }

  readonly onSashEnd_ = (): void => {
    this.slot_.flush();
    this.drag_ = null;
    for (let p = 0; p < this.panes_.length; p++) {
      this.panes_[p].el_.style.pointerEvents = "";
    }
    this.save_();
  };
}

/**
 * Multi-pane resizable layout container inspired by VS Code's `SplitView`.
 *
 * Supports min/max constraints, layout priority, proportional container resizing,
 * snap-to-collapse/restore, Alt-key symmetric resize, live sash limit cursors, and double-click distribute.
 *
 * DOM attributes: `data-embra-split-view` and `data-orientation` (`"horizontal" | "vertical"`) on root `el`,
 * `data-embra-split-pane` and `data-visible` (`"true" | "false"`) on each pane wrapper, plus
 * interactive {@link Sash} dividers (`data-embra-sash`) between adjacent panes.
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (mechanical base) or
 * `@embra/ui/styles.css` (frameless pane dividers & sash highlight; wrap in `.embra-panel` when
 * you want outer card chrome).
 */
export function SplitView(props: SplitViewProps): SplitView {
  return new SplitViewImpl(props);
}
