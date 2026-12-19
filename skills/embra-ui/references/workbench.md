# Workbench Layout (`SplitView`, `Resizable`, `Sash`)

VS Code-inspired resizable split layouts, multi-edge resizable containers, and divider handles.

## `SplitView`

Multi-pane horizontal or vertical layout container with min/max bounds, absorption priority, proportional resize, snap-to-collapse, Alt-key symmetric resize, and keyboard/double-click sash control.

```ts
import { view } from "@embra/dom";
import { SplitView } from "@embra/ui";

const workbench = view((s) =>
  s.h(
    "div",
    { style: { width: "100%", height: "100vh" } },
    s.h(
      SplitView({
        orientation: "horizontal", // "horizontal" (default) | "vertical"
        proportionalLayout: true, // scale proportional panes on container resize
        panes: [
          {
            view: sidebarView, // adopted & disposed automatically
            size: 240,
            minSize: 160,
            maxSize: 420,
            snap: true, // drag past half minSize to collapse/restore
            proportional: false, // keep fixed width when window resizes
          },
          {
            view: editorView,
            minSize: 200,
            priority: "high", // absorbs leftover space first when proportionalLayout is false
          },
          {
            el: inspectorEl, // existing DOM node (owned by caller)
            size: 280,
            minSize: 180,
            visible: false, // start collapsed; toggle via split.setPaneVisible(2, true)
          },
        ],
        onResize: (sizes) => console.log("pane sizes:", sizes),
      }),
    ),
  ),
);
```

- **Imperative methods & state**: `split.sizes$` (`Readable<readonly number[]>`), `split.layout(containerSize)`, `split.resizePane(index, size)`, `split.setPaneVisible(index, visible)`, `split.isPaneVisible(index)`, `split.distribute()`.
- **Sash interactions**: Drag to resize (`Alt` held mid-drag mirrors symmetrically across adjacent sashes in 3+ pane layouts); double-click or press `Enter` on a focused sash triggers `onSashReset(sashIndex)` (defaults to `distribute()`); arrow keys step by `20px` (`Shift` = `100px`).
- **Automatic size tracking**: Observes container size via `ResizeObserver` (`trackSize`). Pass `initialSize` for immediate first-frame layout (e.g. SSR/jsdom).
- **DOM attributes**: Root `el` sets `data-embra-split-view` and `data-orientation` (`"horizontal" | "vertical"`). Each pane wrapper sets `data-embra-split-pane` and `data-visible` (`"true" | "false"`).
- **Optional CSS (`@layer embra-ui`)**: `@embra/ui/base.css` (mechanical base) or `@embra/ui/styles.css` (frameless pane dividers & sash highlight; wrap in `.embra-panel` when outer card chrome is desired).

## `Resizable`

Single container with up to four interactive edge sashes (`north`, `east`, `south`, `west`) and automatic orthogonal corner-drag handles (dragging a corner resizes width and height simultaneously).

```ts
import { Resizable } from "@embra/ui";

const box = Resizable(
  {
    width: 360,
    height: 240,
    minWidth: 180,
    minHeight: 120,
    maxWidth: 720,
    preferredWidth: 360, // restored on double-click / Enter on vertical edge sash
    preferredHeight: 240,
    edges: { east: true, south: true }, // default
    onResize: ({ width, height, done, reset }) => {
      if (done) console.log("final:", width, height, reset);
    },
  },
  contentNode,
);
// Reactive: box.size$ ({ width, height })
// Methods: box.setSize(w, h), box.setEdges({ north, east, south, west })
```

- **DOM attributes**: Root `el` sets `data-embra-resizable`, containing four edge `Sash` elements (`north`/`south` forward corners to `west`/`east`).
- **Optional CSS (`@layer embra-ui`)**: `@embra/ui/base.css` (mechanical base) or `@embra/ui/styles.css` (sash highlight + tokens; pass `className: "embra-panel"` when outer card chrome is desired).

## `Sash` Primitive (`@embra/ui/primitives`)

Standalone divider handle with pointer-capture drag, configurable hover delay (`hoverDelay`, default `300` ms), limit-aware cursors (`"enabled" | "disabled" | "min" | "max"`), keyboard steps, and corner forwarding (`forwarder` passed to `orthogonalStart` / `orthogonalEnd`).

- **DOM & ARIA**: Root `el` sets `role="separator"`, `aria-orientation`, `aria-label`, `aria-disabled` (when `"disabled"`), `data-embra-sash`, `data-orientation` (`"vertical" | "horizontal"`), `data-state` (`"enabled" | "disabled" | "min" | "max"`), `data-hover`, `data-dragging` (`"true" | "false"`). Attached corner zones set `data-embra-sash-corner="start" | "end"`.
- **Optional CSS (`@layer embra-ui`)**: `@embra/ui/base.css` (baseline stacking) or `@embra/ui/styles.css` (hover/drag accent divider).

## Common Mistakes

- `❌` Passing a `@embra/dom` `View` to `SplitPaneConfig.el` -> `✅` pass `View`s to `pane.view` so `SplitView` adopts and disposes them cleanly; use `pane.el` only for raw `Node`s owned externally.
- `❌` Nesting `SplitView` inside a container with `height: auto` -> `✅` `SplitView.el` uses `position: relative; width: 100%; height: 100%` with `position: absolute` panes, so its parent must have a concrete size.
- `❌` Expecting `Sash` orientation to match `SplitView` orientation -> `✅` a `"horizontal"` `SplitView` (left-to-right panes) uses `"vertical"` sashes (vertical divider lines), and vice versa.
