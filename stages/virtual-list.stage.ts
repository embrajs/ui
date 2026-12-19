import { view } from "@embra/dom";
import { derived, writable } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { VirtualList } from "@embra/ui";

interface FileRow {
  readonly id: number;
  readonly name: string;
  readonly size: string;
  readonly height: number;
}

function makeRows(count: number, variable = false): FileRow[] {
  const list = new Array<FileRow>(count);
  for (let i = 0; i < count; i++) {
    list[i] = {
      id: i,
      name: `module-${String(i + 1).padStart(6, "0")}.ts`,
      size: `${((i * 17) % 980) + 12} B`,
      height: variable ? (i % 4 === 0 ? 44 : 28) : 28,
    };
  }
  return list;
}

export default defineStage({
  title: "Virtualization/VirtualList",
  scenes: {
    Overview: () =>
      view((s) => {
        const fixed$ = s.use(writable(makeRows(500)));
        const variable$ = s.use(writable(makeRows(500, true)));

        const fixedList = s.use(
          VirtualList({
            items$: fixed$,
            itemHeight: 28,
            getKey: (r) => r.id,
            ariaLabel: "Fixed height list",
            renderRow: (rs, { item$ }) =>
              rs.h(
                "div",
                { style: { display: "flex", justifyContent: "space-between", width: "100%", padding: "0 10px" } },
                rs.h(
                  "span",
                  derived(item$, (r) => r.name),
                ),
                rs.h(
                  "span",
                  { style: { opacity: "0.6", fontVariantNumeric: "tabular-nums" } },
                  derived(item$, (r) => r.size),
                ),
              ),
          }),
        );

        const variableList = s.use(
          VirtualList({
            items$: variable$,
            itemHeight: (r) => r.height,
            getKey: (r) => r.id,
            selectionMode: "multiple",
            ariaLabel: "Variable height list",
            renderRow: (rs, { item$ }) =>
              rs.h(
                "div",
                { style: { display: "flex", justifyContent: "space-between", width: "100%", padding: "0 10px" } },
                rs.h(
                  "span",
                  derived(item$, (r) => (r.height > 28 ? `${r.name} (tall)` : r.name)),
                ),
                rs.h(
                  "span",
                  { style: { opacity: "0.6", fontVariantNumeric: "tabular-nums" } },
                  derived(item$, (r) => `${r.height}px`),
                ),
              ),
          }),
        );

        return s.h(
          "div",
          { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", height: "340px" } },
          s.h("div", { className: "embra-panel", style: { height: "100%", overflow: "hidden" } }, fixedList.el),
          s.h("div", { className: "embra-panel", style: { height: "100%", overflow: "hidden" } }, variableList.el),
        );
      }),

    Playground: {
      controls: {
        count: ctrl.number(5000, { min: 0, max: 100_000, step: 500 }),
        itemHeight: ctrl.number(28, { min: 20, max: 60, step: 4 }),
        selectionMode: ctrl.select(["single", "multiple", "none"] as const, "single"),
        scrollMode: ctrl.select(["native", "virtual"] as const, "native"),
      },
      render: ({ count, itemHeight, selectionMode, scrollMode }) =>
        view((s) => {
          const items$ = derived(count, (n) => makeRows(n));
          const list = s.use(
            VirtualList({
              items$,
              itemHeight: () => itemHeight.peek(),
              getKey: (r) => r.id,
              selectionMode: selectionMode.peek(),
              scrollMode: scrollMode.peek(),
              ariaLabel: "Playground list",
              renderRow: (rs, { item$, index$ }) =>
                rs.h(
                  "div",
                  { style: { display: "flex", justifyContent: "space-between", width: "100%", padding: "0 10px" } },
                  rs.h(
                    "span",
                    derived([item$, index$], (r, idx) => `#${idx + 1} ${r.name}`),
                  ),
                  rs.h(
                    "span",
                    { style: { opacity: "0.6", fontVariantNumeric: "tabular-nums" } },
                    derived(item$, (r) => r.size),
                  ),
                ),
            }),
          );

          return s.h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "8px", height: "380px" } },
            s.h(
              "div",
              { style: { display: "flex", gap: "8px", alignItems: "center" } },
              s.h(
                "button",
                { type: "button", className: "embra-btn", on: { click: () => list.reveal(0, "top") } },
                "Top",
              ),
              s.h(
                "button",
                {
                  type: "button",
                  className: "embra-btn",
                  on: { click: () => list.reveal(Math.floor(count.peek() / 2), "center") },
                },
                "Middle",
              ),
              s.h(
                "button",
                {
                  type: "button",
                  className: "embra-btn",
                  on: { click: () => list.reveal(Math.max(0, count.peek() - 1), "bottom") },
                },
                "End",
              ),
              s.h(
                "span",
                {
                  attrs: { "data-scroll-readout": "" },
                  style: { marginLeft: "auto", fontVariantNumeric: "tabular-nums", opacity: "0.7" },
                },
                derived(
                  [list.scrollTop$, list.logicalHeight$, list.compressed$],
                  (st, lh, comp) => `${Math.round(st)} / ${lh}px${comp ? " (compressed)" : ""}`,
                ),
              ),
            ),
            s.h("div", { className: "embra-panel", style: { flex: "1", minHeight: "0", overflow: "hidden" } }, list.el),
          );
        }),
    },

    MillionRows: () =>
      view((s) => {
        const TOTAL = 1_000_000;
        const indices = new Array<number>(TOTAL);
        for (let i = 0; i < TOTAL; i++) indices[i] = i;
        const items$ = s.use(writable<readonly number[]>(indices));

        const list = s.use(
          VirtualList({
            items$,
            itemHeight: 28,
            ariaLabel: "One million rows",
            renderRow: (rs, { item$ }) =>
              rs.h(
                "div",
                { style: { display: "flex", justifyContent: "space-between", width: "100%", padding: "0 10px" } },
                rs.h(
                  "span",
                  derived(item$, (i) => `Row #${i.toLocaleString()}`),
                ),
                rs.h(
                  "span",
                  { style: { opacity: "0.6", fontVariantNumeric: "tabular-nums" } },
                  derived(item$, (i) => `y=${(i * 28).toLocaleString()}px`),
                ),
              ),
          }),
        );

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "8px", height: "400px" } },
          s.h(
            "div",
            { style: { display: "flex", gap: "8px", alignItems: "center" } },
            s.h(
              "button",
              { type: "button", className: "embra-btn", on: { click: () => list.reveal(0, "top") } },
              "Top",
            ),
            s.h(
              "button",
              { type: "button", className: "embra-btn", on: { click: () => list.reveal(500_000, "center") } },
              "Row 500k",
            ),
            s.h(
              "button",
              { type: "button", className: "embra-btn", on: { click: () => list.reveal(TOTAL - 1, "bottom") } },
              "Row 999,999",
            ),
            s.h(
              "span",
              {
                attrs: { "data-million-readout": "" },
                style: { marginLeft: "auto", fontVariantNumeric: "tabular-nums", opacity: "0.7" },
              },
              derived(
                [list.scrollTop$, list.logicalHeight$, list.compressed$],
                (st, lh, comp) =>
                  `y=${Math.round(st).toLocaleString()} / ${lh.toLocaleString()}px (${comp ? "compressed" : "1:1"})`,
              ),
            ),
          ),
          s.h("div", { className: "embra-panel", style: { flex: "1", minHeight: "0", overflow: "hidden" } }, list.el),
        );
      }),
  },
});
