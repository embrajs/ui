import { type HChild, type View, view } from "@embra/dom";
import { batch, derived, type Readable, writable } from "@embra/reactivity";
import { Sash, type SashState, type Size } from "@embra/ui/primitives";

/** Enabled resizable edges for {@link Resizable}. */
export interface ResizableEdges {
  readonly north?: boolean;
  readonly east?: boolean;
  readonly south?: boolean;
  readonly west?: boolean;
}

/** Resize payload emitted by {@link ResizableProps.onResize}. */
export interface ResizableChangeEvent extends Size {
  readonly done: boolean;
  readonly reset?: "width" | "height";
}

/** Props for {@link Resizable}. */
export interface ResizableProps {
  readonly width: number;
  readonly height: number;
  readonly minWidth?: number;
  readonly minHeight?: number;
  readonly maxWidth?: number;
  readonly maxHeight?: number;
  readonly preferredWidth?: number;
  readonly preferredHeight?: number;
  /** Edges exposing interactive resize sashes. Defaults to `{ east: true, south: true }`. */
  readonly edges?: ResizableEdges;
  readonly sashSize?: number;
  readonly sashHoverDelay?: number;
  readonly className?: string;
  readonly onResize?: (event: ResizableChangeEvent) => void;
}

/** View and controller returned by {@link Resizable}. */
export interface ResizableView extends View<HTMLDivElement> {
  readonly size$: Readable<Size>;
  setSize(width: number, height: number): void;
  setEdges(edges: ResizableEdges): void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(v, max));
}

/**
 * Resizable container with configurable edge sashes and orthogonal corner drag handles,
 * inspired by VS Code's `ResizableHTMLElement`.
 */
