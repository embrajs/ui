import { view } from "@embra/dom";
import { derived } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { SplitView } from "@embra/ui";

export default defineStage({
  title: "Layout/SplitView",
  scenes: {
    Overview: () =>
      view((s) => {
        const inner = s.use(
          SplitView({
            orientation: "vertical",
            panes: [
              {
                el: s.h("div", { style: { padding: "12px" } }, "Editor"),
                minSize: 100,
              },
              {
                el: s.h("div", { style: { padding: "12px" } }, "Terminal (snap)"),
                size: 110,
                minSize: 70,
                snap: true,
              },
            ],
          }),
        );

        const outer = s.use(
          SplitView({
            orientation: "horizontal",
            panes: [
              {
                el: s.h("div", { style: { padding: "12px" } }, "Sidebar (snap)"),
                size: 180,
                minSize: 120,
                maxSize: 320,
                snap: true,
                proportional: false,
              },
              {
                el: inner.el,
                minSize: 180,
              },
            ],
          }),
        );

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "8px", height: "360px" } },
          s.h(
            "div",
            { style: { display: "flex", gap: "8px", alignItems: "center" } },
            s.h(
              "button",
              {
                type: "button",
                className: "embra-btn",
                on: { click: () => outer.setPaneVisible(0, !outer.isPaneVisible(0)) },
              },
              "Toggle Sidebar",
            ),
            s.h(
              "button",
              { type: "button", className: "embra-btn", on: { click: () => outer.distribute() } },
              "Distribute",
            ),
            s.h(
              "span",
              {
                attrs: { "data-split-sizes": "" },
                style: { marginLeft: "auto", fontVariantNumeric: "tabular-nums", opacity: "0.7" },
              },
              derived(outer.sizes$, (sz) => sz.join(" / ")),
            ),
          ),
          s.h("div", { className: "embra-panel", style: { flex: "1", minHeight: "0", overflow: "hidden" } }, outer.el),
        );
      }),

    Playground: {
      controls: {
        orientation: ctrl.select(["horizontal", "vertical"] as const, "horizontal"),
        proportionalLayout: ctrl.bool(true),
      },
      render: ({ orientation, proportionalLayout }) =>
        view((s) => {
          const split = s.use(
            SplitView({
              orientation: orientation.peek(),
              proportionalLayout: proportionalLayout.peek(),
              panes: [
                { el: s.h("div", { style: { padding: "12px" } }, "Pane A"), minSize: 60 },
                { el: s.h("div", { style: { padding: "12px" } }, "Pane B"), minSize: 60 },
                { el: s.h("div", { style: { padding: "12px" } }, "Pane C"), minSize: 60 },
              ],
            }),
          );
          return s.h("div", { className: "embra-panel", style: { height: "320px", overflow: "hidden" } }, split.el);
        }),
    },
  },
});
