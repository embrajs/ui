import { view } from "@embra/dom";
import { derived } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { ScrollArea } from "@embra/ui";

export default defineStage({
  title: "Scrolling/ScrollArea",
  scenes: {
    Overview: () =>
      view((s) => {
        const makeItems = (count: number) =>
          Array.from({ length: count }, (_, i) =>
            s.h(
              "div",
              { style: { padding: "6px 12px", borderBottom: "1px solid var(--embra-border, #e5e5e5)" } },
              `Line ${i + 1}`,
            ),
          );

        const vertical = s.use(ScrollArea({ vertical: "auto", viewportId: "sa-v" }, s.h("div", makeItems(30))));

        const both = s.use(
          ScrollArea(
            { vertical: "visible", horizontal: "visible", viewportId: "sa-both" },
            s.h("div", { style: { width: "680px" } }, makeItems(30)),
          ),
        );

        return s.h(
          "div",
          { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", height: "260px" } },
          s.h("div", { className: "embra-panel", style: { height: "100%", overflow: "hidden" } }, vertical.el),
          s.h("div", { className: "embra-panel", style: { height: "100%", overflow: "hidden" } }, both.el),
        );
      }),

    Playground: {
      controls: {
        vertical: ctrl.select(["auto", "visible", "hidden"] as const, "auto"),
        horizontal: ctrl.select(["hidden", "auto", "visible"] as const, "auto"),
      },
      render: ({ vertical, horizontal }) =>
        view((s) => {
          const area = s.use(
            ScrollArea(
              {
                vertical: vertical.peek(),
                horizontal: horizontal.peek(),
              },
              s.h(
                "div",
                { style: { width: "640px", padding: "8px 12px" } },
                Array.from({ length: 40 }, (_, i) =>
                  s.h("div", { style: { padding: "4px 0" } }, `Scrollable row ${i + 1} — wide horizontal content`),
                ),
              ),
            ),
          );

          return s.h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "8px", height: "280px" } },
            s.h(
              "div",
              { style: { display: "flex", gap: "8px", alignItems: "center" } },
              s.h(
                "button",
                {
                  type: "button",
                  className: "embra-btn",
                  on: { click: () => area.scrollTo({ top: 0, left: 0 }) },
                },
                "Top",
              ),
              s.h(
                "button",
                {
                  type: "button",
                  className: "embra-btn",
                  on: { click: () => area.scrollTo({ top: 300, left: 120 }) },
                },
                "Jump",
              ),
              s.h(
                "span",
                {
                  attrs: { "data-sa-readout": "" },
                  style: { marginLeft: "auto", fontVariantNumeric: "tabular-nums", opacity: "0.7" },
                },
                derived([area.scrollLeft$, area.scrollTop$], (l, t) => `${Math.round(l)}, ${Math.round(t)}`),
              ),
            ),
            s.h("div", { className: "embra-panel", style: { flex: "1", minHeight: "0", overflow: "hidden" } }, area.el),
          );
        }),
    },
  },
});
