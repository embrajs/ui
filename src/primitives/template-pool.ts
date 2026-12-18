import type { IDisposable } from "@embra/disposable";

/** Concrete template instance produced by a {@link TemplatePool} factory. */
export interface PooledTemplate<TData> extends IDisposable {
  readonly el: HTMLElement;
  readonly data: TData;
}

/** Checked-out handle returned by {@link TemplatePool.acquire}. */
export interface TemplatePoolHandle<TData> {
  readonly templateId: string;
  readonly el: HTMLElement;
  readonly data: TData;
  /** `true` when recycled from the idle cache instead of freshly created. */
  readonly reused: boolean;
  /** `true` when recycled mid-`transact()` while still connected to its parent container. */
  readonly connected: boolean;
}

/** Options for {@link TemplatePool}. */
export interface TemplatePoolOptions<TData> {
  /** Factory creating a new template DOM subtree and associated data for `templateId`. */
  readonly create: (templateId: string) => PooledTemplate<TData>;
  /** Maximum idle templates retained per `templateId`. Defaults to `16`. */
  readonly maxIdle?: number;
}

interface PoolEntry<TData> {
  readonly templateId: string;
  readonly template: PooledTemplate<TData>;
}

/**
 * Transactional DOM template pool combining same-frame connected reuse (`transact`)
 * with bounded idle capacity (`maxIdle`) and deterministic disposal.
 */
export class TemplatePool<TData> implements IDisposable {
  readonly #create: (templateId: string) => PooledTemplate<TData>;
  readonly #maxIdle: number;
  readonly #idle = new Map<string, PoolEntry<TData>[]>();
  readonly #active = new Set<PoolEntry<TData>>();
  readonly #entryByHandle = new Map<TemplatePoolHandle<TData>, PoolEntry<TData>>();
  readonly #pendingRemoval = new Set<PoolEntry<TData>>();
  #inTransaction = false;
  #disposed = false;

  constructor(options: TemplatePoolOptions<TData>) {
    this.#create = options.create;
    this.#maxIdle = options.maxIdle ?? 16;
  }

  /** Number of currently checked-out templates. */
  get activeCount(): number {
    return this.#active.size;
  }

  /** Total number of idle templates cached across all template IDs. */
  get idleCount(): number {
    let total = 0;
    for (const bucket of this.#idle.values()) {
      total += bucket.length;
    }
    return total;
  }

  /** Acquire a template for `templateId`, reusing an idle instance when available. */
  acquire(templateId: string): TemplatePoolHandle<TData> {
    if (__DEV__ && this.#disposed) {
      throw new ReferenceError("TemplatePool: cannot acquire after dispose()");
    }
    const bucket = this.#idle.get(templateId);
    let entry = bucket?.pop();
    let reused = false;
    let connected = false;

    if (entry) {
      reused = true;
      connected = this.#pendingRemoval.delete(entry);
    } else {
      entry = { templateId, template: this.#create(templateId) };
    }

    this.#active.add(entry);
    const handle: TemplatePoolHandle<TData> = {
      templateId,
      el: entry.template.el,
      data: entry.template.data,
      reused,
      connected,
    };
    this.#entryByHandle.set(handle, entry);
    return handle;
  }

  /** Release a previously acquired handle back to the pool. */
  release(handle: TemplatePoolHandle<TData>): void {
    const entry = this.#entryByHandle.get(handle);
    if (!entry) {
      if (__DEV__) {
        throw new Error("TemplatePool: handle is not active");
      }
      return;
    }
    this.#entryByHandle.delete(handle);
    this.#active.delete(entry);

    if (this.#inTransaction) {
      this.#pendingRemoval.add(entry);
      this.#pushIdle(entry);
      return;
    }

    entry.template.el.remove();
    if (this.#getIdleSize(entry.templateId) >= this.#maxIdle) {
      entry.template.dispose();
    } else {
      this.#pushIdle(entry);
    }
  }

  /**
   * Batch releases and acquisitions so templates released and immediately re-acquired
   * in the same frame stay connected in DOM without remove/re-append thrash.
   */
  transact(fn: () => void): void {
    if (__DEV__ && this.#inTransaction) {
      throw new Error("TemplatePool: nested transact() is not allowed");
    }
    this.#inTransaction = true;
    try {
      fn();
    } finally {
      this.#inTransaction = false;
      for (const entry of this.#pendingRemoval) {
        entry.template.el.remove();
      }
      this.#pendingRemoval.clear();
      this.#trimIdle();
    }
  }

  /** Dispose all idle and active templates and remove their DOM nodes. */
  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    for (const entry of this.#active) {
      entry.template.el.remove();
      entry.template.dispose();
    }
    this.#active.clear();
    this.#entryByHandle.clear();
    for (const bucket of this.#idle.values()) {
      for (let i = 0; i < bucket.length; i++) {
        bucket[i].template.el.remove();
        bucket[i].template.dispose();
      }
    }
    this.#idle.clear();
    this.#pendingRemoval.clear();
  }

  #getIdleSize(templateId: string): number {
    return this.#idle.get(templateId)?.length ?? 0;
  }

  #pushIdle(entry: PoolEntry<TData>): void {
    let bucket = this.#idle.get(entry.templateId);
    if (!bucket) {
      bucket = [];
      this.#idle.set(entry.templateId, bucket);
    }
    bucket.push(entry);
  }

  #trimIdle(): void {
    for (const bucket of this.#idle.values()) {
      if (bucket.length > this.#maxIdle) {
        const excess = bucket.splice(0, bucket.length - this.#maxIdle);
        for (let i = 0; i < excess.length; i++) {
          excess[i].template.el.remove();
          excess[i].template.dispose();
        }
      }
    }
  }
}
