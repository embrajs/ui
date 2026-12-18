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
} from "../dist/index.mjs";
import {
  computeScrollbarMetrics,
  computeScrollCompression,
  createAriaLive,
  createScrollable,
  focusTrap,
  layout1d,
  layout2d,
  RangeMap,
  rovingFocus,
  SafeTriangle,
  Sash,
  Scrollbar,
  TemplatePool,
  type TreeItem,
  TreeModel,
} from "../dist/primitives.mjs";

// Primitives type checks
const live = createAriaLive();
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
const _tri = new SafeTriangle(0, 0, { top: 10, left: 10, width: 50, height: 24 });
const _inTri: boolean = _tri.contains(15, 15);

const rm = new RangeMap();
rm.resetUniform(100, 24);
const _pos: number = rm.positionAt(10);

const pool = new TemplatePool<string>({
  create: () => ({ el: document.createElement("div"), data: "x", dispose: () => {} }),
});
pool.dispose();

const _comp = computeScrollCompression(2_000_000, 500);
const _sbMetrics = computeScrollbarMetrics({ visibleSize: 200, scrollSize: 1000, scrollPosition: 0 });
const scrollable = createScrollable({ smoothScrollDuration: 120 });
scrollable.dispose();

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

const treeModel = new TreeModel<string>();
treeModel.dispose();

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
vl.dispose();

const treeItems$ = writable<readonly TreeItem<string>[]>([{ key: "a", data: "A" }]);
const vt = VirtualTree({
  items$: treeItems$,
  itemHeight: 24,
  renderNode: (s, { node$ }) =>
    s.h(
      "span",
      derived(node$, (n) => n.data),
    ),
});
vt.dispose();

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

void [_activeIdx, _l1, _l2, _inTri, _pos, _comp, _sbMetrics];
