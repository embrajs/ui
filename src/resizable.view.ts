import { type HChild, type View, viewScope } from "@embra/dom";
import { batch, derived, type Owned, type Readable, type Writable, writable } from "@embra/reactivity";
import { Sash, type SashState, type Size } from "@embra/ui/primitives";
import { clamp } from "./shared";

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

/** Resizable container view and controller. */
export interface Resizable extends View<HTMLDivElement> {
  readonly size$: Readable<Size>;
  setSize(width: number, height: number): void;
  setEdges(edges: ResizableEdges): void;
}

const ZERO$ = /* @__PURE__ */ writable(0);

class ResizableImpl implements Resizable {
  readonly el: HTMLDivElement;
  readonly size$: Owned<Readable<Size>>;

  readonly scope_ = viewScope({ name: "Resizable" });
  readonly props_: ResizableProps;
  readonly minW_: number;
  readonly minH_: number;
  readonly maxW_: number;
  readonly maxH_: number;
  readonly width$_: Owned<Writable<number>>;
  readonly height$_: Owned<Writable<number>>;
  readonly northState$_: Owned<Writable<SashState>>;
  readonly eastState$_: Owned<Writable<SashState>>;
  readonly southState$_: Owned<Writable<SashState>>;
  readonly westState$_: Owned<Writable<SashState>>;
  dragBase_: Size | null = null;
  deltaX_ = 0;
  deltaY_ = 0;

  constructor(props: ResizableProps, children: HChild[]) {
    const s = this.scope_;
    this.props_ = props;
    this.minW_ = props.minWidth ?? 0;
    this.minH_ = props.minHeight ?? 0;
    this.maxW_ = props.maxWidth ?? Number.POSITIVE_INFINITY;
    this.maxH_ = props.maxHeight ?? Number.POSITIVE_INFINITY;

    const sashSize = props.sashSize ?? 4;
    const sashHoverDelay = props.sashHoverDelay ?? 300;
    const initialEdges = props.edges ?? { east: true, south: true };

    this.width$_ = s.use(writable(clamp(props.width, this.minW_, this.maxW_)));
    this.height$_ = s.use(writable(clamp(props.height, this.minH_, this.maxH_)));
    this.size$ = s.use(derived([this.width$_, this.height$_], (width, height) => ({ width, height })));

    this.northState$_ = s.use(writable<SashState>(initialEdges.north ? "enabled" : "disabled"));
    this.eastState$_ = s.use(writable<SashState>(initialEdges.east ? "enabled" : "disabled"));
    this.southState$_ = s.use(writable<SashState>(initialEdges.south ? "enabled" : "disabled"));
    this.westState$_ = s.use(writable<SashState>(initialEdges.west ? "enabled" : "disabled"));

    const westSash = Sash({
      orientation: "vertical",
      position$: ZERO$,
      state$: this.westState$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize left edge",
      onStart: this.onStart_,
      onChange: (e) => {
        this.deltaX_ = -e.deltaX;
        this.commitDrag_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetWidth_,
      onStep: (d) => {
        const next = this.applySize_(this.width$_.peek() - d, this.height$_.peek());
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    const eastSash = Sash({
      orientation: "vertical",
      position$: this.width$_,
      state$: this.eastState$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize right edge",
      onStart: this.onStart_,
      onChange: (e) => {
        this.deltaX_ = e.deltaX;
        this.commitDrag_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetWidth_,
      onStep: (d) => {
        const next = this.applySize_(this.width$_.peek() + d, this.height$_.peek());
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    const northSash = Sash({
      orientation: "horizontal",
      position$: ZERO$,
      state$: this.northState$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize top edge",
      orthogonalStart: westSash.forwarder,
      orthogonalEnd: eastSash.forwarder,
      onStart: this.onStart_,
      onChange: (e) => {
        this.deltaY_ = -e.deltaY;
        this.commitDrag_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetHeight_,
      onStep: (d) => {
        const next = this.applySize_(this.width$_.peek(), this.height$_.peek() - d);
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    const southSash = Sash({
      orientation: "horizontal",
      position$: this.height$_,
      state$: this.southState$_,
      size: sashSize,
      hoverDelay: sashHoverDelay,
      ariaLabel: "Resize bottom edge",
      orthogonalStart: westSash.forwarder,
      orthogonalEnd: eastSash.forwarder,
      onStart: this.onStart_,
      onChange: (e) => {
        this.deltaY_ = e.deltaY;
        this.commitDrag_();
      },
      onEnd: this.onEnd_,
      onReset: this.resetHeight_,
      onStep: (d) => {
        const next = this.applySize_(this.width$_.peek(), this.height$_.peek() + d);
        props.onResize?.({ width: next.width, height: next.height, done: true });
      },
    });

    this.el = s.h(
      "div",
      {
        className: props.className ? `embra-resizable ${props.className}` : "embra-resizable",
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
    this.applySize_(width, height);
  }

  setEdges(edges: ResizableEdges): void {
    batch(() => {
      this.northState$_.set(edges.north ? "enabled" : "disabled");
      this.eastState$_.set(edges.east ? "enabled" : "disabled");
      this.southState$_.set(edges.south ? "enabled" : "disabled");
      this.westState$_.set(edges.west ? "enabled" : "disabled");
    });
  }

  dispose(): void {
    this.scope_.dispose();
  }

  applySize_(w: number, h: number): Size {
    const nextW = Math.round(clamp(w, this.minW_, this.maxW_));
    const nextH = Math.round(clamp(h, this.minH_, this.maxH_));
    batch(() => {
      this.width$_.set(nextW);
      this.height$_.set(nextH);
    });
    return { width: nextW, height: nextH };
  }

  commitDrag_(): void {
    const base = this.dragBase_ as Size;
    const next = this.applySize_(base.width + this.deltaX_, base.height + this.deltaY_);
    this.props_.onResize?.({ width: next.width, height: next.height, done: false });
  }

  readonly onStart_ = (): void => {
    if (!this.dragBase_) {
      this.dragBase_ = { width: this.width$_.peek(), height: this.height$_.peek() };
      this.deltaX_ = 0;
      this.deltaY_ = 0;
    }
  };

  readonly onEnd_ = (): void => {
    if (this.dragBase_) {
      this.dragBase_ = null;
      this.deltaX_ = 0;
      this.deltaY_ = 0;
      this.props_.onResize?.({ width: this.width$_.peek(), height: this.height$_.peek(), done: true });
    }
  };

  readonly resetWidth_ = (): void => {
    if (this.props_.preferredWidth === undefined) return;
    const next = this.applySize_(this.props_.preferredWidth, this.height$_.peek());
    this.props_.onResize?.({ width: next.width, height: next.height, done: true, reset: "width" });
  };

  readonly resetHeight_ = (): void => {
    if (this.props_.preferredHeight === undefined) return;
    const next = this.applySize_(this.width$_.peek(), this.props_.preferredHeight);
    this.props_.onResize?.({ width: next.width, height: next.height, done: true, reset: "height" });
  };
}

/**
 * Resizable container with configurable edge sashes and orthogonal corner drag handles,
 * inspired by VS Code's `ResizableHTMLElement`.
 */
export function Resizable(props: ResizableProps, ...children: HChild[]): Resizable {
  return new ResizableImpl(props, children);
}
