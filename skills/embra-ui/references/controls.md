# Controls, Tokens & Styling (`@embra/ui/base.css`, `@embra/ui/styles.css`)

Opt-in CSS architecture built in `@layer embra-ui`: choose between zero-CSS headless mode, the mechanical `base.css` layer for custom design systems, or the full `styles.css` visual system with 9 native HTML semantic controls.

## Choosing Your CSS Layer

| Mode                         | Import                          | What you get                                                                                                                                                                             | When to use                                                                                |
| ---------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Full visual system**       | `import "@embra/ui/styles.css"` | Inlined `base.css` + closed `--embra-*` `light-dark()` tokens + frameless engine part styles + 9 native HTML semantic controls (`.embra-*`)                                              | Coherent applications, tools, dashboards, and AI-authored UIs needing a clean system       |
| **Mechanical base only**     | `import "@embra/ui/base.css"`   | Zero aesthetic opinion: `[popover]`/`<dialog>` UA resets, `[hidden]` guard, WebKit scrollbar hiding, overridable `z-index` & thumb inset, theme-inheriting 4-side Tooltip arrow geometry | Custom design systems, brand skins, or Shadow DOM hosts bringing their own colors/controls |
| **Pure headless (zero CSS)** | _(none)_                        | Inline functional geometry + semantic `data-*` attributes + runtime `--embra-*` vars                                                                                                     | Full custom styling from scratch                                                           |

## 9 Native HTML Semantic Controls (`@embra/ui/styles.css`)

Write **native HTML** with one `.embra-*` class and closed `data-variant`, `data-size`, `data-tone` attributes — zero JS wrapper overhead, native keyboard/form/screen-reader semantics, and zero class-name collision.

| Control      | Element(s)                                 | `data-variant`                                | `data-size`                | `data-tone`                             | Extra attributes / patterns                                                                            |
| ------------ | ------------------------------------------ | --------------------------------------------- | -------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Button**   | `<button>`, `<a>`                          | `outline` (default), `solid`, `soft`, `ghost` | `sm`, `md` (default), `lg` | `neutral` (default), `accent`, `danger` | `data-icon` for square icon-only buttons; `disabled` / `aria-disabled="true"`                          |
| **Input**    | `<input>`, `<textarea>`, `<label>` wrapper | —                                             | `sm`, `md` (default), `lg` | `danger` (or `aria-invalid="true"`)     | Wrap `<label class="embra-input"><svg/> <input/></label>` for leading/trailing icons (`:focus-within`) |
| **Select**   | `<select>`                                 | —                                             | `sm`, `md` (default), `lg` | —                                       | Progressively enhanced with `appearance: base-select` + `::picker(select)` when supported              |
| **Checkbox** | `<input type="checkbox">`                  | —                                             | `sm`, `md` (default), `lg` | `accent` (default), `neutral`, `danger` | Supports `:checked`, `:indeterminate`, `:disabled`                                                     |
| **Switch**   | `<input type="checkbox" role="switch">`    | —                                             | `sm`, `md` (default), `lg` | `accent` (default), `neutral`, `danger` | Pure CSS `inline-grid` animated thumb slide (zero JS)                                                  |
| **Radio**    | `<input type="radio">`                     | —                                             | `sm`, `md` (default), `lg` | `accent` (default), `neutral`, `danger` | Group with native `name="..."`                                                                         |
| **Badge**    | `<span>`                                   | `soft` (default), `solid`, `outline`          | `sm`, `md` (default), `lg` | `neutral` (default), `accent`, `danger` | Compact pill status indicator                                                                          |
| **Panel**    | `<div>`, `<section>`                       | —                                             | —                          | —                                       | `data-elevated` (elevated surface + shadow), `data-padding="sm" \| "md" \| "lg"`                       |
| **Dialog**   | `<dialog>`                                 | —                                             | —                          | —                                       | Open with native `dialog.showModal()`, closes on Escape; animates via `::backdrop` + `@starting-style` |

