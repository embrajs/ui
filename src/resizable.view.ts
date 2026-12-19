import { type HChild, type View, viewScope } from "@embra/dom";
import { batch, derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { Sash, type SashState, type Size } from "@embra/ui/primitives";
import { clamp, cx } from "./shared";

/** Enabled resizable edges for {@link Resizable}. */
export interface ResizableEdges {
  /** Enable interactive resize sash on the top edge. */
  readonly north?: boolean;
  /** Enable interactive resize sash on the right edge. */
  readonly east?: boolean;
  /** Enable interactive resize sash on the bottom edge. */
  readonly south?: boolean;
  /** Enable interactive resize sash on the left edge. */
  readonly west?: boolean;
}

/** Resize payload emitted by {@link ResizableProps.onResize}. */
export interface ResizableChangeEvent extends Size {
  /** `false` during live pointer drag; `true` on drag end, keyboard step, or reset. */
  readonly done: boolean;
  /** Axis reset via double-click or Enter when `preferredWidth` / `preferredHeight` is configured. */
  readonly reset?: "width" | "height";
}

/** Props for {@link Resizable}. */
export interface ResizableProps {
  /** Initial width in pixels (clamped to `[minWidth, maxWidth]`). */
  readonly width: number;
  /** Initial height in pixels (clamped to `[minHeight, maxHeight]`). */
  readonly height: number;
  /** Minimum width in pixels. Defaults to `0`. */
  readonly minWidth?: number;
  /** Minimum height in pixels. Defaults to `0`. */
  readonly minHeight?: number;
  /** Maximum width in pixels. Defaults to `Infinity`. */
  readonly maxWidth?: number;
  /** Maximum height in pixels. Defaults to `Infinity`. */
  readonly maxHeight?: number;
  /** Width restored when a vertical edge sash is double-clicked or reset via Enter. */
  readonly preferredWidth?: number;
  /** Height restored when a horizontal edge sash is double-clicked or reset via Enter. */
  readonly preferredHeight?: number;
  /** Edges exposing interactive resize sashes. Defaults to `{ east: true, south: true }`. */
  readonly edges?: ResizableEdges;
  /** Interactive sash thickness in pixels. Defaults to `4`. */
  readonly sashSize?: number;
  /** Hover highlight delay for edge sashes in milliseconds. Defaults to `300`. */
  readonly sashHoverDelay?: number;
  /** Extra CSS class name(s) appended to `.embra-resizable` on the root element. */
  readonly className?: string;
  /** Callback fired on live drag frames (`done: false`) and completion/step/reset (`done: true`). */
  readonly onResize?: (event: ResizableChangeEvent) => void;
}

/** Resizable container view and controller. */
export interface Resizable extends View<HTMLDivElement> {
  /** Reactive `{ width, height }` size in pixels. */
  readonly size$: Readable<Size>;
  /** Programmatically set width and height (clamped to configured min/max bounds). */
  setSize(width: number, height: number): void;
  /** Update which edges expose active resize sashes. */
  setEdges(edges: ResizableEdges): void;
}

const ZERO$ = /* @__PURE__ */ writable(0);

interface ResizeDrag {
  readonly width_: number;
  readonly height_: number;
  dx_: number;
  dy_: number;
}

class ResizableImpl implements Resizable {
  readonly el: HTMLDivElement;
  readonly size$: Owned<Readable<Size>>;

  readonly scope_ = viewScope();
  readonly opts_: ResizableProps;
  readonly minW_: number;
  readonly minH_: number;
  readonly maxW_: number;
  readonly maxH_: number;
  readonly width$_: Owned<Writable<number>>;
  readonly height$_: Owned<Writable<number>>;
  readonly north$_: Owned<Writable<SashState>>;
  readonly east$_: Owned<Writable<SashState>>;
  readonly south$_: Owned<Writable<SashState>>;
  readonly west$_: Owned<Writable<SashState>>;
  drag_: ResizeDrag | null = null;

  constructor(props: ResizableProps, children: HChild[]) {
    const s = this.scope_;
    this.opts_ = props;
    this.minW_ = props.minWidth ?? 0;
    this.minH_ = props.minHeight ?? 0;
    this.maxW_ = props.maxWidth ?? Infinity;
    this.maxH_ = props.maxHeight ?? Infinity;

    const sashSize = props.sashSize ?? 4;
    const sashHoverDelay = props.sashHoverDelay ?? 300;
    const initialEdges = props.edges ?? { east: true, south: true };

    this.width$_ = s.use(writable(clamp(props.width, this.minW_, this.maxW_)));
    this.height$_ = s.use(writable(clamp(props.height, this.minH_, this.maxH_)));
    this.size$ = s.use(derived([this.width$_, this.height$_], (width, height) => ({ width, height })));

    this.north$_ = s.use(writable<SashState>(initialEdges.north ? "enabled" : "disabled"));
    this.east$_ = s.use(writable<SashState>(initialEdges.east ? "enabled" : "disabled"));
    this.south$_ = s.use(writable<SashState>(initialEdges.south ? "enabled" : "disabled"));
    this.west$_ = s.use(writable<SashState>(initialEdges.west ? "enabled" : "disabled"));

    const westSash = Sash({
      orientation: "vertical",
      position$: ZERO$,
      state$: this.west$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize left edge",
      onStart: this.onStart_,
      onChange: (e) => {
        (this.drag_ as ResizeDrag).dx_ = -e.deltaX;
        this.commit_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetWidth_,
      onStep: (d) => {
        const next = this.apply_(this.width$_.peek() - d, this.height$_.peek());
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    const eastSash = Sash({
      orientation: "vertical",
      position$: this.width$_,
      state$: this.east$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize right edge",
      onStart: this.onStart_,
      onChange: (e) => {
        (this.drag_ as ResizeDrag).dx_ = e.deltaX;
        this.commit_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetWidth_,
      onStep: (d) => {
        const next = this.apply_(this.width$_.peek() + d, this.height$_.peek());
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    const northSash = Sash({
      orientation: "horizontal",
      position$: ZERO$,
      state$: this.north$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize top edge",
      orthogonalStart: westSash.forwarder,
      orthogonalEnd: eastSash.forwarder,
      onStart: this.onStart_,
      onChange: (e) => {
        (this.drag_ as ResizeDrag).dy_ = -e.deltaY;
        this.commit_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetHeight_,
      onStep: (d) => {
        const next = this.apply_(this.width$_.peek(), this.height$_.peek() - d);
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    const southSash = Sash({
      orientation: "horizontal",
      position$: this.height$_,
      state$: this.south$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize bottom edge",
      orthogonalStart: westSash.forwarder,
      orthogonalEnd: eastSash.forwarder,
      onStart: this.onStart_,
      onChange: (e) => {
        (this.drag_ as ResizeDrag).dy_ = e.deltaY;
        this.commit_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetHeight_,
      onStep: (d) => {
        const next = this.apply_(this.width$_.peek(), this.height$_.peek() + d);
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    this.el = s.h(
      "div",
      {
        className: cx("embra-resizable", props.className),
        attrs: { "data-embra-resizable": "" },
        style: {
          position: "relative",
          width: derived(this.width$_, (w) => `${w}px`),
          height: derived(this.height$_, (h) => `${h}px`),
        },
      },
      children,
      s.h(westSash),
      s.h(eastSash),
      s.h(northSash),
      s.h(southSash),
    );
  }

  setSize(width: number, height: number): void {
    this.apply_(width, height);
  }

  setEdges(edges: ResizableEdges): void {
    batch(() => {
      this.north$_.set(edges.north ? "enabled" : "disabled");
      this.east$_.set(edges.east ? "enabled" : "disabled");
      this.south$_.set(edges.south ? "enabled" : "disabled");
      this.west$_.set(edges.west ? "enabled" : "disabled");
    });
  }

  dispose(): void {
    this.scope_.dispose();
  }

  apply_(w: number, h: number): Size {
    const nextW = Math.round(clamp(w, this.minW_, this.maxW_));
    const nextH = Math.round(clamp(h, this.minH_, this.maxH_));
    batch(() => {
      this.width$_.set(nextW);
      this.height$_.set(nextH);
    });
    return { width: nextW, height: nextH };
  }

  commit_(): void {
    const drag = this.drag_ as ResizeDrag;
    const next = this.apply_(drag.width_ + drag.dx_, drag.height_ + drag.dy_);
    this.opts_.onResize?.({ width: next.width, height: next.height, done: false });
  }

  readonly onStart_ = (): void => {
    if (!this.drag_) {
      this.drag_ = { width_: this.width$_.peek(), height_: this.height$_.peek(), dx_: 0, dy_: 0 };
    }
  };

  readonly onEnd_ = (): void => {
    if (this.drag_) {
      this.drag_ = null;
      this.opts_.onResize?.({ width: this.width$_.peek(), height: this.height$_.peek(), done: true });
    }
  };

  readonly resetWidth_ = (): void => {
    if (this.opts_.preferredWidth === undefined) return;
    const next = this.apply_(this.opts_.preferredWidth, this.height$_.peek());
    this.opts_.onResize?.({ width: next.width, height: next.height, done: true, reset: "width" });
  };

  readonly resetHeight_ = (): void => {
    if (this.opts_.preferredHeight === undefined) return;
    const next = this.apply_(this.width$_.peek(), this.opts_.preferredHeight);
    this.opts_.onResize?.({ width: next.width, height: next.height, done: true, reset: "height" });
  };
}

/**
 * Resizable container with configurable edge {@link Sash}es and orthogonal corner drag handles,
 * inspired by VS Code's `ResizableHTMLElement`.
 *
 * DOM attributes: `data-embra-resizable` on root `el`, plus four edge `Sash` children carrying
 * `data-embra-sash` and corner handles (`data-embra-sash-corner`).
 *
 * Optional CSS (`@layer embra-ui`): `@embra/ui/base.css` (mechanical base) or
 * `@embra/ui/styles.css` (sash highlight + tokens; pass `className: "embra-panel"` when you want
 * outer card chrome).
 */
export function Resizable(props: ResizableProps, ...children: HChild[]): Resizable {
  return new ResizableImpl(props, children);
}
