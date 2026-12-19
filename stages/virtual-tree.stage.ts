import { bindValue, each, type ViewScope, view, when } from "@embra/dom";
import { derived, type Readable, writable } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { VirtualTree, type VirtualTreeRowContext } from "@embra/ui";
import type { FlatTreeNode, TreeFilter, TreeItem } from "@embra/ui/primitives";

interface FileNode {
  readonly name: string;
  readonly kind: "dir" | "file";
}

function buildWorkspaceTree(folders = 12, filesPerFolder = 12): TreeItem<FileNode>[] {
  const roots: TreeItem<FileNode>[] = [];
  for (let d = 0; d < folders; d++) {
    const dirName = `package-${String(d + 1).padStart(2, "0")}`;
    const srcChildren: TreeItem<FileNode>[] = [];
    for (let f = 0; f < filesPerFolder; f++) {
      srcChildren.push({
        key: `${dirName}/src/file-${f}.ts`,
        data: { name: `component-${f + 1}.view.ts`, kind: "file" },
      });
    }
    roots.push({
      key: dirName,
      data: { name: dirName, kind: "dir" },
      collapsed: d > 1,
      children: [
        {
          key: `${dirName}/src`,
          data: { name: "src", kind: "dir" },
          children: srcChildren,
        },
        {
          key: `${dirName}/package.json`,
          data: { name: "package.json", kind: "file" },
        },
      ],
    });
  }
  return roots;
}

const DEFAULT_INDENT$ = writable(16);

/** VS Code Explorer-style row: reactive linear indent + live active indent guides + non-focusable twistie. */
function renderExplorerRow(
  rs: ViewScope,
  ctx: VirtualTreeRowContext<FileNode>,
  indent$: Readable<number>,
  boldDirs = true,
): HTMLDivElement {
  const guides$ = derived([ctx.node$, ctx.activeDepth$], (n, activeDepth) =>
    Array.from({ length: n.depth }, (_, d) => ({ depth: d, active: d === activeDepth })),
  );

  return rs.h(
    "div",
    {
      style: {
        position: "relative",
        display: "flex",
        alignItems: "center",
        gap: "4px",
        width: "100%",
        height: "100%",
        paddingInlineStart: derived([ctx.node$, indent$], (n, px) => `${n.depth * px + 8}px`),
        paddingInlineEnd: "10px",
      },
    },
    rs.h(
      each(
        guides$,
        (g) => g.depth,
        (gs, g$) =>
          gs.h("span", {
            attrs: { "aria-hidden": "true" },
            style: {
              position: "absolute",
              top: "0",
              bottom: "0",
              left: derived([g$, indent$], (g, px) => `${g.depth * px + 15}px`),
              width: "1px",
              pointerEvents: "none",
              background: derived(g$, (g) =>
                g.active ? "var(--embra-accent, #fb4a1b)" : "var(--embra-border, rgba(128,128,128,0.28))",
              ),
              opacity: derived(g$, (g) => (g.active ? "0.85" : "0.6")),
            },
          }),
      ),
    ),
    rs.h("span", {
      className: "embra-tree-twistie",
      attrs: {
        "aria-hidden": "true",
        "data-embra-tree-twistie": "",
        "data-collapsible": derived(ctx.node$, (n) => String(n.collapsible)),
        "data-collapsed": derived(ctx.node$, (n) => String(n.collapsible && n.collapsed)),
      },
      on: {
        click: (e) => {
          if (!ctx.node$.peek().collapsible) return;
          e.stopPropagation();
          ctx.toggle(e.altKey);
        },
      },
    }),
    rs.h(
      "span",
      {
        style: {
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          fontWeight: boldDirs ? derived(ctx.node$, (n) => (n.data.kind === "dir" ? "500" : "400")) : undefined,
        },
      },
      derived(ctx.node$, (n) => n.data.name),
    ),
  );
}

/** Stage Sidebar-style heterogeneous node payload (folder / stage / scene). */
type SidebarNode =
  | { readonly kind: "folder"; readonly label: string }
  | { readonly kind: "stage"; readonly label: string; readonly count: number }
  | { readonly kind: "scene"; readonly label: string };

function buildSidebarTree(): TreeItem<SidebarNode>[] {
  const groups = [
    {
      name: "Virtualization",
      stages: [
        { name: "VirtualList", scenes: ["Overview", "Playground", "MillionRows"] },
        { name: "VirtualTree", scenes: ["Overview", "Sidebar", "Playground"] },
        { name: "ScrollArea", scenes: ["Overview", "Playground"] },
      ],
    },
    {
      name: "Workbench",
      stages: [
        { name: "SplitView", scenes: ["Overview", "Nested", "Playground"] },
        { name: "Resizable", scenes: ["Overview", "Playground"] },
      ],
    },
    {
      name: "Overlays",
      stages: [
        { name: "Overlay", scenes: ["Overview", "Playground"] },
        { name: "Tooltip", scenes: ["Overview", "Edges", "Playground"] },
      ],
    },
  ];

  return groups.map((g) => ({
    key: `folder:${g.name}`,
    data: { kind: "folder", label: g.name } as const,
    children: g.stages.map((st, si) => ({
      key: `stage:${st.name}`,
      data: { kind: "stage", label: st.name, count: st.scenes.length } as const,
      collapsed: g.name !== "Virtualization" || si > 0,
      children: st.scenes.map((sc) => ({
        key: `scene:${st.name}/${sc}`,
        data: { kind: "scene", label: sc } as const,
      })),
    })),
  }));
}

