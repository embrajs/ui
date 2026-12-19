import { view } from "@embra/dom";
import { derived, watch } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { Resizable } from "@embra/ui";

export default defineStage({
  title: "Layout/Resizable",
  layout: "centered",
  scenes: {
    Playground: {
      controls: {
        north: ctrl.bool(false),
        east: ctrl.bool(true),
        south: ctrl.bool(true),
        west: ctrl.bool(false),
      },
      render: ({ north, east, south, west }) =>
        view((s) => {
          const box = s.use(
            Resizable(
              {
                width: 280,
                height: 180,
                minWidth: 140,
                minHeight: 100,
                maxWidth: 520,
                maxHeight: 360,
                preferredWidth: 280,
                preferredHeight: 180,
                className: "embra-panel",
                edges: { north: north.peek(), east: east.peek(), south: south.peek(), west: west.peek() },
              },
              s.h("div", { style: { padding: "12px" } }, "Drag edges or corner (double-click to reset)"),
            ),
          );

          s.use(
            watch(() => {
              box.setEdges({
                north: north.value,
                east: east.value,
                south: south.value,
                west: west.value,
              });
            }),
          );

          return s.h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "8px", alignItems: "center" } },
            box.el,
            s.h(
              "span",
              {
                attrs: { "data-resizable-readout": "" },
                style: { fontVariantNumeric: "tabular-nums", opacity: "0.7" },
              },
              derived(box.size$, (sz) => `${sz.width}×${sz.height}`),
            ),
          );
        }),
    },
  },
});
