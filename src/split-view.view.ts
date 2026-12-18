import { type Disposer, scopeOne } from "@embra/disposable";
import { listen, trackSize, type View, view } from "@embra/dom";
import { batch, type Readable, type Writable, writable } from "@embra/reactivity";
import { Sash, type SashDragEvent, type SashState } from "@embra/ui/primitives";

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

/** View and imperative controller returned by {@link SplitView}. */
export interface SplitViewHandle extends View<HTMLDivElement> {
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(v, max));
}

function effMin(p: PaneRecord): number {
  return p.visible ? p.minSize : 0;
}

function effMax(p: PaneRecord): number {
  return p.visible ? p.maxSize : 0;
}

/**
 * Multi-pane resizable layout container inspired by VS Code's `SplitView`.
 *
 * Supports min/max constraints, layout priority, proportional container resizing,
 * snap-to-collapse/restore, Alt-key symmetric resize, live sash limit cursors, and double-click distribute.
 */
export function SplitView(props: SplitViewProps): SplitViewHandle {
  const orientation = props.orientation ?? "horizontal";
  const isHorizontal = orientation === "horizontal";
  const proportionalLayout = props.proportionalLayout ?? true;
  const sashSize = props.sashSize ?? 4;
  const sashHoverDelay = props.sashHoverDelay ?? 300;

  let sizesSignal!: Readable<readonly number[]>;
  let layoutFn!: (size: number) => void;
  let resizePaneFn!: (index: number, size: number) => void;
  let setVisibleFn!: (index: number, visible: boolean) => void;
  let isVisibleFn!: (index: number) => boolean;
  let distributeFn!: () => void;

  const v = view(
    (s) => {
      const sizes$ = s.use(writable<readonly number[]>([]));
      sizesSignal = sizes$;

      const dragKeySlot = s.use(scopeOne());
      let containerSize = props.initialSize ?? 0;
      let proportions: (number | undefined)[] | null = null;
      let dragState: DragState | null = null;

      const panes: PaneRecord[] = [];
      const sashes: SashRecord[] = [];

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
              width: isHorizontal ? "0px" : "100%",
              height: isHorizontal ? "100%" : "0px",
              overflow: "hidden",
            },
          },
          childNode,
        );

        panes.push({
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

      const saveProportions = () => {
        if (!proportionalLayout) return;
        const contentSize = panes.reduce((acc, p) => acc + p.size, 0);
        if (contentSize <= 0) return;
        proportions = panes.map((p) => (p.proportional && p.visible ? p.size / contentSize : undefined));
      };

      const findFirstSnap = (indices: readonly number[]): number | undefined => {
        for (let i = 0; i < indices.length; i++) {
          const idx = indices[i];
          if (panes[idx].snap) return idx;
        }
        return undefined;
      };

      const resizeAt = (
        sashIndex: number,
        rawDelta: number,
        baseSizes: readonly number[],
        minLimit = Number.NEGATIVE_INFINITY,
        maxLimit = Number.POSITIVE_INFINITY,
        snapBefore?: SnapLimit,
        snapAfter?: SnapLimit,
        priorityOrder?: readonly number[],
      ): number => {
        if (panes.length === 0) return 0;

        const upIndices: number[] = [];
        for (let i = sashIndex; i >= 0; i--) upIndices.push(i);
        const downIndices: number[] = [];
        for (let i = sashIndex + 1; i < panes.length; i++) downIndices.push(i);

        // Apply snap-to-collapse / snap-to-restore if dragging across threshold
        if (snapBefore) {
          const p = panes[snapBefore.index];
          const shouldBeVisible = rawDelta >= snapBefore.limitDelta;
          if (p.visible !== shouldBeVisible) {
            p.visible = shouldBeVisible;
            if (!shouldBeVisible) {
              p.cachedVisibleSize = Math.max(p.minSize, baseSizes[snapBefore.index]);
            }
          }
        }
        if (snapAfter) {
          const p = panes[snapAfter.index];
          const shouldBeVisible = rawDelta <= snapAfter.limitDelta;
          if (p.visible !== shouldBeVisible) {
            p.visible = shouldBeVisible;
            if (!shouldBeVisible) {
              p.cachedVisibleSize = Math.max(p.minSize, baseSizes[snapAfter.index]);
            }
          }
        }

        const minDeltaUp = upIndices.reduce((acc, i) => acc + (effMin(panes[i]) - baseSizes[i]), 0);
        const maxDeltaUp = upIndices.reduce((acc, i) => acc + (effMax(panes[i]) - baseSizes[i]), 0);
        const maxDeltaDown =
          downIndices.length === 0
            ? Number.POSITIVE_INFINITY
            : downIndices.reduce((acc, i) => acc + (baseSizes[i] - effMin(panes[i])), 0);
        const minDeltaDown =
          downIndices.length === 0
            ? Number.NEGATIVE_INFINITY
            : downIndices.reduce((acc, i) => acc + (baseSizes[i] - effMax(panes[i])), 0);

        const clampedMin = Math.max(minDeltaUp, minDeltaDown, minLimit);
        const clampedMax = Math.min(maxDeltaDown, maxDeltaUp, maxLimit);
        const delta = clamp(rawDelta, clampedMin, clampedMax);

        const orderedUp = priorityOrder ? priorityOrder.filter((i) => i <= sashIndex) : upIndices;
        let remUp = delta;
        for (let i = 0; i < orderedUp.length; i++) {
          const idx = orderedUp[i];
          const p = panes[idx];
          const next = clamp(baseSizes[idx] + remUp, effMin(p), effMax(p));
          remUp -= next - baseSizes[idx];
          p.size = next;
        }

        let remDown = delta;
        for (let i = 0; i < downIndices.length; i++) {
          const idx = downIndices[i];
          const p = panes[idx];
          const next = clamp(baseSizes[idx] - remDown, effMin(p), effMax(p));
          remDown -= baseSizes[idx] - next;
          p.size = next;
        }

        return delta;
      };

      const priorityIndexes = (exclude?: number): number[] => {
        const high: number[] = [];
        const normal: number[] = [];
        const low: number[] = [];
        for (let i = panes.length - 1; i >= 0; i--) {
          if (i === exclude) continue;
          const pr = panes[i].priority;
          if (pr === "high") high.push(i);
          else if (pr === "low") low.push(i);
          else normal.push(i);
        }
        if (exclude !== undefined) low.push(exclude);
        return [...high, ...normal, ...low];
      };

      const distributeEmptySpace = (lowPriorityIndex?: number) => {
        const contentSize = panes.reduce((acc, p) => acc + p.size, 0);
        let diff = containerSize - contentSize;
        if (diff === 0 || panes.length === 0) return;

        const order = priorityIndexes(lowPriorityIndex);
        for (let i = 0; i < order.length && diff !== 0; i++) {
          const p = panes[order[i]];
          const next = clamp(p.size + diff, effMin(p), effMax(p));
          diff -= next - p.size;
          p.size = next;
        }
      };

      const applyLayout = () => {
        let offset = 0;
        const snapshot: number[] = [];
        batch(() => {
          for (let i = 0; i < panes.length; i++) {
            const p = panes[i];
            const rounded = Math.round(p.size);
            snapshot.push(rounded);
            p.wrapper.setAttribute("data-visible", p.visible ? "true" : "false");
            if (isHorizontal) {
              p.wrapper.style.left = `${offset}px`;
              p.wrapper.style.width = `${rounded}px`;
            } else {
              p.wrapper.style.top = `${offset}px`;
              p.wrapper.style.height = `${rounded}px`;
            }
            p.config.onLayout?.(rounded, offset);
            offset += rounded;

            if (i < sashes.length) {
              sashes[i].position$.set(offset);
            }
          }

          // Update sash limit cursors
          for (let i = 0; i < sashes.length; i++) {
            let canShrinkUp = false;
            let canGrowUp = false;
            for (let u = i; u >= 0; u--) {
              if (panes[u].size > effMin(panes[u]) || (panes[u].snap && panes[u].visible)) canShrinkUp = true;
              if (panes[u].size < effMax(panes[u]) || (panes[u].snap && !panes[u].visible)) canGrowUp = true;
            }
            let canShrinkDown = false;
            let canGrowDown = false;
            for (let d = i + 1; d < panes.length; d++) {
              if (panes[d].size > effMin(panes[d]) || (panes[d].snap && panes[d].visible)) canShrinkDown = true;
              if (panes[d].size < effMax(panes[d]) || (panes[d].snap && !panes[d].visible)) canGrowDown = true;
            }
            const canMoveLeftOrUp = canShrinkUp && canGrowDown;
            const canMoveRightOrDown = canGrowUp && canShrinkDown;
            let state: SashState = "enabled";
            if (!canMoveLeftOrUp && !canMoveRightOrDown) state = "disabled";
            else if (!canMoveLeftOrUp) state = "min";
            else if (!canMoveRightOrDown) state = "max";
            sashes[i].state$.set(state);
          }
        });
        sizes$.set(snapshot);
        props.onResize?.(snapshot);
      };

      const layout = (size: number) => {
        const nextSize = Math.max(0, Math.round(size));
        const prevSize = Math.max(
          containerSize,
          panes.reduce((acc, p) => acc + p.size, 0),
        );
        containerSize = nextSize;

        if (!proportions) {
          const base = panes.map((p) => p.size);
          resizeAt(
            panes.length - 1,
            nextSize - prevSize,
            base,
            undefined,
            undefined,
            undefined,
            undefined,
            priorityIndexes(),
          );
        } else {
          let totalProp = 0;
          let remaining = nextSize;
          for (let i = 0; i < panes.length; i++) {
            const prop = proportions[i];
            if (typeof prop === "number") {
              totalProp += prop;
            } else {
              panes[i].size = clamp(panes[i].size, effMin(panes[i]), effMax(panes[i]));
              remaining -= panes[i].size;
            }
          }
          for (let i = 0; i < panes.length; i++) {
            const prop = proportions[i];
            if (typeof prop === "number" && totalProp > 0) {
              panes[i].size = clamp(
                Math.round((prop * Math.max(0, remaining)) / totalProp),
                effMin(panes[i]),
                effMax(panes[i]),
              );
            }
          }
        }

        distributeEmptySpace();
        applyLayout();
      };

      const distribute = () => {
        const flexible: PaneRecord[] = [];
        let flexibleSize = 0;
        for (let i = 0; i < panes.length; i++) {
          const p = panes[i];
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
        distributeEmptySpace();
        applyLayout();
        saveProportions();
      };

      const resizePane = (index: number, size: number) => {
        if (index < 0 || index >= panes.length) return;
        const p = panes[index];
        p.size = clamp(Math.round(size), effMin(p), Math.min(effMax(p), containerSize));
        distributeEmptySpace(index);
        applyLayout();
        saveProportions();
      };

      const setPaneVisible = (index: number, visible: boolean) => {
        if (index < 0 || index >= panes.length) return;
        const p = panes[index];
        if (p.visible === visible) return;
        if (visible) {
          p.visible = true;
          p.size = clamp(p.cachedVisibleSize, p.minSize, p.maxSize);
        } else {
          p.cachedVisibleSize = p.size;
          p.visible = false;
          p.size = 0;
        }
        distributeEmptySpace(index);
        applyLayout();
        saveProportions();
      };

      const initDragState = (sashIndex: number, startCoord: number, alt: boolean) => {
        const sizes = panes.map((p) => p.size);
        let minDelta = Number.NEGATIVE_INFINITY;
        let maxDelta = Number.POSITIVE_INFINITY;
        let snapBefore: SnapLimit | undefined;
        let snapAfter: SnapLimit | undefined;

        if (alt) {
          const isLastSash = sashIndex === sashes.length - 1;
          const target = isLastSash ? panes[sashIndex] : panes[sashIndex + 1];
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
          for (let i = sashIndex + 1; i < panes.length; i++) downIndices.push(i);

          const minDeltaUp = upIndices.reduce((acc, i) => acc + (effMin(panes[i]) - sizes[i]), 0);
          const maxDeltaUp = upIndices.reduce((acc, i) => acc + (panes[i].maxSize - sizes[i]), 0);
          const maxDeltaDown = downIndices.reduce((acc, i) => acc + (sizes[i] - effMin(panes[i])), 0);
          const minDeltaDown = downIndices.reduce((acc, i) => acc + (sizes[i] - panes[i].maxSize), 0);
          const effectiveMin = Math.max(minDeltaUp, minDeltaDown);
          const effectiveMax = Math.min(maxDeltaDown, maxDeltaUp);

          const sbIdx = findFirstSnap(upIndices);
          if (sbIdx !== undefined) {
            const p = panes[sbIdx];
            const half = Math.floor(p.minSize / 2);
            snapBefore = { index: sbIdx, limitDelta: p.visible ? effectiveMin - half : effectiveMin + half };
          }

          const saIdx = findFirstSnap(downIndices);
          if (saIdx !== undefined) {
            const p = panes[saIdx];
            const half = Math.floor(p.minSize / 2);
            snapAfter = { index: saIdx, limitDelta: p.visible ? effectiveMax + half : effectiveMax - half };
          }
        }

        dragState = {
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
      };

      const sashViews: Node[] = [];
      for (let i = 0; i < Math.max(0, panes.length - 1); i++) {
        const position$ = s.use(writable(0));
        const state$ = s.use(writable<SashState>("enabled"));
        sashes.push({ position$, state$ });

        const sashIndex = i;
        const sash = Sash({
          orientation: isHorizontal ? "vertical" : "horizontal",
          position$,
          state$,
          size: sashSize,
          hoverDelay: sashHoverDelay,
          ariaLabel: `Resize pane ${i + 1}`,
          onStart: (e: SashDragEvent) => {
            for (let p = 0; p < panes.length; p++) {
              panes[p].wrapper.style.pointerEvents = "none";
            }
            const coord = isHorizontal ? e.startX : e.startY;
            initDragState(sashIndex, coord, e.altKey);

            const doc = root.ownerDocument;
            const onKeyDown = listen(doc, "keydown", (ke) => {
              const cur = dragState as DragState;
              if (ke.altKey !== cur.alt) {
                initDragState(sashIndex, cur.currentCoord, ke.altKey);
              }
            });
            const onKeyUp = listen(doc, "keyup", (ke) => {
              const cur = dragState as DragState;
              if (ke.altKey !== cur.alt) {
                initDragState(sashIndex, cur.currentCoord, ke.altKey);
              }
            });
            const stopKeys: Disposer = () => {
              onKeyDown();
              onKeyUp();
            };
            dragKeySlot.use(stopKeys);
          },
          onChange: (e: SashDragEvent) => {
            const cur = dragState as DragState;
            const current = isHorizontal ? e.currentX : e.currentY;
            cur.currentCoord = current;
            const delta = current - cur.startCoord;
            const applied = resizeAt(
              sashIndex,
              delta,
              cur.sizes,
              cur.minDelta,
              cur.maxDelta,
              cur.snapBefore,
              cur.snapAfter,
            );
            if (cur.alt && sashes.length > 1) {
              const isLastSash = sashIndex === sashes.length - 1;
              const mirrorIndex = isLastSash ? sashIndex - 1 : sashIndex + 1;
              const nextSizes = panes.map((p) => p.size);
              resizeAt(mirrorIndex, -applied, nextSizes);
            }
            distributeEmptySpace();
            applyLayout();
          },
          onEnd: () => {
            dragKeySlot.flush();
            dragState = null;
            for (let p = 0; p < panes.length; p++) {
              panes[p].wrapper.style.pointerEvents = "";
            }
            saveProportions();
          },
          onReset: () => {
            if (props.onSashReset) {
              props.onSashReset(sashIndex);
            } else {
              distribute();
            }
          },
          onStep: (stepDelta) => {
            const base = panes.map((p) => p.size);
            resizeAt(sashIndex, stepDelta, base);
            distributeEmptySpace();
            applyLayout();
            saveProportions();
          },
        });
        sashViews.push(s.h(sash));
      }

      layoutFn = layout;
      resizePaneFn = resizePane;
      setVisibleFn = setPaneVisible;
      isVisibleFn = (idx) => (idx >= 0 && idx < panes.length ? panes[idx].visible : false);
      distributeFn = distribute;

      // Perform initial distribution if initialSize > 0
      if (containerSize > 0) {
        let assigned = 0;
        let autoCount = 0;
        for (let i = 0; i < panes.length; i++) {
          if (!panes[i].visible) continue;
          if (panes[i].config.size !== undefined) {
            assigned += panes[i].size;
          } else {
            autoCount++;
          }
        }
        if (autoCount > 0) {
          const share = Math.max(0, Math.floor((containerSize - assigned) / autoCount));
          for (let i = 0; i < panes.length; i++) {
            const p = panes[i];
            if (p.visible && p.config.size === undefined) {
              p.size = clamp(share, p.minSize, p.maxSize);
            }
          }
        }
        distributeEmptySpace();
        applyLayout();
        saveProportions();
      } else {
        applyLayout();
      }

      const root = s.h(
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
                const next = Math.round(isHorizontal ? entry.contentRect.width : entry.contentRect.height);
                if (next > 0 && next !== containerSize) {
                  layout(next);
                }
              }),
            );
          },
        },
        panes.map((p) => p.wrapper),
        sashViews,
      );

      return root;
    },
    { name: "SplitView" },
  );

  return {
    el: v.el,
    sizes$: sizesSignal,
    layout: layoutFn,
    resizePane: resizePaneFn,
    setPaneVisible: setVisibleFn,
    isPaneVisible: isVisibleFn,
    distribute: distributeFn,
    dispose: v.dispose,
  };
}
