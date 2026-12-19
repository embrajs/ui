# Scrolling (`ScrollArea`, `Scrollbar`, `scrollable`)

Overlay scrollbars and scroll geometry primitives that preserve native scrolling where possible and provide smooth JS scrolling when virtualized.

## `ScrollArea`

Wraps arbitrary children in a native scroll container (`overflow: auto`, `scrollbar-width: none`) with uniform overlay `Scrollbar` tracks and reactive edge-overflow state.

```ts
import { view } from "@embra/dom";
import { ScrollArea } from "@embra/ui";

const panel = view((s) =>
  s.h(
    "div",
    { style: { width: "320px", height: "240px" } },
    s.h(
      ScrollArea(
        {
          vertical: "auto", // "auto" (default) | "visible" | "hidden"
          horizontal: "hidden", // default "hidden"
          scrollbarSize: 10,
          autoHideDelay: 800,
          viewportId: "logs-viewport",
          onScroll: ({ scrollTop, scrollLeft }) => {
            // Optional passive scroll listener
          },
        },
        s.h("div", { style: { padding: "12px" } }, "Long content..."),
      ),
    ),
  ),
);
```

- **Parent sizing**: `ScrollArea.el` uses `width: 100%; height: 100%`; give its parent a constrained size (or `flex: 1; min-height: 0`).
- **Imperative API**: `scrollArea.scrollTo({ top?, left?, smooth? })`, `scrollArea.refresh()`, plus reactive `scrollArea.scrollTop$`, `scrollArea.scrollLeft$`, and `scrollArea.viewport`.
- **Optional CSS (`@layer embra-ui`)**: `@embra/ui/base.css` (WebKit scrollbar hiding + overridable thumb inset & stacking) or `@embra/ui/styles.css` (full visual system).

### DOM Attributes & Custom Edge Shadows / Fade Masks

`ScrollArea`, `VirtualList`, and `VirtualTree` do **not** render built-in scroll shadows. Instead, their root element exposes reactive `"true" | "false"` overflow attributes:

- `ScrollArea.el` (`data-embra-scroll-area`): `data-overflow-top`, `data-overflow-bottom`, `data-overflow-left`, `data-overflow-right` (inner elements: `data-embra-scroll-viewport`, `data-embra-scroll-content`).
- `VirtualList.el` / `VirtualTree.el`: `data-overflow-top`, `data-overflow-bottom`.

Style subtle edge shadows or gradient masks directly in your own CSS using pseudo-elements (zero extra DOM nodes):

```css
/* Example: top & bottom edge shadow on ScrollArea or VirtualList */
.my-scroll::before,
.my-scroll::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: 10px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 150ms ease;
  z-index: 5;
}
.my-scroll::before {
  top: 0;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.14), transparent);
}
.my-scroll::after {
  bottom: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.14), transparent);
}
.my-scroll[data-overflow-top="true"]::before,
.my-scroll[data-overflow-bottom="true"]::after {
  opacity: 1;
}
```

## Standalone `Scrollbar` Primitive (`@embra/ui/primitives`)

Build custom scroll surfaces (canvas editors, timelines, custom grids) by feeding reactive size/position signals into `Scrollbar`:

```ts
import { writable } from "@embra/reactivity";
import { Scrollbar } from "@embra/ui/primitives";

const height$ = writable(400);
const scrollHeight$ = writable(2000);
const scrollTop$ = writable(0);

const vBar = Scrollbar({
  orientation: "vertical",
  visibleSize$: height$,
  scrollSize$: scrollHeight$,
  scrollPosition$: scrollTop$,
  active$: hoveredOrScrolling$, // reveals track when visibility is "auto"
  onScrollTo: (pos, smooth) => scrollTop$.set(pos),
});
```

- **Interactions**: Pointer-capture thumb drag (`onDragStateChange`), track click page-jump (`pageJumpOnTrackClick`, default `true`), `Alt`/`Shift`+track click direct jump, optional `onWheel`.
- **DOM & ARIA**: Track sets `role="scrollbar"`, `aria-orientation`, `aria-controls`, `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`, `aria-hidden` (when not needed), `data-embra-scrollbar`, `data-orientation`, `data-needed`, `data-visible`, `data-dragging`. Thumb sets `data-embra-scrollbar-thumb`.
- **Optional CSS (`@layer embra-ui`)**: `@embra/ui/base.css` (overridable thumb inset & stacking) or `@embra/ui/styles.css` (full visual system).

## `scrollable` Store & Pure Geometry (`@embra/ui/primitives`)

- **`scrollable({ forceIntegerValues?, smoothScrollDuration?, scheduleFrame?, now? })`**: Clamped 2D scroll store exposing `state$`, `scrollTop$`, `scrollLeft$`, `setDimensions`, `setPosition(pos, { smooth?, reuseAnimation? })`, `scrollBy(delta, { smooth? })`, `getFuturePosition()`, and `hasPendingAnimation()`. Uses cubic ease-out (and two-stage leap curves for long jumps > `2.5 * viewportSize`).
- **`computeScrollbarMetrics` / `scrollPositionFromThumbDelta` / `scrollPositionFromTrackOffset` / `scrollPositionFromTrackPage`**: Pure, DOM-free scrollbar math.

## Common Mistakes

- `❌` Passing a `shadows` prop to `ScrollArea`, `VirtualList`, or `VirtualTree` -> `✅` no `shadows` prop exists; style `::before`/`::after` or CSS `mask-image` via `[data-overflow-top="true"]` / `[data-overflow-bottom="true"]`.
- `❌` Mounting `ScrollArea` inside an unconstrained flex child -> `✅` give the flex child `min-height: 0` (and `min-width: 0` for horizontal scroll) so the viewport actually overflows instead of expanding to fit content.
- `❌` Forgetting to dispose `scrollable()` -> `✅` register with `s.use(scrollable(...))` so pending `requestAnimationFrame` loops cancel on teardown.