export default defineStage({
  title: "Virtualization/VirtualTree",
  scenes: {
    Overview: () =>
      view((s) => {
        const items$ = s.use(writable(buildWorkspaceTree(20, 15)));
        const tree = s.use(
          VirtualTree<FileNode>({
            items$,
            itemHeight: 26,
            ariaLabel: "Workspace files",
            renderRow: (rs, ctx) => renderExplorerRow(rs, ctx, DEFAULT_INDENT$),
          }),
        );

        const hasSticky$ = derived(tree.stickyNodes$, (nodes) => nodes.length > 0);

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "8px", height: "380px" } },
          s.h(
            "div",
            { style: { display: "flex", gap: "8px", alignItems: "center" } },
            s.h(
              "button",
              { type: "button", className: "embra-btn", on: { click: () => tree.expandAll() } },
              "Expand All",
            ),
            s.h(
              "button",
              { type: "button", className: "embra-btn", on: { click: () => tree.collapseAll() } },
              "Collapse All",
            ),
            s.h(
              "span",
              { style: { marginLeft: "auto", fontSize: "12px", opacity: "0.65" } },
              derived(tree.focusedKey$, (k) => (k ? `Focus: ${String(k)}` : "Click or arrow-navigate")),
            ),
          ),
          s.h(
            "div",
            {
              className: "embra-panel",
              style: { position: "relative", flex: "1", minHeight: "0", overflow: "hidden" },
            },
            tree.el,
            s.h(
              when(hasSticky$, (ws) =>
                ws.h(
                  "div",
                  {
                    attrs: { "data-sticky-bar": "" },
                    style: {
                      position: "absolute",
                      top: "0",
                      left: "0",
                      right: "10px",
                      zIndex: "6",
                      background: "var(--embra-surface, #f9f9f9)",
                      borderBottom: "1px solid var(--embra-border, #d9d9d9)",
                      boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
                    },
                  },
                  ws.h(
                    each(
                      tree.stickyNodes$,
                      (n) => n.key,
                      (ss, n$: Readable<FlatTreeNode<FileNode>>) =>
                        ss.h(
                          "button",
                          {
                            type: "button",
                            style: {
                              display: "flex",
                              alignItems: "center",
                              width: "100%",
                              height: "24px",
                              border: "0",
                              background: "transparent",
                              color: "inherit",
                              font: "inherit",
                              fontSize: "12px",
                              fontWeight: "500",
                              textAlign: "left",
                              cursor: "pointer",
                              paddingInlineStart: derived(n$, (n) => `${n.depth * 16 + 8}px`),
                            },
                            on: { click: () => tree.reveal(n$.peek().key, "top") },
                          },
                          derived(n$, (n) => n.data.name),
                        ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      }),

    Sidebar: () =>
      view((s) => {
        const items$ = s.use(writable<readonly TreeItem<SidebarNode>[]>(buildSidebarTree()));
        const activeKey$ = s.use(writable<string>("scene:VirtualList/Overview"));

        const activateNode = (node: FlatTreeNode<SidebarNode>, toggle: () => void) => {
          if (node.data.kind === "folder") {
            toggle();
          } else if (node.data.kind === "stage") {
            if (activeKey$.peek() === node.key) {
              toggle();
            } else {
              activeKey$.set(String(node.key));
              if (node.collapsed) toggle();
            }
          } else {
            activeKey$.set(String(node.key));
          }
        };

        const tree = s.use(
          VirtualTree<SidebarNode>({
            items$,
            itemHeight: (n) => (n.data.kind === "folder" ? 32 : n.data.kind === "stage" ? 28 : 26),
            selectionMode: "none",
            ariaLabel: "Stage sidebar tree",
            onActivate: (node) => activateNode(node, () => tree.toggle(node.key)),
            getTemplateId: (n) => n.data.kind,
            templates: {
              folder: (rs, { node$, toggle }) =>
                rs.h(
                  "div",
                  {
                    attrs: { "data-sidebar-kind": "folder" },
                    style: {
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      width: "100%",
                      height: "100%",
                      padding: "6px 12px 0",
                      color: "var(--embra-text-muted, #838383)",
                      fontSize: "10.5px",
                      fontWeight: "600",
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      cursor: "pointer",
                    },
                    on: { click: () => activateNode(node$.peek(), toggle) },
                  },
                  rs.h(
                    "span",
                    derived(node$, (n) => n.data.label),
                  ),
                  rs.h(
                    "span",
                    {
                      attrs: { "aria-hidden": "true" },
                      style: {
                        fontSize: "11px",
                        transform: derived(node$, (n) => (n.collapsed ? "rotate(0deg)" : "rotate(90deg)")),
                        transition: "transform 120ms ease",
                      },
                    },
                    "›",
                  ),
                ),
              stage: (rs, { node$, toggle }) => {
                const isActive$ = derived([node$, activeKey$], (n, a) => a === n.key);
                return rs.h(
                  "div",
                  {
                    attrs: {
                      "data-sidebar-kind": "stage",
                      "data-active": derived(isActive$, String),
                    },
                    style: {
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      width: "100%",
                      height: "26px",
                      margin: "0 6px",
                      padding: "0 6px",
                      borderRadius: "6px",
                      background: derived(isActive$, (a) => (a ? "var(--embra-fill-hover, #e8e8e8)" : "transparent")),
                      fontSize: "13px",
                      fontWeight: derived(isActive$, (a) => (a ? "550" : "450")),
                      cursor: "pointer",
                    },
                    on: { click: () => activateNode(node$.peek(), toggle) },
                  },
                  rs.h(
                    "span",
                    {
                      attrs: { "aria-hidden": "true" },
                      style: {
                        width: "12px",
                        fontSize: "11px",
                        opacity: "0.65",
                        transform: derived(node$, (n) => (n.collapsed ? "rotate(0deg)" : "rotate(90deg)")),
                        transition: "transform 120ms ease",
                      },
                    },
                    "›",
                  ),
                  rs.h(
                    "span",
                    { style: { flex: "1", overflow: "hidden", textOverflow: "ellipsis" } },
                    derived(node$, (n) => n.data.label),
                  ),
                );
              },
              scene: (rs, { node$, activeDepth$ }) => {
                const isActive$ = derived([node$, activeKey$], (n, a) => a === n.key);
                return rs.h(
                  "div",
                  {
                    attrs: { "data-sidebar-kind": "scene" },
                    style: {
                      display: "flex",
                      alignItems: "center",
                      width: "100%",
                      height: "100%",
                      paddingInlineStart: "17px",
                      paddingInlineEnd: "6px",
                    },
                  },
                  rs.h(
                    "div",
                    {
                      attrs: { "data-active": derived(isActive$, String) },
                      style: {
                        display: "flex",
                        alignItems: "center",
                        width: "100%",
                        height: "24px",
                        padding: "0 8px 0 10px",
                        borderLeft: derived(
                          activeDepth$,
                          (d) =>
                            `1px solid ${d >= 0 ? "var(--embra-accent, #fb4a1b)" : "var(--embra-border, #d9d9d9)"}`,
                        ),
                        borderRadius: "0 6px 6px 0",
                        background: derived(isActive$, (a) => (a ? "var(--embra-fill-hover, #e8e8e8)" : "transparent")),
                        color: derived(isActive$, (a) => (a ? "var(--embra-accent, #fb4a1b)" : "inherit")),
                        fontSize: "12.5px",
                        fontWeight: derived(isActive$, (a) => (a ? "500" : "400")),
                        cursor: "pointer",
                      },
                      on: { click: () => activeKey$.set(String(node$.peek().key)) },
                    },
                    derived(node$, (n) => n.data.label),
                  ),
                );
              },
            },
          }),
        );

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "8px", width: "240px", height: "380px" } },
          s.h(
            "div",
            { attrs: { "data-sidebar-active": "" }, style: { fontSize: "12px", opacity: "0.7" } },
            derived(activeKey$, (k) => `Active: ${k}`),
          ),
          s.h("div", { className: "embra-panel", style: { flex: "1", minHeight: "0", overflow: "hidden" } }, tree.el),
        );
      }),

    Playground: {
      controls: {
        indent: ctrl.number(16, { min: 8, max: 32, step: 4 }),
      },
      render: ({ indent }) =>
        view((s) => {
          const items$ = s.use(writable(buildWorkspaceTree(10, 10)));
          const query$ = s.use(writable(""));
          const filter$ = derived<string, TreeFilter<FileNode> | null>(query$, (q) => {
            const needle = q.trim().toLowerCase();
            if (!needle) return null;
            return (data) => (data.name.toLowerCase().includes(needle) ? "visible" : "recurse");
          });

          const tree = s.use(
            VirtualTree<FileNode>({
              items$,
              itemHeight: 26,
              filter$,
              ariaLabel: "Filterable workspace tree",
              renderRow: (rs, ctx) => renderExplorerRow(rs, ctx, indent, false),
            }),
          );

          return s.h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "8px", height: "380px" } },
            s.h(
              "div",
              { style: { display: "flex", gap: "8px", alignItems: "center" } },
              s.h("input", {
                type: "search",
                className: "embra-input",
                placeholder: "Filter files…",
                attrs: { "aria-label": "Filter files" },
                style: { flex: "1" },
                setup: (node, owner) => owner.use(bindValue(node, query$)),
              }),
              s.h(
                "button",
                { type: "button", className: "embra-btn", on: { click: () => tree.expandAll() } },
                "Expand All",
              ),
              s.h(
                "button",
                { type: "button", className: "embra-btn", on: { click: () => tree.collapseAll() } },
                "Collapse All",
              ),
            ),
            s.h("div", { className: "embra-panel", style: { flex: "1", minHeight: "0", overflow: "hidden" } }, tree.el),
          );
        }),
    },
  },
});
