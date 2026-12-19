import { view } from "@embra/dom";
import { derived, writable } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { Popover } from "@embra/ui";

const VARIANTS = ["solid", "outline", "soft", "ghost"] as const;
const TONES = ["neutral", "accent", "danger"] as const;
const SIZES = ["sm", "md", "lg"] as const;

export default defineStage({
  title: "Controls/NativeControls",
  scenes: {
    Overview: () =>
      view((s) => {
        const dialogStatus$ = s.use(writable("closed"));
        const dialogEl = s.h(
          "dialog",
          {
            className: "embra-dialog",
            attrs: { "data-demo-dialog": "" },
            on: {
              close: () => dialogStatus$.set(`closed (${dialogEl.returnValue || "dismissed"})`),
            },
          },
          s.h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "12px" } },
            s.h("strong", { style: { fontSize: "14px" } }, "Delete snapshot"),
            s.h(
              "p",
              { style: { margin: "0", color: "var(--embra-text-secondary)" } },
              "This removes the selected build artifact permanently.",
            ),
            s.h(
              "div",
              { style: { display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" } },
              s.h(
                "button",
                { type: "button", className: "embra-btn", on: { click: () => dialogEl.close("cancel") } },
                "Cancel",
              ),
              s.h(
                "button",
                {
                  type: "button",
                  className: "embra-btn",
                  attrs: { "data-variant": "solid", "data-tone": "danger" },
                  on: { click: () => dialogEl.close("confirm") },
                },
                "Delete",
              ),
            ),
          ),
        );

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "20px", maxWidth: "760px" } },
          // 1. Buttons (variant × tone + size + icon + disabled)
          s.h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "8px" } },
            ...TONES.map((tone) =>
              s.h(
                "div",
                { style: { display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" } },
                ...VARIANTS.map((variant) =>
                  s.h(
                    "button",
                    {
                      type: "button",
                      className: "embra-btn",
                      attrs: { "data-variant": variant, "data-tone": tone },
                    },
                    `${variant} · ${tone}`,
                  ),
                ),
                s.h(
                  "button",
                  {
                    type: "button",
                    className: "embra-btn",
                    attrs: { "data-variant": "solid", "data-tone": tone, disabled: "" },
                  },
                  "disabled",
                ),
              ),
            ),
            s.h(
              "div",
              { style: { display: "flex", gap: "8px", alignItems: "center" } },
              ...SIZES.map((size) =>
                s.h("button", { type: "button", className: "embra-btn", attrs: { "data-size": size } }, `Size ${size}`),
              ),
              ...SIZES.map((size) =>
                s.h(
                  "button",
                  {
                    type: "button",
                    className: "embra-btn",
                    attrs: { "data-size": size, "data-icon": "", "aria-label": `Add (${size})` },
                  },
                  "+",
                ),
              ),
            ),
          ),

          // 2. Inputs, Label-wrapped icon input, Select, Textarea
          s.h(
            "div",
            { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", alignItems: "center" } },
            s.h("input", { type: "text", className: "embra-input", placeholder: "Default input" }),
            s.h(
              "label",
              { className: "embra-input" },
              s.h("span", { style: { color: "var(--embra-text-muted)" } }, "⌕"),
              s.h("input", { type: "search", placeholder: "Search with icon" }),
            ),
            s.h("input", {
              type: "text",
              className: "embra-input",
              value: "Invalid value",
              attrs: { "aria-invalid": "true" },
            }),
            s.h(
              "select",
              { className: "embra-select", attrs: { "aria-label": "Channel" } },
              s.h("option", { value: "stable" }, "Stable"),
              s.h("option", { value: "canary" }, "Canary"),
              s.h("option", { value: "nightly" }, "Nightly"),
            ),
            s.h("input", { type: "text", className: "embra-input", value: "Disabled", attrs: { disabled: "" } }),
            s.h("textarea", { className: "embra-input", placeholder: "Notes...", rows: 2 }),
          ),

          // 3. Checkbox, Switch, Radio
          s.h(
            "div",
            { style: { display: "flex", gap: "20px", flexWrap: "wrap", alignItems: "center" } },
            s.h(
              "label",
              { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
              s.h("input", { type: "checkbox", className: "embra-checkbox", attrs: { checked: "" } }),
              "Checked",
            ),
            s.h(
              "label",
              { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
              s.h("input", {
                type: "checkbox",
                className: "embra-checkbox",
                setup: (node) => {
                  node.indeterminate = true;
                },
              }),
              "Mixed",
            ),
            s.h(
              "label",
              { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
              s.h("input", {
                type: "checkbox",
                className: "embra-switch",
                attrs: { role: "switch", "data-demo-switch": "" },
              }),
              "Accent",
            ),
            s.h(
              "label",
              { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
              s.h("input", {
                type: "checkbox",
                className: "embra-switch",
                attrs: { role: "switch", "data-tone": "neutral", checked: "" },
              }),
              "Neutral",
            ),
            s.h(
              "div",
              { style: { display: "inline-flex", gap: "12px", alignItems: "center" } },
              ...(["A", "B"] as const).map((opt, idx) =>
                s.h(
                  "label",
                  { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
                  s.h("input", {
                    type: "radio",
                    className: "embra-radio",
                    name: "demo-radio",
                    value: opt,
                    attrs: { checked: idx === 0 ? "" : null },
                  }),
                  `Option ${opt}`,
                ),
              ),
            ),
          ),

          // 4. Badges + Panels + Native Dialog
          s.h(
            "div",
            { style: { display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" } },
            s.h("span", { className: "embra-badge" }, "Neutral"),
            s.h("span", { className: "embra-badge", attrs: { "data-tone": "accent" } }, "Accent"),
            s.h("span", { className: "embra-badge", attrs: { "data-tone": "danger" } }, "Danger"),
            s.h("span", { className: "embra-badge", attrs: { "data-variant": "solid", "data-tone": "accent" } }, "New"),
            s.h("span", { className: "embra-badge", attrs: { "data-variant": "outline" } }, "v0.1"),
          ),

          s.h(
            "div",
            { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" } },
            s.h("div", { className: "embra-panel", attrs: { "data-padding": "md" } }, "Default panel"),
            s.h(
              "div",
              { className: "embra-panel", attrs: { "data-elevated": "", "data-padding": "md" } },
              "Elevated panel",
            ),
          ),

          s.h(
            "div",
            { style: { display: "flex", gap: "10px", alignItems: "center" } },
            s.h(
              "button",
              {
                type: "button",
                className: "embra-btn",
                attrs: { "data-variant": "solid", "data-tone": "accent", "data-open-dialog": "" },
                on: { click: () => dialogEl.showModal() },
              },
              "Open Dialog",
            ),
            s.h("span", { attrs: { "data-dialog-status": "" }, style: { opacity: "0.7" } }, dialogStatus$),
          ),
          dialogEl,
        );
      }),

    Playground: {
      controls: {
        variant: ctrl.select(VARIANTS, "solid"),
        size: ctrl.select(SIZES, "md"),
        tone: ctrl.select(TONES, "accent"),
        density: ctrl.select(["default", "compact", "comfortable"] as const, "default"),
        disabled: ctrl.bool(false),
      },
      render: ({ variant, size, tone, density, disabled }) =>
        view((s) => {
          const densityAttr$ = derived(density, (d) => (d === "default" ? null : d));
          const disabledAttr$ = derived(disabled, (d) => (d ? "" : null));

          return s.h(
            "div",
            {
              className: "embra-panel",
              attrs: { "data-density": densityAttr$, "data-padding": "lg" },
              style: { display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", maxWidth: "640px" },
            },
            s.h(
              "button",
              {
                type: "button",
                className: "embra-btn",
                attrs: {
                  "data-variant": variant,
                  "data-size": size,
                  "data-tone": tone,
                  disabled: disabledAttr$,
                },
              },
              "Action",
            ),
            s.h("input", {
              type: "text",
              className: "embra-input",
              placeholder: "Input",
              attrs: {
                "data-size": size,
                "data-tone": tone,
                disabled: disabledAttr$,
              },
            }),
            s.h(
              "select",
              {
                className: "embra-select",
                attrs: { "data-size": size, disabled: disabledAttr$, "aria-label": "Playground select" },
              },
              s.h("option", "Option 1"),
              s.h("option", "Option 2"),
            ),
            s.h("input", {
              type: "checkbox",
              className: "embra-checkbox",
              attrs: { "data-size": size, "data-tone": tone, checked: "", disabled: disabledAttr$ },
            }),
            s.h("input", {
              type: "checkbox",
              className: "embra-switch",
              attrs: { role: "switch", "data-size": size, "data-tone": tone, checked: "", disabled: disabledAttr$ },
            }),
            s.h(
              "span",
              {
                className: "embra-badge",
                attrs: { "data-variant": variant, "data-size": size, "data-tone": tone },
              },
              "Status",
            ),
          );
        }),
    },

    SubtreeThemes: () =>
      view((s) => {
        const darkTrigger = s.h(
          "button",
          {
            type: "button",
            className: "embra-btn",
            attrs: { "data-variant": "solid", "data-tone": "accent", "data-dark-island-trigger": "" },
          },
          "Open Dark Popover",
        );

        s.use(
          Popover({
            trigger: darkTrigger,
            side: "bottom",
            align: "start",
            render: (os) =>
              os.h(
                "div",
                {
                  attrs: { "data-dark-island-popover": "" },
                  style: { display: "flex", flexDirection: "column", gap: "8px", minWidth: "180px" },
                },
                os.h("span", "Inherited dark tokens"),
                os.h("input", { type: "text", className: "embra-input", placeholder: "Dark input" }),
              ),
          }),
        );

        return s.h(
          "div",
          { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", maxWidth: "680px" } },
          s.h(
            "div",
            {
              className: "embra-panel",
              attrs: { "data-theme": "dark", "data-padding": "lg" },
              style: { display: "flex", flexDirection: "column", gap: "10px" },
            },
            s.h("strong", "data-theme=dark"),
            s.h("input", { type: "text", className: "embra-input", placeholder: "Dark island input" }),
            s.h("div", { style: { display: "flex", gap: "8px", alignItems: "center" } }, darkTrigger),
          ),
          s.h(
            "div",
            {
              className: "embra-panel",
              attrs: { "data-density": "compact", "data-padding": "lg" },
              style: { display: "flex", flexDirection: "column", gap: "10px" },
            },
            s.h("strong", "data-density=compact"),
            s.h("input", { type: "text", className: "embra-input", placeholder: "24px compact input" }),
            s.h(
              "div",
              { style: { display: "flex", gap: "8px", alignItems: "center" } },
              s.h("button", { type: "button", className: "embra-btn" }, "Compact"),
              s.h("button", { type: "button", className: "embra-btn", attrs: { "data-size": "sm" } }, "20px sm"),
            ),
          ),
        );
      }),
  },
});
