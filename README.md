<div align="center">

<img width="128" src="https://raw.githubusercontent.com/embrajs/ui/main/assets/logo.svg" alt="@embra/ui">

# @embra/ui

Foundational components and primitives for complex interfaces, built for AI agents.

[![Docs](https://img.shields.io/badge/Docs-read-%23fdf9f5)](https://embrajs.github.io/ui)
[![Embra Stages](https://raw.githubusercontent.com/embrajs/stage/main/assets/badge.svg)](https://embrajs.github.io/ui/stages/)
[![Build Status](https://github.com/embrajs/ui/actions/workflows/build.yml/badge.svg)](https://github.com/embrajs/ui/actions/workflows/build.yml)
[![npm-version](https://img.shields.io/npm/v/@embra/ui.svg)](https://www.npmjs.com/package/@embra/ui)
[![Coverage Status](https://embrajs.github.io/ui/coverage-badges/@embra/ui.svg)](https://embrajs.github.io/ui/coverage/)

</div>

## Features

- **Engineered for dense, high-scale interfaces**: Delivers desktop-grade virtualization, workbench layouts, and floating layers that stay smooth across huge datasets and complex workspaces.
- **Headless by default**: Ships only functional geometry and semantic state attributes so any CSS setup can style components freely, with an optional stylesheet when you want ready-made light and dark themes.
- **Native platform mechanics first**: Relies on real browser scrolling, Top Layer positioning, Shadow DOM boundaries, and WAI-ARIA keyboard semantics rather than fighting the platform.
- **Composable across two layers**: Drop in high-level views directly or import the lower-level data models, layout math, and focus primitives to build custom interactions.
- **Deterministic lifecycle with zero idle cost**: Closed overlays allocate no DOM nodes or global listeners, and every view and controller tears down cleanly with its owning scope.

## Install

```sh
npm add @embra/ui @embra/dom @embra/reactivity @embra/disposable
```

| Entry Point            | Exports                                                                                                                                                                                                                                                           | Role                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `@embra/ui`            | `VirtualList`, `VirtualTree`, `ScrollArea`, `SplitView`, `Resizable`, `Overlay`, `Popover`, `Tooltip`, `HoverGroup`                                                                                                                                               | High-level headless views and controllers                           |
| `@embra/ui/primitives` | `rangeMap`, `templatePool`, `treeModel`, `scrollable`, `Scrollbar`, `computeScrollbarMetrics`, `computeScrollCompression`, `Sash`, `layout1d`, `layout2d`, `safeTriangle`, `ariaLive`, `focusTrap`, `rovingFocus`, `getFocusableElements`, `getDeepActiveElement` | Low-level data structures, layout math, and accessibility utilities |
| `@embra/ui/styles.css` | Optional light/dark visual skin (`:root` + `:root[data-theme="dark"]` `--embra-*` tokens and `.embra-*` classes)                                                                                                                                                  | Opt-in stylesheet; never imported by JS                             |

### For AI Agents

- Install the Agent Skill (with on-demand grouped guides under `references/`):

  ```sh
  npx skills add embrajs/ui
  ```

- Or read the plain-text index [llms.txt](https://embrajs.github.io/ui/llms.txt) (also bundled at `node_modules/@embra/ui/llms.txt`, linking into `skills/embra-ui/references/`).

## Components

### Virtualization (`VirtualList` / `VirtualTree`)

`VirtualList` renders only visible rows using a pooled template cache, switching automatically from native 1:1 scrolling to compressed virtual scrolling beyond `maxPhysicalHeight` (`1_000_000` px default) to support millions of rows. `renderRow(s, ctx)` runs once per pooled slot and binds reactively to `ctx.item$`, `ctx.index$`, `ctx.focused$`, and `ctx.selected$`:

```ts
import { mount } from "@embra/dom";
import { derived, writable } from "@embra/reactivity";
import { VirtualList } from "@embra/ui";

const items$ = writable(Array.from({ length: 100_000 }, (_, i) => ({ id: i, label: `Item ${i + 1}` })));

const list = VirtualList({
  items$,
  itemHeight: 28,
  getKey: (item) => item.id,
  selectionMode: "multiple",
  ariaLabel: "Items",
  onActivate: (item) => console.log("open", item.id),
  renderRow: (s, { item$, index$ }) =>
    s.h(
      "div",
      { style: { display: "flex", gap: "8px", width: "100%" } },
      s.h(
        "span",
        derived(index$, (i) => `${i + 1}.`),
      ),
      s.h(
        "span",
        derived(item$, (item) => item.label),
      ),
    ),
});

const unmount = mount(container, list);
```

`VirtualTree` composes `treeModel` and `VirtualList` with WAI-ARIA `role="tree"` / `role="treeitem"` semantics, VS Code-style keyboard navigation (`ArrowRight`/`ArrowLeft` with `Alt` recursive toggle, `Space`, `*`), recursive filtering, multi-template `templates` + `getTemplateId`, and lazy `activeDepth$` / `stickyNodes$` signals—without imposing any row layout or visual chrome.

### Scrolling (`ScrollArea`)

`ScrollArea` wraps native scrolling (`overflow: auto`, `scrollbar-width: none`) with uniform overlay `Scrollbar` thumbs while keeping native trackpad inertia, touch scrolling, and zoom intact:

```ts
import { view } from "@embra/dom";
import { ScrollArea } from "@embra/ui";

const Panel = () =>
  view((s) =>
    s.h(
      "div",
      { style: { width: "320px", height: "240px" } },
      s.h(
        ScrollArea(
          { vertical: "auto", horizontal: "hidden" },
          s.h("div", { style: { padding: "12px" } }, "Scrollable content"),
        ),
      ),
    ),
  );
```

`ScrollArea` (`data-overflow-top/bottom/left/right`) and `VirtualList` / `VirtualTree` (`data-overflow-top/bottom`) expose reactive `"true" | "false"` overflow attributes on their root element so you can style custom edge shadows or fade masks purely in CSS.

### Overlays (`Overlay` / `Popover` / `Tooltip` / `HoverGroup`)

Floating surfaces mount into the native Top Layer (`popover="manual"`) only while open, with collision-aware flip/shift positioning, Shadow DOM support, and reactive `data-side`, `data-align`, `data-flipped`, `--embra-arrow-offset`, and `--embra-overlay-max-{width,height}` state:

```ts
import { view } from "@embra/dom";
import { HoverGroup, Popover, Tooltip } from "@embra/ui";

const Toolbar = () =>
  view((s) => {
    const group = s.use(HoverGroup({ openDelay: 400, closeDelay: 120, warmupTimeout: 300 }));

    const saveBtn = s.h(
      "button",
      {
        type: "button",
        setup: (el, owner) => {
          owner.use(Tooltip(el, { content: "Save (Cmd+S)", group, side: "bottom" }));
        },
      },
      "Save",
    );

    const moreBtn = s.h(
      "button",
      {
        type: "button",
        setup: (el, owner) => {
          owner.use(
            Popover({
              trigger: el,
              side: "bottom",
              align: "end",
              render: (openScope) => openScope.h("div", "Popover actions"),
            }),
          );
        },
      },
      "More",
    );

    return s.h("div", { style: { display: "flex", gap: "8px" } }, saveBtn, moreBtn);
  });
```

Use `Overlay` directly for controlled `open$` state or virtual `Rect` anchors (such as pointer-anchored context menus), and set `interactive: true` on `Tooltip` to enable a `safeTriangle` diagonal pointer corridor for hover cards.

### Workbench Layout (`SplitView` / `Resizable`)

`SplitView` arranges horizontal or vertical panes with min/max bounds, absorption priorities, proportional container resizing, snap-to-collapse, Alt-key symmetric dragging, and keyboard-accessible sashes:

```ts
import { SplitView } from "@embra/ui";

const split = SplitView({
  orientation: "horizontal",
  panes: [
    { view: sidebarView, size: 240, minSize: 160, maxSize: 420, snap: true, proportional: false },
    { view: editorView, minSize: 200, priority: "high" },
    { el: inspectorEl, size: 280, minSize: 180, visible: false },
  ],
});
```

`Resizable` provides a single container with configurable `north` / `east` / `south` / `west` edge sashes and automatic orthogonal corner drag handles.

## Primitives (`@embra/ui/primitives`)

| Domain             | Exports                                                                                                       | Purpose                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Virtualization** | `rangeMap`, `templatePool`, `treeModel`, `computeScrollCompression`, `logicalToPhysical`, `physicalToLogical` | `O(1)`/`O(log N)` offset maps, DOM pooling, tree projection, >1M scaling |
| **Scrolling**      | `scrollable`, `Scrollbar`, `computeScrollbarMetrics`, `scrollPositionFrom*`                                   | Smooth scroll store, overlay scrollbar view, pure thumb/track math       |
| **Positioning**    | `layout1d`, `layout2d`, `safeTriangle`, `isPointInTriangle`                                                   | 1D/2D collision placement and diagonal hover corridors                   |
| **Resize Handles** | `Sash`                                                                                                        | Divider handle with pointer capture, hover delay, keyboard, & corners    |
| **Accessibility**  | `ariaLive`, `focusTrap`, `rovingFocus`, `getFocusableElements`, `getDeepActiveElement`                        | Dual-channel live announcements, modal focus trapping, roving focus      |

## Styling (`@embra/ui/styles.css`)

All components work without importing CSS. To opt into the default visual skin (Radix Pure Gray 12-Step + `#fb4a1b` Ember accent):

```ts
import "@embra/ui/styles.css";
```

Switch to dark mode via `<html data-theme="dark">`, or override any `--embra-*` custom property on `:root` or a scoped wrapper. When bringing your own CSS or utility framework, skip `styles.css` and style `.embra-*` classes or semantic `data-*` attributes directly.

## Design Contracts

- **Explicit ownership (`View` vs `IDisposable`)**: Views (`VirtualList`, `VirtualTree`, `ScrollArea`, `SplitView`, `Resizable`, `Scrollbar`, `Sash`, `ariaLive`) implement `View<HTMLDivElement>`—adopt them with `s.h(child)` or `mount(host, child)`. Controllers (`Overlay`, `Popover`, `Tooltip`, `HoverGroup`, `scrollable`, `treeModel`, `templatePool`, `rovingFocus`) implement `IDisposable`—register them with `s.use(ctrl)`.
- **Explicit signals only**: Reactive props accept `Readable<T>` from `@embra/reactivity` (never `() => T` thunks or `Proxy` wrappers).
- **Zero hidden behavior**: Every exported option, method, signal, DOM `data-*` state attribute, ARIA attribute, and `--embra-*` CSS variable is documented in the generated `.d.mts` declarations.
- **Constrained parent sizing**: Layout containers (`VirtualList`, `VirtualTree`, `ScrollArea`, `SplitView`) fill `100%` of their parent; ensure the parent has a concrete height/width (or `flex: 1; min-height: 0`).

## Documentation

- **API Reference**: [embrajs.github.io/ui](https://embrajs.github.io/ui)
- **Interactive Stages**: [embrajs.github.io/ui/stages/](https://embrajs.github.io/ui/stages/)
- **LLM Reference**: [embrajs.github.io/ui/llms.txt](https://embrajs.github.io/ui/llms.txt)

## License

MIT @ [embrajs](https://github.com/embrajs)
