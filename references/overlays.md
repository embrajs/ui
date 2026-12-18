# Overlays (`Overlay`, `Popover`, `Tooltip`, `HoverGroup`)

Top Layer (`popover="manual"`) floating surfaces with collision-aware 2D positioning, lazy lifecycle, and Shadow DOM support.

## `Overlay` (Controlled Surface)

Mounts its surface **only while `open$` is `true`** — zero DOM nodes, observers, or global listeners while closed. `side`, `align`, `offset`, `padding`, `flip`, and `shift` each accept either a static value or a reactive `Readable<T>`.

```ts
import { view } from "@embra/dom";
import { writable } from "@embra/reactivity";
import { Overlay } from "@embra/ui";

const open$ = writable(false);

const triggerView = view((s) => {
  const btn = s.h(
    "button",
    {
      type: "button",
      on: { click: () => open$.set(!open$.peek()) },
    },
    "Open menu",
  );

  s.use(
    Overlay({
      anchor: btn, // HTMLElement | Readable<Rect | null> | () => Rect | null
      open$,
      side: "bottom",
      align: "start",
      offset: 6,
      padding: 8,
      role: "menu",
      trapFocus: false,
      restoreFocus: true,
      onClose: () => open$.set(false), // "escape" | "outside-click"
      render: (openScope) => openScope.h("div", "Menu content"),
    }),
  );

  return btn;
});
```

- **Virtual anchors (e.g. context menu at pointer)**: Pass a `Readable<Rect | null>` (auto-reactive) or `() => Rect | null` callback as `anchor` (`{ top, left, width: 0, height: 0 }`).
- **Auto-repositioning**: Tracks surface size, element anchor size, window `resize`, and capturing `scroll` across light DOM and ancestor `ShadowRoot`s. Call `overlay.reposition()` only if an element anchor shifts via layout without scroll/resize.
- **ShadowRoot hosting**: Defaults to `anchor`'s `ShadowRoot` when inside shadow DOM, or `document.body` otherwise. Override via `host`. Outside-click detection handles both open and closed shadow roots.

### `Overlay` Surface Attributes & CSS Variables

While open, `overlay.el` (`.embra-overlay`) exposes:

- Attributes: `popover="manual"`, `data-embra-overlay`, `data-state="open"`, `data-side` (`"top" | "bottom" | "left" | "right"`), `data-align` (`"start" | "center" | "end"`), `data-flipped` (`"true" | "false"`).
- CSS custom properties: `--embra-overlay-max-width`, `--embra-overlay-max-height` (available viewport space on the resolved side, useful for scrollable popovers), and `--embra-arrow-offset` (distance from surface cross-axis start edge to anchor center).

## `Popover` (Trigger-Bound Controller)

Wraps `Overlay` with internal `open$`, click toggle (`toggleOnClick`, default `true`), default `role="dialog"`, and automatic `aria-controls` / `aria-expanded` synchronization on `trigger`:

```ts
import { Popover } from "@embra/ui";

const pop = Popover({
  trigger: buttonEl,
  side: "bottom",
  align: "end",
  trapFocus: true,
  restoreFocus: true,
  onOpenChange: (open) => console.log("open:", open),
  render: (s) => s.h("div", "Popover panel"),
});
// Methods: pop.open(), pop.close(), pop.toggle(), pop.dispose()
// Reactive: pop.open$, pop.overlay.placement$
```

## `Tooltip` & `HoverGroup`

Attaches a `role="tooltip"` Top Layer surface to any `HTMLElement` with hover/focus delays, automatic `aria-describedby` management, and Escape/blur dismissal.

```ts
import { view } from "@embra/dom";
import { HoverGroup, Tooltip } from "@embra/ui";

const toolbar = view((s) => {
  const group = s.use(HoverGroup({ openDelay: 400, closeDelay: 120, warmupTimeout: 300 }));

  const makeBtn = (label: string, tip: string) =>
    s.h(
      "button",
      {
        type: "button",
        setup: (el, owner) => {
          owner.use(Tooltip(el, { content: tip, group, side: "top", showArrow: true }));
        },
      },
      label,
    );

  return s.h("div", makeBtn("Bold", "Bold (Cmd+B)"), makeBtn("Italic", "Italic (Cmd+I)"));
});
```

- **Shorthand**: `Tooltip(el, "Save")` or `Tooltip(el, label$)` works directly for plain/reactive text; pass `content: (s) => MountTarget` for rich views.
- **Interactive hover cards**: Set `interactive: true` to enable pointer events on the tooltip surface and a `safeTriangle` diagonal pointer corridor so moving diagonally from trigger into the card does not close it.
- **DOM attributes**: Surface inherits all `Overlay` attributes + `.embra-tooltip`, with inner `data-embra-tooltip-body` and optional `data-embra-tooltip-arrow` (positioned via `--embra-arrow-offset` in `@embra/ui/styles.css`).

## Positioning Primitives (`@embra/ui/primitives`)

- **`layout2d(viewport, view, anchor, options?)`**: Pure 2D collision placement returning `{ top, left, side, align, flipped, maxWidth, maxHeight, arrowOffset }`.
- **`layout1d(viewportSize, viewSize, anchor)`**: Pure 1D avoid/align placement returning `{ position, result: "ok" | "flipped" | "overlap" }`.
- **`safeTriangle(originX, originY, targetRect, slop?)` / `isPointInTriangle`**: Pure geometric hover corridor test.

## Common Mistakes

- `❌` Expecting `Overlay` to close itself on Escape/outside-click without `onClose` -> `✅` `Overlay` is controlled by `open$`; always set `onClose: () => open$.set(false)` (or use `Popover` for uncontrolled state).
- `❌` Mounting `Overlay` / `Popover` / `Tooltip` via `s.h(...)` -> `✅` they are `IDisposable` controllers, not `View`s — register them with `s.use(...)` (e.g. inside `setup: (node, s) => s.use(Tooltip(node, ...))`).
- `❌` Putting rich interactive links/buttons inside a default `Tooltip` -> `✅` set `interactive: true` (default `Tooltip` sets `pointer-events: none` and closes on target pointerdown/leave).
- `❌` Manually z-indexing overlays to escape `overflow: hidden` ancestors -> `✅` Top Layer `popover="manual"` already escapes stacking contexts and overflow clipping automatically.