```ts
import { view } from "@embra/dom";
import "@embra/ui/styles.css";

const Toolbar = () =>
  view((s) =>
    s.h(
      "div",
      {
        className: "embra-panel",
        attrs: { "data-padding": "md" },
        style: { display: "flex", gap: "8px", alignItems: "center" },
      },
      s.h(
        "label",
        { className: "embra-input", style: { flex: "1" } },
        s.h("input", { type: "search", placeholder: "Filter items..." }),
      ),
      s.h("input", { type: "checkbox", className: "embra-switch", attrs: { role: "switch", "aria-label": "Compact" } }),
      s.h(
        "button",
        { type: "button", className: "embra-btn", attrs: { "data-variant": "solid", "data-tone": "accent" } },
        "Create",
      ),
    ),
  );
```

### Frameless Engine Containers

In `@embra/ui/styles.css`, structural engines (`VirtualList`, `VirtualTree`, `ScrollArea`, `SplitView`, `Resizable`) intentionally omit outer card borders, border-radius, and forced row padding so they drop cleanly into full-bleed sidebars or split panes. When you want card chrome around an engine, wrap it in `<div class="embra-panel" style="overflow: hidden">` (or pass `className: "embra-panel"` to `Resizable`).

## Closed Semantic Tokens & Geometric Knobs

Tokens are defined on `:root, :host` using CSS `light-dark()`, so they follow system color scheme automatically, work in both Light DOM and Shadow DOM, and cascade into nested theme islands.

| Category       | Tokens                                                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Surfaces**   | `--embra-bg`, `--embra-surface`, `--embra-surface-elevated`, `--embra-fill`, `--embra-fill-hover`, `--embra-fill-active`                                                           |
| **Borders**    | `--embra-border`, `--embra-border-strong`, `--embra-border-width` (`1px`)                                                                                                          |
| **Typography** | `--embra-text`, `--embra-text-secondary`, `--embra-text-muted`, `--embra-font-size-xs` (`11px`), `--embra-font-size-sm` (`12px`), `--embra-font-size-md` (`13px`)                  |
| **Accents**    | `--embra-accent` (`#fb4a1b`), `--embra-accent-fg`, `--embra-accent-subtle`, `--embra-selection-bg`, `--embra-danger`, `--embra-danger-fg`, `--embra-danger-subtle`, `--embra-ring` |
| **Scrollbars** | `--embra-scrollbar-thumb`, `--embra-scrollbar-thumb-hover`, `--embra-scrollbar-thumb-active`                                                                                       |
| **Elevation**  | `--embra-shadow-color`, `--embra-shadow-color-soft`, `--embra-elevated-shadow`, `--embra-backdrop`                                                                                 |
| **Geometry**   | `--embra-space-1..5` (`4/8/12/16/24px`), `--embra-control-sm/md/lg` (`24/28/34px`), `--embra-radius-sm` (`6px`), `--embra-radius-md` (`8px`), `--embra-radius-overlay`             |

### Light / Dark & Subtree Themes

- **Auto**: Omit `data-theme` — follows `prefers-color-scheme` via `color-scheme: light dark` and `light-dark()`.
- **Explicit**: Set `data-theme="light"` or `data-theme="dark"` on `<html>`, a Shadow DOM host element (`:host([data-theme="dark"])`), or **any nested subtree container** (`<div data-theme="dark">`).
- **Density**: Set `data-density="compact"` (`20/24/30px` control heights) or `data-density="comfortable"` (`28/32/38px`) on `:root` or any subtree container.
- **Top Layer inheritance**: Element-anchored `Overlay`, `Popover`, and `Tooltip` instances automatically mount inside the nearest ancestor `[data-theme]` or `[data-density]` element so floating popovers inherit local dark/compact tokens without extra config.

### Theme-Inheriting Tooltip Arrow (`base.css`)

`.embra-tooltip-arrow` in `base.css` uses `background: inherit; border: inherit;` and reads `--embra-tooltip-arrow-size` (`8px`), `--embra-border-width` (`1px`), and `--embra-radius-sm` (`6px`). When styling your own tooltip surface atop `@embra/ui/base.css`:

