import { type ScopeOne, scope, scopeOne } from "@embra/disposable";
import { listen, trackSize, type View, viewScope } from "@embra/dom";
import { batch, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { Sash, type SashDragEvent, type SashState } from "@embra/ui/primitives";
import { clamp } from "./shared";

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
  readonly className?: string;
  /** Fired whenever pane sizes change. */
  readonly onResize?: (sizes: readonly number[]) => void;
  /** Fired when a sash is double-clicked or reset via Enter (defaults to `distribute()`). */
  readonly onSashReset?: (sashIndex: number) => void;
}

/** Multi-pane resizable layout view and controller. */
export interface SplitView extends View<HTMLDivElement> {
  readonly sizes$: Readable<readonly number[]>;
  layout(containerSize: number): void;
  resizePane(index: number, size: number): void;
  setPaneVisible(index: number, visible: boolean): void;
  isPaneVisible(index: number): boolean;
  distribute(): void;
}

interface PaneRecord {
  readonly config: SplitPaneConfig;
  readonly wrapper: HTMLDivElement;
  readonly minSize: number;
  readonly maxSize: number;
  readonly priority: SplitPriority;
  readonly snap: boolean;
  readonly proportional: boolean;
  size: number;
  visible: boolean;
  cachedVisibleSize: number;
}

interface SashRecord {
  readonly position$: Writable<number>;
  readonly state$: Writable<SashState>;
}

interface SnapLimit {
  readonly index: number;
  readonly limitDelta: number;
}

interface DragState {
  readonly sashIndex: number;
  startCoord: number;
  currentCoord: number;
  sizes: number[];
  minDelta: number;
  maxDelta: number;
  alt: boolean;
  snapBefore: SnapLimit | undefined;
  snapAfter: SnapLimit | undefined;
}

function effMin(p: PaneRecord): number {
  return p.visible ? p.minSize : 0;
}

function effMax(p: PaneRecord): number {
  return p.visible ? p.maxSize : 0;
}

class SplitViewImpl implements SplitView {
  readonly el: HTMLDivElement;
  readonly sizes$: Owned<Writable<readonly number[]>>;

  readonly scope_ = viewScope({ name: "SplitView" });
  readonly props_: SplitViewProps;
  readonly isHorizontal_: boolean;
  readonly proportionalLayout_: boolean;
  readonly dragKeySlot_: ScopeOne;
  readonly panes_: PaneRecord[] = [];
  readonly sashes_: SashRecord[] = [];
  containerSize_: number;
  proportions_: (number | undefined)[] | null = null;
  dragState_: DragState | null = null;

  constructor(props: SplitViewProps) {
    const s = this.scope_;
    this.props_ = props;
    const orientation = props.orientation ?? "horizontal";
    this.isHorizontal_ = orientation === "horizontal";
    this.proportionalLayout_ = props.proportionalLayout ?? true;
    const sashSize = props.sashSize ?? 4;
    const sashHoverDelay = props.sashHoverDelay ?? 300;
    this.containerSize_ = props.initialSize ?? 0;

    this.sizes$ = s.use(writable<readonly number[]>([]));
    this.dragKeySlot_ = s.use(scopeOne());

    for (let i = 0; i < props.panes.length; i++) {
      const cfg = props.panes[i];
      const minSize = cfg.minSize ?? 0;
      const maxSize = cfg.maxSize ?? Number.POSITIVE_INFINITY;
      const visible = cfg.visible ?? true;
      const initialPaneSize = visible ? clamp(cfg.size ?? minSize, minSize, maxSize) : 0;
      const childNode = cfg.view ? s.h(cfg.view) : (cfg.el ?? null);

      const wrapper = s.h(
        "div",
        {
          className: cfg.className ? `embra-split-pane ${cfg.className}` : "embra-split-pane",
          attrs: {
            "data-embra-split-pane": "",
            "data-visible": visible ? "true" : "false",
          },
          style: {
            position: "absolute",
            top: "0",
            left: "0",
            width: this.isHorizontal_ ? "0px" : "100%",
            height: this.isHorizontal_ ? "100%" : "0px",
            overflow: "hidden",
          },
        },
        childNode,
      );

      this.panes_.push({
        config: cfg,
        wrapper,
        minSize,
        maxSize,
        priority: cfg.priority ?? "normal",
        snap: cfg.snap ?? false,
        proportional: cfg.proportional ?? true,
        size: initialPaneSize,
        visible,
        cachedVisibleSize: clamp(cfg.size ?? Math.max(minSize, 100), minSize, maxSize),
      });
    }

    const sashViews: Node[] = [];
    for (let i = 0; i < Math.max(0, this.panes_.length - 1); i++) {
      const position$ = s.use(writable(0));
      const state$ = s.use(writable<SashState>("enabled"));
      this.sashes_.push({ position$, state$ });

      const sashIndex = i;
      const sash = Sash({
        orientation: this.isHorizontal_ ? "vertical" : "horizontal",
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
          const base = this.panes_.map((p) => p.size);
          this.resizeAt_(sashIndex, stepDelta, base);
          this.distributeEmptySpace_();
          this.applyLayout_();
          this.saveProportions_();
        },
      });
      sashViews.push(s.h(sash));
    }

