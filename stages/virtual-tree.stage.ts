import { bindValue, view } from "@embra/dom";
import { derived, writable } from "@embra/reactivity";
import { ctrl, defineStage } from "@embra/stage";
import { VirtualTree } from "@embra/ui";
import type { TreeFilter, TreeItem } from "@embra/ui/primitives";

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
            renderNode: (rs, { node$ }) =>
              rs.h(
                "span",
                {
                  style: {
                    fontWeight: derived(node$, (n) => (n.data.kind === "dir" ? "500" : "400")),
                  },
                },
                derived(node$, (n) => n.data.name),
              ),
          }),
        );

        return s.h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "8px", height: "380px" } },
          s.h(
            "div",
            { style: { display: "flex", gap: "8px" } },
            s.h("button", { type: "button", on: { click: () => tree.expandAll() } }, "Expand All"),
            s.h("button", { type: "button", on: { click: () => tree.collapseAll() } }, "Collapse All"),
          ),
          s.h("div", { style: { flex: "1", minHeight: "0" } }, tree.el),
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
              indent: indent.peek(),
              filter$,
              ariaLabel: "Filterable workspace tree",
              renderNode: (rs, { node$ }) =>
                rs.h(
                  "span",
                  derived(node$, (n) => n.data.name),
                ),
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
                placeholder: "Filter files…",
                attrs: { "aria-label": "Filter files" },
                style: { flex: "1", padding: "4px 8px" },
                setup: (node, owner) => owner.use(bindValue(node, query$)),
              }),
              s.h("button", { type: "button", on: { click: () => tree.expandAll() } }, "Expand All"),
              s.h("button", { type: "button", on: { click: () => tree.collapseAll() } }, "Collapse All"),
            ),
            s.h("div", { style: { flex: "1", minHeight: "0" } }, tree.el),
          );
        }),
    },
  },
});
