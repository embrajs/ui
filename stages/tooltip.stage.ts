import { view } from "@embra/dom";
import { writable } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { attachTooltip, createHoverGroup } from "@embra/ui";

export default defineStage({
  title: "Overlays/Tooltip",
  layout: "centered",
  scenes: {
    Overview: () =>
      view((s) => {
        const group = s.use(createHoverGroup({ openDelay: 250, closeDelay: 100, warmupTimeout: 400 }));
        const clicks$ = s.use(writable(0));

        const makeGroupedBtn = (label: string, tip: string, side: "top" | "bottom" | "left" | "right") =>
          s.h(
            "button",
            {
              type: "button",
              attrs: { "data-tip-trigger": side },
              style: { padding: "6px 12px" },
              setup: (node, owner) => {
                owner.use(attachTooltip(node, { content: tip, side, group }));
              },
            },
            label,
          );

        const interactiveBtn = s.h(
          "button",
          {
            type: "button",
            attrs: { "data-interactive-trigger": "" },
            style: { padding: "6px 12px" },
            setup: (node, owner) => {
              owner.use(
                attachTooltip(node, {
                  interactive: true,
                  openDelay: 100,
                  closeDelay: 120,
                  side: "bottom",
                  content: (ts) =>
                    ts.h(
                      "div",
                      { style: { display: "flex", flexDirection: "column", gap: "6px" } },
                      ts.h("div", "Interactive hover card (SafeTriangle)"),
                      ts.h(
                        "button",
                        {
                          type: "button",
                          attrs: { "data-hover-action": "" },
                          on: { click: () => clicks$.update((n) => n + 1) },
                        },
                        "Action",
                      ),
                    ),
                }),
              );
            },
          },
          "Interactive Hover",
        );

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "16px", alignItems: "center" } },
          s.h(
            "div",
            { style: { display: "flex", gap: "8px" } },
            makeGroupedBtn("Top", "Placed above trigger", "top"),
            makeGroupedBtn("Bottom", "Placed below trigger", "bottom"),
            makeGroupedBtn("Left", "Placed left of trigger", "left"),
            makeGroupedBtn("Right", "Placed right of trigger", "right"),
          ),
          s.h(
            "div",
            { style: { display: "flex", gap: "12px", alignItems: "center" } },
            interactiveBtn,
            s.h("span", { attrs: { "data-hover-clicks": "" } }, clicks$),
          ),
        );
      }),

    Playground: {
      controls: {
        text: ctrl.text("Save document (Cmd+S)"),
        side: ctrl.select(["top", "bottom", "left", "right"] as const, "top"),
        align: ctrl.select(["start", "center", "end"] as const, "center"),
        offset: ctrl.number(6, { min: 0, max: 24, step: 2 }),
        showArrow: ctrl.bool(true),
      },
      render: ({ text, side, align, offset, showArrow }) =>
        view((s) =>
          s.h(
            "button",
            {
              type: "button",
              style: { padding: "8px 16px" },
              setup: (node, owner) => {
                owner.use(
                  attachTooltip(node, {
                    content: text,
                    side: side.peek(),
                    align: align.peek(),
                    offset: offset.peek(),
                    showArrow: showArrow.peek(),
                    openDelay: 150,
                  }),
                );
              },
            },
            "Hover or Focus",
          ),
        ),
    },
  },
});