    // Perform initial distribution if initialSize > 0
    if (this.containerSize_ > 0) {
      let assigned = 0;
      let autoCount = 0;
      for (let i = 0; i < this.panes_.length; i++) {
        if (!this.panes_[i].visible) continue;
        if (this.panes_[i].config.size !== undefined) {
          assigned += this.panes_[i].size;
        } else {
          autoCount++;
        }
      }
      if (autoCount > 0) {
        const share = Math.max(0, Math.floor((this.containerSize_ - assigned) / autoCount));
        for (let i = 0; i < this.panes_.length; i++) {
          const p = this.panes_[i];
          if (p.visible && p.config.size === undefined) {
            p.size = clamp(share, p.minSize, p.maxSize);
          }
        }
      }
      this.distributeEmptySpace_();
      this.applyLayout_();
      this.saveProportions_();
    } else {
      this.applyLayout_();
    }

    this.el = s.h(
      "div",
      {
        className: props.className ? `embra-split-view ${props.className}` : "embra-split-view",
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
              const next = Math.round(this.isHorizontal_ ? entry.contentRect.width : entry.contentRect.height);
              if (next > 0 && next !== this.containerSize_) {
                this.layout(next);
              }
            }),
          );
        },
      },
      this.panes_.map((p) => p.wrapper),
      sashViews,
    );
  }

  layout(size: number): void {
    const nextSize = Math.max(0, Math.round(size));
    const prevSize = Math.max(
      this.containerSize_,
      this.panes_.reduce((acc, p) => acc + p.size, 0),
    );
    this.containerSize_ = nextSize;

    if (!this.proportions_) {
      const base = this.panes_.map((p) => p.size);
      this.resizeAt_(
        this.panes_.length - 1,
        nextSize - prevSize,
        base,
        undefined,
        undefined,
        undefined,
        undefined,
        this.priorityIndexes_(),
      );
    } else {
      let totalProp = 0;
      let remaining = nextSize;
      for (let i = 0; i < this.panes_.length; i++) {
        const prop = this.proportions_[i];
        if (typeof prop === "number") {
          totalProp += prop;
        } else {
          this.panes_[i].size = clamp(this.panes_[i].size, effMin(this.panes_[i]), effMax(this.panes_[i]));
          remaining -= this.panes_[i].size;
        }
      }
      for (let i = 0; i < this.panes_.length; i++) {
        const prop = this.proportions_[i];
        if (typeof prop === "number" && totalProp > 0) {
          this.panes_[i].size = clamp(
            Math.round((prop * Math.max(0, remaining)) / totalProp),
            effMin(this.panes_[i]),
            effMax(this.panes_[i]),
          );
        }
      }
    }

    this.distributeEmptySpace_();
    this.applyLayout_();
  }

  resizePane(index: number, size: number): void {
    if (index < 0 || index >= this.panes_.length) return;
    const p = this.panes_[index];
    p.size = clamp(Math.round(size), effMin(p), Math.min(effMax(p), this.containerSize_));
    this.distributeEmptySpace_(index);
    this.applyLayout_();
    this.saveProportions_();
  }

  setPaneVisible(index: number, visible: boolean): void {
    if (index < 0 || index >= this.panes_.length) return;
    const p = this.panes_[index];
    if (p.visible === visible) return;
    if (visible) {
      p.visible = true;
      p.size = clamp(p.cachedVisibleSize, p.minSize, p.maxSize);
    } else {
      p.cachedVisibleSize = p.size;
      p.visible = false;
      p.size = 0;
    }
    this.distributeEmptySpace_(index);
    this.applyLayout_();
    this.saveProportions_();
  }

  isPaneVisible(index: number): boolean {
    return index >= 0 && index < this.panes_.length ? this.panes_[index].visible : false;
  }

  distribute(): void {
    const flexible: PaneRecord[] = [];
    let flexibleSize = 0;
    for (let i = 0; i < this.panes_.length; i++) {
      const p = this.panes_[i];
      if (effMax(p) - effMin(p) > 0) {
        flexible.push(p);
        flexibleSize += p.size;
      }
    }
    if (flexible.length === 0) return;
    const share = Math.floor(flexibleSize / flexible.length);
    for (let i = 0; i < flexible.length; i++) {
      flexible[i].size = clamp(share, effMin(flexible[i]), effMax(flexible[i]));
    }
    this.distributeEmptySpace_();
    this.applyLayout_();
    this.saveProportions_();
  }

  dispose(): void {
    this.scope_.dispose();
  }

  saveProportions_(): void {
    if (!this.proportionalLayout_) return;
    const contentSize = this.panes_.reduce((acc, p) => acc + p.size, 0);
    if (contentSize <= 0) return;
    this.proportions_ = this.panes_.map((p) => (p.proportional && p.visible ? p.size / contentSize : undefined));
  }

  findFirstSnap_(indices: readonly number[]): number | undefined {
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i];
      if (this.panes_[idx].snap) return idx;
    }
    return undefined;
  }

  resizeAt_(
    sashIndex: number,
    rawDelta: number,
    baseSizes: readonly number[],
    minLimit = Number.NEGATIVE_INFINITY,
    maxLimit = Number.POSITIVE_INFINITY,
    snapBefore?: SnapLimit,
    snapAfter?: SnapLimit,
    priorityOrder?: readonly number[],
  ): number {
    if (this.panes_.length === 0) return 0;

    const upIndices: number[] = [];
    for (let i = sashIndex; i >= 0; i--) upIndices.push(i);
    const downIndices: number[] = [];
    for (let i = sashIndex + 1; i < this.panes_.length; i++) downIndices.push(i);

    if (snapBefore) {
      const p = this.panes_[snapBefore.index];
      const shouldBeVisible = rawDelta >= snapBefore.limitDelta;
      if (p.visible !== shouldBeVisible) {
        p.visible = shouldBeVisible;
        if (!shouldBeVisible) {
          p.cachedVisibleSize = Math.max(p.minSize, baseSizes[snapBefore.index]);
        }
      }
    }
    if (snapAfter) {
      const p = this.panes_[snapAfter.index];
      const shouldBeVisible = rawDelta <= snapAfter.limitDelta;
      if (p.visible !== shouldBeVisible) {
        p.visible = shouldBeVisible;
        if (!shouldBeVisible) {
          p.cachedVisibleSize = Math.max(p.minSize, baseSizes[snapAfter.index]);
        }
      }
    }

    const minDeltaUp = upIndices.reduce((acc, i) => acc + (effMin(this.panes_[i]) - baseSizes[i]), 0);
    const maxDeltaUp = upIndices.reduce((acc, i) => acc + (effMax(this.panes_[i]) - baseSizes[i]), 0);
    const maxDeltaDown =
      downIndices.length === 0
        ? Number.POSITIVE_INFINITY
        : downIndices.reduce((acc, i) => acc + (baseSizes[i] - effMin(this.panes_[i])), 0);
    const minDeltaDown =
      downIndices.length === 0
        ? Number.NEGATIVE_INFINITY
        : downIndices.reduce((acc, i) => acc + (baseSizes[i] - effMax(this.panes_[i])), 0);

    const clampedMin = Math.max(minDeltaUp, minDeltaDown, minLimit);
    const clampedMax = Math.min(maxDeltaDown, maxDeltaUp, maxLimit);
    const delta = clamp(rawDelta, clampedMin, clampedMax);

    const orderedUp = priorityOrder ? priorityOrder.filter((i) => i <= sashIndex) : upIndices;
    let remUp = delta;
    for (let i = 0; i < orderedUp.length; i++) {
      const idx = orderedUp[i];
      const p = this.panes_[idx];
      const next = clamp(baseSizes[idx] + remUp, effMin(p), effMax(p));
      remUp -= next - baseSizes[idx];
      p.size = next;
    }

    let remDown = delta;
    for (let i = 0; i < downIndices.length; i++) {
      const idx = downIndices[i];
      const p = this.panes_[idx];
      const next = clamp(baseSizes[idx] - remDown, effMin(p), effMax(p));
      remDown -= baseSizes[idx] - next;
      p.size = next;
    }

    return delta;
  }

  priorityIndexes_(exclude?: number): number[] {
    const high: number[] = [];
    const normal: number[] = [];
    const low: number[] = [];
    for (let i = this.panes_.length - 1; i >= 0; i--) {
      if (i === exclude) continue;
      const pr = this.panes_[i].priority;
      if (pr === "high") high.push(i);
      else if (pr === "low") low.push(i);
      else normal.push(i);
    }
    if (exclude !== undefined) low.push(exclude);
    return [...high, ...normal, ...low];
  }

  distributeEmptySpace_(lowPriorityIndex?: number): void {
    const contentSize = this.panes_.reduce((acc, p) => acc + p.size, 0);
    let diff = this.containerSize_ - contentSize;
    if (diff === 0 || this.panes_.length === 0) return;

    const order = this.priorityIndexes_(lowPriorityIndex);
    for (let i = 0; i < order.length && diff !== 0; i++) {
      const p = this.panes_[order[i]];
      const next = clamp(p.size + diff, effMin(p), effMax(p));
      diff -= next - p.size;
      p.size = next;
    }
  }

  applyLayout_(): void {
    let offset = 0;
    const snapshot: number[] = [];
    batch(() => {
      for (let i = 0; i < this.panes_.length; i++) {
        const p = this.panes_[i];
        const rounded = Math.round(p.size);
        snapshot.push(rounded);
        p.wrapper.setAttribute("data-visible", p.visible ? "true" : "false");
        if (this.isHorizontal_) {
          p.wrapper.style.left = `${offset}px`;
          p.wrapper.style.width = `${rounded}px`;
        } else {
          p.wrapper.style.top = `${offset}px`;
          p.wrapper.style.height = `${rounded}px`;
        }
        p.config.onLayout?.(rounded, offset);
        offset += rounded;

        if (i < this.sashes_.length) {
          this.sashes_[i].position$.set(offset);
        }
      }

      // Update sash limit cursors
      for (let i = 0; i < this.sashes_.length; i++) {
        let canShrinkUp = false;
        let canGrowUp = false;
        for (let u = i; u >= 0; u--) {
          if (this.panes_[u].size > effMin(this.panes_[u]) || (this.panes_[u].snap && this.panes_[u].visible)) {
            canShrinkUp = true;
          }
          if (this.panes_[u].size < effMax(this.panes_[u]) || (this.panes_[u].snap && !this.panes_[u].visible)) {
            canGrowUp = true;
          }
        }
        let canShrinkDown = false;
        let canGrowDown = false;
        for (let d = i + 1; d < this.panes_.length; d++) {
          if (this.panes_[d].size > effMin(this.panes_[d]) || (this.panes_[d].snap && this.panes_[d].visible)) {
            canShrinkDown = true;
          }
          if (this.panes_[d].size < effMax(this.panes_[d]) || (this.panes_[d].snap && !this.panes_[d].visible)) {
            canGrowDown = true;
          }
        }
        const canMoveLeftOrUp = canShrinkUp && canGrowDown;
        const canMoveRightOrDown = canGrowUp && canShrinkDown;
        let state: SashState = "enabled";
        if (!canMoveLeftOrUp && !canMoveRightOrDown) state = "disabled";
        else if (!canMoveLeftOrUp) state = "min";
        else if (!canMoveRightOrDown) state = "max";
        this.sashes_[i].state$.set(state);
      }
    });
    this.sizes$.set(snapshot);
    this.props_.onResize?.(snapshot);
  }

  initDragState_(sashIndex: number, startCoord: number, alt: boolean): void {
    const sizes = this.panes_.map((p) => p.size);
    let minDelta = Number.NEGATIVE_INFINITY;
    let maxDelta = Number.POSITIVE_INFINITY;
    let snapBefore: SnapLimit | undefined;
    let snapAfter: SnapLimit | undefined;

    if (alt) {
      const isLastSash = sashIndex === this.sashes_.length - 1;
      const target = isLastSash ? this.panes_[sashIndex] : this.panes_[sashIndex + 1];
      if (isLastSash) {
        minDelta = (effMin(target) - target.size) / 2;
        maxDelta = (effMax(target) - target.size) / 2;
      } else {
        minDelta = (target.size - effMax(target)) / 2;
        maxDelta = (target.size - effMin(target)) / 2;
      }
    } else {
      const upIndices: number[] = [];
      for (let i = sashIndex; i >= 0; i--) upIndices.push(i);
      const downIndices: number[] = [];
      for (let i = sashIndex + 1; i < this.panes_.length; i++) downIndices.push(i);

      const minDeltaUp = upIndices.reduce((acc, i) => acc + (effMin(this.panes_[i]) - sizes[i]), 0);
      const maxDeltaUp = upIndices.reduce((acc, i) => acc + (this.panes_[i].maxSize - sizes[i]), 0);
      const maxDeltaDown = downIndices.reduce((acc, i) => acc + (sizes[i] - effMin(this.panes_[i])), 0);
      const minDeltaDown = downIndices.reduce((acc, i) => acc + (sizes[i] - this.panes_[i].maxSize), 0);
      const effectiveMin = Math.max(minDeltaUp, minDeltaDown);
      const effectiveMax = Math.min(maxDeltaDown, maxDeltaUp);

      const sbIdx = this.findFirstSnap_(upIndices);
      if (sbIdx !== undefined) {
        const p = this.panes_[sbIdx];
        const half = Math.floor(p.minSize / 2);
        snapBefore = { index: sbIdx, limitDelta: p.visible ? effectiveMin - half : effectiveMin + half };
      }

      const saIdx = this.findFirstSnap_(downIndices);
      if (saIdx !== undefined) {
        const p = this.panes_[saIdx];
        const half = Math.floor(p.minSize / 2);
        snapAfter = { index: saIdx, limitDelta: p.visible ? effectiveMax + half : effectiveMax - half };
      }
    }

    this.dragState_ = {
      sashIndex,
      startCoord,
      currentCoord: startCoord,
      sizes,
      minDelta,
      maxDelta,
      alt,
      snapBefore,
      snapAfter,
    };
  }

  onSashStart_(sashIndex: number, e: SashDragEvent): void {
    for (let p = 0; p < this.panes_.length; p++) {
      this.panes_[p].wrapper.style.pointerEvents = "none";
    }
    const coord = this.isHorizontal_ ? e.startX : e.startY;
    this.initDragState_(sashIndex, coord, e.altKey);

    const doc = this.el.ownerDocument;
    const onAltKey = (ke: KeyboardEvent) => {
      const cur = this.dragState_ as DragState;
      if (ke.altKey !== cur.alt) {
        this.initDragState_(sashIndex, cur.currentCoord, ke.altKey);
      }
    };
    this.dragKeySlot_.use(scope([listen(doc, "keydown", onAltKey), listen(doc, "keyup", onAltKey)]));
  }

  onSashChange_(sashIndex: number, e: SashDragEvent): void {
    const cur = this.dragState_ as DragState;
    const current = this.isHorizontal_ ? e.currentX : e.currentY;
    cur.currentCoord = current;
    const delta = current - cur.startCoord;
    const applied = this.resizeAt_(
      sashIndex,
      delta,
      cur.sizes,
      cur.minDelta,
      cur.maxDelta,
      cur.snapBefore,
      cur.snapAfter,
    );
    if (cur.alt && this.sashes_.length > 1) {
      const isLastSash = sashIndex === this.sashes_.length - 1;
      const mirrorIndex = isLastSash ? sashIndex - 1 : sashIndex + 1;
      const nextSizes = this.panes_.map((p) => p.size);
      this.resizeAt_(mirrorIndex, -applied, nextSizes);
    }
    this.distributeEmptySpace_();
    this.applyLayout_();
  }

  readonly onSashEnd_ = (): void => {
    this.dragKeySlot_.flush();
    this.dragState_ = null;
    for (let p = 0; p < this.panes_.length; p++) {
      this.panes_[p].wrapper.style.pointerEvents = "";
    }
    this.saveProportions_();
  };
}

/**
 * Multi-pane resizable layout container inspired by VS Code's `SplitView`.
 *
 * Supports min/max constraints, layout priority, proportional container resizing,
 * snap-to-collapse/restore, Alt-key symmetric resize, live sash limit cursors, and double-click distribute.
 */
export function SplitView(props: SplitViewProps): SplitView {
  return new SplitViewImpl(props);
}
