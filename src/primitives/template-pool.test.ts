import { el } from "@embra/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setDevMode } from "../../test/setup";
import { templatePool } from "./template-pool";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("TemplatePool", () => {
  it("reuses idle templates, keeps nodes connected across transact(), and enforces maxIdle", () => {
    let created = 0;
    const disposed: number[] = [];
    const host = el("div");
    document.body.append(host);

    const pool = templatePool<number>({
      maxIdle: 1,
      create: (id) => {
        const num = ++created;
        const node = el("div", { attrs: { "data-id": `${id}-${num}` } });
        return {
          el: node,
          data: num,
          dispose: () => disposed.push(num),
        };
      },
    });

    const h1 = pool.acquire("row");
    const h2 = pool.acquire("row");
    host.append(h1.el, h2.el);
    expect(h1.reused).toBe(false);
    expect(h1.connected).toBe(false);
    expect(pool.activeCount).toBe(2);
    expect(pool.idleCount).toBe(0);

    // Transactional release + immediate re-acquire stays connected in DOM!
    let h3!: ReturnType<typeof pool.acquire>;
    pool.transact(() => {
      pool.release(h1);
      pool.release(h2);
      h3 = pool.acquire("row");
    });

    expect(h3.reused).toBe(true);
    expect(h3.connected).toBe(true);
    expect(h3.el).toBe(h2.el);
    expect(host.contains(h3.el)).toBe(true);
    expect(host.contains(h1.el)).toBe(false);
    expect(pool.activeCount).toBe(1);
    expect(pool.idleCount).toBe(1);

    // Non-transactional release trims excess above maxIdle (1)
    const h4 = pool.acquire("row");
    expect(h4.reused).toBe(true);
    expect(h4.connected).toBe(false);
    const h5 = pool.acquire("row");
    expect(h5.reused).toBe(false);
    pool.release(h3);
    pool.release(h4); // exceeds maxIdle=1 -> disposed
    expect(disposed).toEqual([h4.data]);

    // Transact trims excess idle templates at end
    const h6 = pool.acquire("row");
    const h7 = pool.acquire("row");
    pool.transact(() => {
      pool.release(h5);
      pool.release(h6);
      pool.release(h7);
    });
    expect(pool.idleCount).toBe(1);
    expect(disposed.length).toBe(3);

    // Dispose cleans up both active and idle templates
    const activeBeforeDispose = pool.acquire("other");
    host.append(activeBeforeDispose.el);
    pool.dispose();
    expect(host.contains(activeBeforeDispose.el)).toBe(false);
    expect(pool.activeCount).toBe(0);
    expect(pool.idleCount).toBe(0);
    // Idempotent dispose
    pool.dispose();
  });

  it("enforces __DEV__ guards and degrades safely in production", () => {
    const create = vi.fn(() => ({ el: el("div"), data: null, dispose: () => {} }));
    const pool = templatePool<null>({ create });

    const h = pool.acquire("a");
    expect(() =>
      pool.transact(() => {
        pool.transact(() => {});
      }),
    ).toThrow(/nested transact/);

    pool.release(h);
    expect(() => pool.release(h)).toThrow(/not active/);

    pool.dispose();
    expect(() => pool.acquire("a")).toThrow(ReferenceError);

    // Typed init parameter forwarded to create()
    const initPool = templatePool<string, number>({
      create: (id, idx) => ({ el: el("div"), data: `${id}:${idx}`, dispose: () => {} }),
    });
    const ih = initPool.acquire("row", 42);
    expect(ih.data).toBe("row:42");
    initPool.dispose();

    setDevMode(false);
    const prodPool = templatePool<null>({ create });
    const p = prodPool.acquire("a");
    prodPool.release(p);
    // Double release in production is a safe no-op
    expect(() => prodPool.release(p)).not.toThrow();
    prodPool.dispose();
  });
});
