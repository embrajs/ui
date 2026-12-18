import { derived, writable } from "@embra/reactivity";
import {
  HoverGroup,
  Overlay,
  Popover,
  Resizable,
  ScrollArea,
  SplitView,
  Tooltip,
  VirtualList,
  VirtualTree,
} from "@embra/ui";
import {
  ariaLive,
  computeScrollbarMetrics,
  computeScrollCompression,
  focusTrap,
  layout1d,
  layout2d,
  rangeMap,
  rovingFocus,
  Sash,
  Scrollbar,
  safeTriangle,
  scrollable,
  type TreeItem,
  templatePool,
  treeModel,
} from "@embra/ui/primitives";

// Primitives type checks
const live = ariaLive();
live.alert("ok");
live.status("ok");
live.dispose();

const host = document.createElement("div");
const stopTrap = focusTrap(host);
stopTrap();
const roving = rovingFocus(host, { orientation: "horizontal" });
const _activeIdx: number = roving.activeIndex$.peek();
roving.dispose();

const _l1 = layout1d(400, 100, { offset: 20, size: 40, position: "before" });
const _l2 = layout2d(
  { top: 0, left: 0, width: 800, height: 600 },
  { width: 120, height: 40 },
  { top: 10, left: 10, width: 50, height: 24 },
);
const _tri = safeTriangle(0, 0, { top: 10, left: 10, width: 50, height: 24 });
const _inTri: boolean = _tri.contains(15, 15);

const rm = rangeMap();
rm.reset(100, 24);
rm.reset(10, (i) => 20 + i);
const _pos: number = rm.positionAt(10);

const pool = templatePool<string>({
  create: () => ({ el: document.createElement("div"), data: "x", dispose: () => {} }),
});
pool.dispose();

const _comp = computeScrollCompression(2_000_000, 500);
const _sbMetrics = computeScrollbarMetrics({ visibleSize: 200, scrollSize: 1000, scrollPosition: 0 });
const scroller = scrollable({ smoothScrollDuration: 120 });
scroller.dispose();

const num$ = writable(0);
const sb = Scrollbar({
  orientation: "vertical",
  visibleSize$: num$,
  scrollSize$: num$,
  scrollPosition$: num$,
  onScrollTo: () => {},
});
sb.dispose();

const sash = Sash({ orientation: "vertical", position$: num$, onChange: () => {} });
sash.dispose();

const model = treeModel<string>();
const _isAnc: boolean = model.isAncestor("a", "b");
const _ancs = model.getAncestors("b");
model.dispose();

// Widgets type checks
const sa = ScrollArea({ vertical: "auto", shadows: true });
sa.dispose();

const items$ = writable([{ id: "1", name: "alpha" }]);
const vl = VirtualList({
  items$,
  itemHeight: 28,
  getKey: (item) => item.id,
  renderRow: (s, { item$ }) =>
    s.h(
      "span",
      derived(item$, (it) => it.name),
    ),
});
const _vlIdx: number = vl.indexAt(0);
vl.dispose();

const treeItems$ = writable<readonly TreeItem<string>[]>([{ key: "a", data: "A" }]);
const vt = VirtualTree({
  items$: treeItems$,
  itemHeight: 24,
  renderRow: (s, { node$, activeDepth$ }) =>
    s.h(
      "span",
      { attrs: { "data-active-depth": derived(activeDepth$, String) } },
      derived(node$, (n) => n.data),
    ),
});
const _vtFocused = vt.focusedKey$.peek();
const _vtScope = vt.activeScopeKey$.peek();
const _vtSticky = vt.stickyNodes$.peek();
vt.dispose();

const vtMulti = VirtualTree({
  items$: treeItems$,
  itemHeight: (n) => (n.depth === 0 ? 32 : 24),
  getTemplateId: () => "item",
  templates: {
    item: (s, { node$ }) =>
      s.h(
        "span",
        derived(node$, (n) => n.data),
      ),
  },
});
vtMulti.dispose();

const open$ = writable(false);
const rect$ = writable<{ top: number; left: number; width: number; height: number } | null>(null);
const side$ = writable<"top" | "bottom">("bottom");
const ov = Overlay({ anchor: rect$, open$, side: side$, render: (s) => s.h("div", "hi") });
ov.dispose();

const pop = Popover({ trigger: host, render: (s) => s.h("div", "pop") });
pop.dispose();

const group = HoverGroup();
const tip = Tooltip(host, { content: "hello", group, interactive: true });
tip.dispose();
group.dispose();

const sv = SplitView({ panes: [{ el: host, minSize: 50 }] });
sv.dispose();

const rz = Resizable({ width: 200, height: 150 });
rz.dispose();

void [_activeIdx, _l1, _l2, _inTri, _pos, _comp, _sbMetrics, _isAnc, _ancs, _vlIdx, _vtFocused, _vtScope, _vtSticky];