export function Resizable(props: ResizableProps, ...children: HChild[]): ResizableView {
  const minW = props.minWidth ?? 0;
  const minH = props.minHeight ?? 0;
  const maxW = props.maxWidth ?? Number.POSITIVE_INFINITY;
  const maxH = props.maxHeight ?? Number.POSITIVE_INFINITY;
  const sashSize = props.sashSize ?? 4;
  const sashHoverDelay = props.sashHoverDelay ?? 300;
  const initialEdges = props.edges ?? { east: true, south: true };

  let sizeSignal!: Readable<Size>;
  let setSizeFn!: (w: number, h: number) => void;
  let setEdgesFn!: (edges: ResizableEdges) => void;

  const v = view(
    (s) => {
      const width$ = s.use(writable(clamp(props.width, minW, maxW)));
      const height$ = s.use(writable(clamp(props.height, minH, maxH)));
      const size$ = derived([width$, height$], (width, height) => ({ width, height }));
      sizeSignal = size$;

      const northState$ = s.use(writable<SashState>(initialEdges.north ? "enabled" : "disabled"));
      const eastState$ = s.use(writable<SashState>(initialEdges.east ? "enabled" : "disabled"));
      const southState$ = s.use(writable<SashState>(initialEdges.south ? "enabled" : "disabled"));
      const westState$ = s.use(writable<SashState>(initialEdges.west ? "enabled" : "disabled"));
      const zeroPos$ = s.use(writable(0));

      const applySize = (w: number, h: number): Size => {
        const nextW = Math.round(clamp(w, minW, maxW));
        const nextH = Math.round(clamp(h, minH, maxH));
        batch(() => {
          width$.set(nextW);
          height$.set(nextH);
        });
        return { width: nextW, height: nextH };
      };

      setSizeFn = (w, h) => {
        applySize(w, h);
      };

      setEdgesFn = (edges) => {
        batch(() => {
          northState$.set(edges.north ? "enabled" : "disabled");
          eastState$.set(edges.east ? "enabled" : "disabled");
          southState$.set(edges.south ? "enabled" : "disabled");
          westState$.set(edges.west ? "enabled" : "disabled");
        });
      };

      let dragBase: Size | null = null;
      let deltaX = 0;
      let deltaY = 0;

      const onStart = () => {
        if (!dragBase) {
          dragBase = { width: width$.peek(), height: height$.peek() };
          deltaX = 0;
          deltaY = 0;
        }
      };

      const onEnd = () => {
        if (dragBase) {
          dragBase = null;
          deltaX = 0;
          deltaY = 0;
          props.onResize?.({ width: width$.peek(), height: height$.peek(), done: true });
        }
      };

      const commitDrag = () => {
        const base = dragBase as Size;
        const next = applySize(base.width + deltaX, base.height + deltaY);
        props.onResize?.({ width: next.width, height: next.height, done: false });
      };

      const resetWidth = () => {
        if (props.preferredWidth === undefined) return;
        const next = applySize(props.preferredWidth, height$.peek());
        props.onResize?.({ width: next.width, height: next.height, done: true, reset: "width" });
      };

      const resetHeight = () => {
        if (props.preferredHeight === undefined) return;
        const next = applySize(width$.peek(), props.preferredHeight);
        props.onResize?.({ width: next.width, height: next.height, done: true, reset: "height" });
      };

      const westSash = Sash({
        orientation: "vertical",
        position$: zeroPos$,
        state$: westState$,
        size: sashSize,
        hoverDelay: sashHoverDelay,
        ariaLabel: "Resize left edge",
        onStart,
        onChange: (e) => {
          deltaX = -e.deltaX;
          commitDrag();
        },
        onEnd,
        onReset: resetWidth,
        onStep: (d) => {
          const next = applySize(width$.peek() - d, height$.peek());
          props.onResize?.({ width: next.width, height: next.height, done: true });
        },
      });

      const eastSash = Sash({
        orientation: "vertical",
        position$: width$,
        state$: eastState$,
        size: sashSize,
        hoverDelay: sashHoverDelay,
        ariaLabel: "Resize right edge",
        onStart,
        onChange: (e) => {
          deltaX = e.deltaX;
          commitDrag();
        },
        onEnd,
        onReset: resetWidth,
        onStep: (d) => {
          const next = applySize(width$.peek() + d, height$.peek());
          props.onResize?.({ width: next.width, height: next.height, done: true });
        },
      });

      const northSash = Sash({
        orientation: "horizontal",
        position$: zeroPos$,
        state$: northState$,
        size: sashSize,
        hoverDelay: sashHoverDelay,
        ariaLabel: "Resize top edge",
        orthogonalStart: westSash.forwarder,
        orthogonalEnd: eastSash.forwarder,
        onStart,
        onChange: (e) => {
          deltaY = -e.deltaY;
          commitDrag();
        },
        onEnd,
        onReset: resetHeight,
        onStep: (d) => {
          const next = applySize(width$.peek(), height$.peek() - d);
          props.onResize?.({ width: next.width, height: next.height, done: true });
        },
      });

      const southSash = Sash({
        orientation: "horizontal",
        position$: height$,
        state$: southState$,
        size: sashSize,
        hoverDelay: sashHoverDelay,
        ariaLabel: "Resize bottom edge",
        orthogonalStart: westSash.forwarder,
        orthogonalEnd: eastSash.forwarder,
        onStart,
        onChange: (e) => {
          deltaY = e.deltaY;
          commitDrag();
        },
        onEnd,
        onReset: resetHeight,
        onStep: (d) => {
          const next = applySize(width$.peek(), height$.peek() + d);
          props.onResize?.({ width: next.width, height: next.height, done: true });
        },
      });

      return s.h(
        "div",
        {
          className: props.className ? `embra-resizable ${props.className}` : "embra-resizable",
          attrs: { "data-embra-resizable": "" },
          style: {
            position: "relative",
            width: derived(width$, (w) => `${w}px`),
            height: derived(height$, (h) => `${h}px`),
          },
        },
        children,
        s.h(westSash),
        s.h(eastSash),
        s.h(northSash),
        s.h(southSash),
      );
    },
    { name: "Resizable" },
  );

  return {
    el: v.el,
    size$: sizeSignal,
    setSize: setSizeFn,
    setEdges: setEdgesFn,
    dispose: v.dispose,
  };
}
