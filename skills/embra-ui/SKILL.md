---

name: embra-ui
description: Headless UI components and primitives for complex interfaces (@embra/ui). Use when building virtualized lists or trees, overlay scrollbars, Top Layer popovers or tooltips, resizable split-pane layouts, or accessible focus and ARIA interactions with @embra/dom and @embra/reactivity.
---

# @embra/ui

For exact TypeScript signatures, DOM attributes, and JSDoc, read `node_modules/@embra/ui/dist/{index,primitives}.d.mts`.

**Not provided** (do not invent or assume): no auto-injected CSS (`import "@embra/ui/styles.css"` is strictly opt-in), no built-in scroll edge shadows (style your own from `data-overflow-top/bottom/left/right`), no hardcoded row layout, indentation, or twistie chrome in `VirtualTree` (your `renderRow` / `templates` own row markup), no built-in form inputs/menus/modals (compose `Overlay`/`Popover` + `rovingFocus`/`focusTrap`), no React/Vue wrappers, and no `() => T` signal thunks (pass `Readable<T>` from `@embra/reactivity`).

## Entry Points

| Entry Point            | Key Exports                                                                                                                                                                                                                                                       | Role                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `@embra/ui`            | `VirtualList`, `VirtualTree`, `ScrollArea`, `SplitView`, `Resizable`, `Overlay`, `Popover`, `Tooltip`, `HoverGroup`                                                                                                                                               | High-level headless views and controllers         |
| `@embra/ui/primitives` | `rangeMap`, `templatePool`, `treeModel`, `scrollable`, `Scrollbar`, `computeScrollbarMetrics`, `computeScrollCompression`, `Sash`, `layout1d`, `layout2d`, `safeTriangle`, `ariaLive`, `focusTrap`, `rovingFocus`, `getFocusableElements`, `getDeepActiveElement` | Low-level algorithms, models, and building blocks |
| `@embra/ui/styles.css` | Optional light/dark visual skin (`:root` + `:root[data-theme="dark"]` `--embra-*` tokens & `.embra-*` classes)                                                                                                                                                    | Opt-in visual skin; JS never imports it           |

## Core Contracts

- **Ownership & disposal**: Views (`VirtualList`, `VirtualTree`, `ScrollArea`, `SplitView`, `Resizable`, `Scrollbar`, `Sash`, `ariaLive`) implement `View<HTMLDivElement>` (`{ el, dispose }`) — adopt inside `@embra/dom` with `s.h(childView)` or mount with `mount(host, childView)`. Controllers (`Overlay`, `Popover`, `Tooltip`, `HoverGroup`, `scrollable`, `treeModel`, `templatePool`, `rovingFocus`) implement `IDisposable` — register via `s.use(ctrl)`.
- **Headless geometry + semantic `data-*` state**: Functional layout (`position`, `transform`, `overflow`, `scrollbar-width: none`) is set inline so every component works unstyled. Visual state is exposed via `data-*` attributes (`data-overflow-*`, `data-side`, `data-focused`, `data-selected`, `data-depth`, `data-dragging`, etc.) and `--embra-*` CSS variables.
- **Zero cost while idle or unread**: `Overlay`, `Popover`, and `Tooltip` allocate zero DOM nodes, observers, or `window` listeners while closed. `VirtualTree`'s `activeDepth$` and `stickyNodes$` are lazy derived signals with zero runtime cost when unread.
- **Top Layer & Shadow DOM ready**: Floating surfaces mount via native `popover="manual"` into the anchor's `ShadowRoot` or `document.body` by default; outside-click and active-element tracking work across open and closed shadow boundaries.

## Detailed Guides (Read Only What Applies)

- **[Virtualization (`VirtualList`, `VirtualTree`, `rangeMap`, `templatePool`, `treeModel`)](references/virtualization.md)** — Pooled row rendering, fixed/variable heights, >1M compressed scroll, multi-template heterogeneous rows, tree filtering/focus/sticky headers/active indent guides, and DOM `data-*` / ARIA contracts.
- **[Scrolling (`ScrollArea`, `Scrollbar`, `scrollable`, `computeScrollbarMetrics`)](references/scrolling.md)** — Native scroll container with overlay thumbs, `data-overflow-*` custom edge shadow/fade-mask recipes, programmatic `Scrollable` smooth scrolling, and standalone `Scrollbar` wiring.
- **[Overlays (`Overlay`, `Popover`, `Tooltip`, `HoverGroup`, `layout2d`, `safeTriangle`)](references/overlays.md)** — Top Layer lifecycle, reactive anchor/placement props, `data-side`/`data-align`/`data-flipped` & `--embra-arrow-offset`/`--embra-overlay-max-*` styling, warm hover groups, and ShadowRoot hosts.
- **[Workbench Layout (`SplitView`, `Resizable`, `Sash`)](references/workbench.md)** — Multi-pane min/max/priority/proportional/snap/Alt-symmetric splits, 4-edge resizable containers, and orthogonal corner-drag `Sash` handles.
- **[Accessibility & Styling (`ariaLive`, `focusTrap`, `rovingFocus`, `styles.css`)](references/a11y.md)** — Dual-channel screen-reader announcements, modal focus trapping, roving `tabIndex`, and optional `@embra/ui/styles.css` tokens & unstyled integration.
