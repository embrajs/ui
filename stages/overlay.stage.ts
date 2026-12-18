import { view } from "@embra/dom";
import { ctrl, defineStage } from "@embra/stage";
import { createPopover } from "@embra/ui";

export default defineStage({
  title: "Overlays/Popover",
  layout: "centered",
  scenes: {
    Playground: {
      controls: {
        side: ctrl.select(["bottom", "top", "left", "right"] as const, "bottom"),
        align: ctrl.select(["start", "center", "end"] as const, "start"),
        offset: ctrl.number(6, { min: 0, max: 20, step: 2 }),
        trapFocus: ctrl.bool(true),
      },
      render: ({ side, align, offset, trapFocus }) =>
        view((s) => {
          // Intentionally wrap in an overflow:hidden box to prove Top Layer escapes clipping.
          const trigger = s.h(
            "button",
            {
              type: "button",
              attrs: { "data-popover-trigger": "" },
              style: { padding: "6px 12px" },
            },
            "Toggle Popover",
          );

          const pop = s.use(
            createPopover({
              trigger,
              side: side.peek(),
              align: align.peek(),
              offset: offset.peek(),
              trapFocus: trapFocus.peek(),
              restoreFocus: true,
              render: (os) =>
                os.h(
                  "div",
                  { style: { display: "flex", flexDirection: "column", gap: "8px", minWidth: "180px" } },
                  os.h("div", "Top Layer Popover"),
                  os.h("input", { type: "text", placeholder: "Focusable input" }),
                  os.h(
                    "button",
                    { type: "button", attrs: { "data-popover-close": "" }, on: { click: () => pop.close() } },
                    "Close",
                  ),
                ),
            }),
          );

          return s.h(
            "div",
            {
              style: {
                padding: "16px",
                border: "1px dashed var(--embra-border, #ccc)",
                overflow: "hidden",
                width: "160px",
                height: "64px",
              },
            },
            trigger,
          );
        }),
    },
  },
});
