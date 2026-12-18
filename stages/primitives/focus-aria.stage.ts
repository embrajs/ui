import { view } from "@embra/dom";
import { derived, writable } from "@embra/reactivity";
import { defineStage } from "@embra/stage";
import { createAriaLive, focusTrap, rovingFocus } from "@embra/ui/primitives";

export default defineStage({
  title: "Primitives/FocusAndAria",
  scenes: {
    Overview: () =>
      view((s) => {
        const live = s.use(createAriaLive());
        const lastMsg$ = s.use(writable("Ready"));
        const activeIdx$ = s.use(writable(0));
        const trapped$ = s.use(writable(false));

        const toolbar = s.h(
          "div",
          {
            attrs: { role: "toolbar", "aria-label": "Roving toolbar" },
            style: { display: "flex", gap: "6px" },
            setup: (node, owner) => {
              const ctrl = owner.use(
                rovingFocus(node, {
                  orientation: "horizontal",
                  onActiveChange: (i) => activeIdx$.set(i),
                }),
              );
              activeIdx$.set(ctrl.activeIndex$.peek());
            },
          },
          s.h("button", { type: "button" }, "Cut"),
          s.h("button", { type: "button" }, "Copy"),
          s.h("button", { type: "button" }, "Paste"),
        );

        let stopTrap: (() => void) | null = null;
        s.use(() => stopTrap?.());

        const trapBox = s.h(
          "div",
          {
            style: {
              display: "flex",
              gap: "8px",
              padding: "12px",
              border: "1px solid var(--embra-border, #d9d9d9)",
            },
          },
          s.h("button", { type: "button" }, "Trap First"),
          s.h("button", { type: "button" }, "Trap Last"),
        );

        const toggleTrap = () => {
          if (stopTrap) {
            stopTrap();
            stopTrap = null;
            trapped$.set(false);
          } else {
            stopTrap = focusTrap(trapBox);
            trapped$.set(true);
          }
        };

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "12px" } },
          live.el,
          s.h(
            "div",
            { style: { display: "flex", gap: "12px", alignItems: "center" } },
            toolbar,
            s.h(
              "span",
              derived(activeIdx$, (i) => `Active: ${i}`),
            ),
          ),
          s.h(
            "div",
            { style: { display: "flex", gap: "8px", alignItems: "center" } },
            s.h(
              "button",
              {
                type: "button",
                on: {
                  click: () => {
                    live.status("Saved cleanly");
                    lastMsg$.set("status: Saved cleanly");
                  },
                },
              },
              "Status",
            ),
            s.h(
              "button",
              {
                type: "button",
                on: {
                  click: () => {
                    live.alert("Connection lost");
                    lastMsg$.set("alert: Connection lost");
                  },
                },
              },
              "Alert",
            ),
            s.h(
              "button",
              { type: "button", on: { click: toggleTrap } },
              derived(trapped$, (t) => (t ? "Release Trap" : "Enable Trap")),
            ),
            s.h("span", lastMsg$),
          ),
          trapBox,
        );
      }),
  },
});