- **Bordered tooltip**: set `background`, `border`, and (if different from `6px`) `--embra-radius-sm` on your tooltip class — the arrow inherits background and border color automatically.
- **Borderless dark pill**: set `border: 0; --embra-border-width: 0px;` — the arrow shifts flush with zero seam.

## Framework & Bundler Integration

### Unlayered CSS

All rules in `base.css` and `styles.css` live inside `@layer embra-ui`, so any unlayered consumer CSS overrides them cleanly regardless of import order or selector specificity.

### Tailwind CSS v4 / UnoCSS

Place `@layer base, embra-ui, utilities;` **before** `@import "tailwindcss";` so `@embra/ui` sits **above** Tailwind's Preflight reset (`base`) and **below** Tailwind utility classes (`utilities`):

```css
@layer base, embra-ui, utilities;
@import "tailwindcss";
@import "@embra/ui/styles.css";
```

Alternatively, nest the stylesheet inside Tailwind's `components` layer:

```css
@import "tailwindcss";
@import "@embra/ui/styles.css" layer(components);
```

### Sass (`@use`)

`@embra/ui/styles` and `@embra/ui/base` expose `sass` / `style` export conditions so extensionless `@use` works directly (use `pkg:` with standalone Dart Sass `NodePackageImporter`):

```scss
// Direct @use — rules stay in @layer embra-ui; your unlayered SCSS overrides automatically
@use "@embra/ui/styles";
// Or mechanical base only:
// @use "@embra/ui/base";
```

When your SCSS also declares custom `@layer` ordering, put the `@layer` declaration in a `_layers.scss` partial and `@use "layers";` first:

```scss
// _layers.scss
@layer base, embra-ui, components, utilities;
```

```scss
// main.scss
@use "layers";
@use "@embra/ui/styles";
```

### Shadow DOM

Import with `?inline` and adopt into the `ShadowRoot` (tokens target `:root, :host` and `:host([data-theme=...])` out of the box):

```ts
import baseCss from "@embra/ui/base.css?inline"; // or "@embra/ui/styles.css?inline"

const sheet = new CSSStyleSheet();
sheet.replaceSync(baseCss);
shadowRoot.adoptedStyleSheets = [sheet];
```

## Authoring Habits (Pit of Success)

- **Compose variants before patching**: Reach for `data-variant`, `data-size`, `data-tone` on `.embra-*` controls rather than layering inline `padding` / `border-radius` / `background` overrides on individual buttons or inputs.
- **Theme globally via tokens**: Brand accent, radius scale, and density belong on `:root` (or a `[data-theme]` / `[data-density]` container) via `--embra-*` custom properties.
- **Keep controls marginless**: Put spacing (`gap`, `padding`) on layout containers, never `margin` on `.embra-btn` / `.embra-input` / `.embra-badge`.
- **Drop down cleanly for bespoke UI**: For custom canvas widgets, hero sections, or custom row designs, use headless engines (`@embra/ui`) + `--embra-*` tokens directly instead of fighting control classes.

## Common Mistakes

- `❌` Declaring `@layer embra-ui;` before `@import "tailwindcss";` without `base` first -> `✅` write `@layer base, embra-ui, utilities;` so Tailwind's Preflight (`base`) does not override `@layer embra-ui`.
- `❌` Wrapping native `<button>` or `<input>` in custom JS components when styling suffices -> `✅` render native `<button class="embra-btn">` / `<input class="embra-input">` directly.
- `❌` Expecting `.embra-list` or `.embra-split-view` to draw outer card borders -> `✅` engines are frameless by design; wrap in `.embra-panel` (`overflow: hidden`) when a framed box is needed.
- `❌` Hardcoding `z-index` or `!important` to override `@embra/ui` styles -> `✅` unlayered rules (or higher-layer rules) beat `@layer embra-ui` without `!important`.
