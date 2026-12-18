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

/** Options for {@link templatePool}. */
export interface TemplatePoolOptions<TData> {
  /** Factory creating a new template DOM subtree and associated data for `templateId`. */
  readonly create: (templateId: string) => PooledTemplate<TData>;
  /** Maximum idle templates retained per `templateId`. Defaults to `16`. */
  readonly maxIdle?: number;
}

/**
 * Transactional DOM template pool combining same-frame connected reuse (`transact`)
 * with bounded idle capacity (`maxIdle`) and deterministic disposal.
 */
export interface TemplatePool<TData> extends IDisposable {
  /** Number of currently checked-out templates. */
  readonly activeCount: number;
  /** Total number of idle templates cached across all template IDs. */
  readonly idleCount: number;
  /** Acquire a template for `templateId`, reusing an idle instance when available. */
  acquire(templateId: string): TemplatePoolHandle<TData>;
  /** Release a previously acquired handle back to the pool. */
  release(handle: TemplatePoolHandle<TData>): void;
  /**
   * Batch releases and acquisitions so templates released and immediately re-acquired
   * in the same frame stay connected in DOM without remove/re-append thrash.
   */
  transact(fn: () => void): void;
}

interface PoolEntry<TData> {
  readonly templateId: string;
  readonly template: PooledTemplate<TData>;
}

class TemplatePoolImpl<TData> implements TemplatePool<TData> {
  readonly create_: (templateId: string) => PooledTemplate<TData>;
  readonly maxIdle_: number;
  readonly idle_ = new Map<string, PoolEntry<TData>[]>();
  readonly active_ = new Set<PoolEntry<TData>>();
  readonly entryByHandle_ = new Map<TemplatePoolHandle<TData>, PoolEntry<TData>>();
  readonly pendingRemoval_ = new Set<PoolEntry<TData>>();
  inTransaction_ = false;
  disposed_ = false;

  constructor(options: TemplatePoolOptions<TData>) {
    this.create_ = options.create;
    this.maxIdle_ = options.maxIdle ?? 16;
  }

  get activeCount(): number {
    return this.active_.size;
  }

  get idleCount(): number {
    let total = 0;
    for (const bucket of this.idle_.values()) {
      total += bucket.length;
    }
    return total;
  }

  acquire(templateId: string): TemplatePoolHandle<TData> {
    if (__DEV__ && this.disposed_) {
      throw new ReferenceError("TemplatePool: cannot acquire after dispose()");
    }
    const bucket = this.idle_.get(templateId);
    let entry = bucket?.pop();
    let reused = false;
    let connected = false;

    if (entry) {
      reused = true;
      connected = this.pendingRemoval_.delete(entry);
    } else {
      entry = { templateId, template: this.create_(templateId) };
    }

    this.active_.add(entry);
    const handle: TemplatePoolHandle<TData> = {
      templateId,
      el: entry.template.el,
      data: entry.template.data,
      reused,
      connected,
    };
    this.entryByHandle_.set(handle, entry);
    return handle;
  }

  release(handle: TemplatePoolHandle<TData>): void {
    const entry = this.entryByHandle_.get(handle);
    if (!entry) {
      if (__DEV__) {
        throw new Error("TemplatePool: handle is not active");
      }
      return;
    }
    this.entryByHandle_.delete(handle);
    this.active_.delete(entry);

    if (this.inTransaction_) {
      this.pendingRemoval_.add(entry);
      this.pushIdle_(entry);
      return;
    }

    entry.template.el.remove();
    if (this.getIdleSize_(entry.templateId) >= this.maxIdle_) {
      entry.template.dispose();
    } else {
      this.pushIdle_(entry);
    }
  }

  transact(fn: () => void): void {
    if (__DEV__ && this.inTransaction_) {
      throw new Error("TemplatePool: nested transact() is not allowed");
    }
    this.inTransaction_ = true;
    try {
      fn();
    } finally {
      this.inTransaction_ = false;
      for (const entry of this.pendingRemoval_) {
        entry.template.el.remove();
      }
      this.pendingRemoval_.clear();
      this.trimIdle_();
    }
  }

  dispose(): void {
    if (this.disposed_) return;
    this.disposed_ = true;
    for (const entry of this.active_) {
      entry.template.el.remove();
      entry.template.dispose();
    }
    this.active_.clear();
    this.entryByHandle_.clear();
    for (const bucket of this.idle_.values()) {
      for (let i = 0; i < bucket.length; i++) {
        bucket[i].template.el.remove();
        bucket[i].template.dispose();
      }
    }
    this.idle_.clear();
    this.pendingRemoval_.clear();
  }

  getIdleSize_(templateId: string): number {
    return this.idle_.get(templateId)?.length ?? 0;
  }

  pushIdle_(entry: PoolEntry<TData>): void {
    let bucket = this.idle_.get(entry.templateId);
    if (!bucket) {
      bucket = [];
      this.idle_.set(entry.templateId, bucket);
    }
    bucket.push(entry);
  }

  trimIdle_(): void {
    for (const bucket of this.idle_.values()) {
      if (bucket.length > this.maxIdle_) {
        const excess = bucket.splice(0, bucket.length - this.maxIdle_);
        for (let i = 0; i < excess.length; i++) {
          excess[i].template.el.remove();
          excess[i].template.dispose();
        }
      }
    }
  }
}

/**
 * Create a transactional DOM template pool combining same-frame connected reuse (`transact`)
 * with bounded idle capacity (`maxIdle`) and deterministic disposal.
 */
export function templatePool<TData>(options: TemplatePoolOptions<TData>): TemplatePool<TData> {
  return new TemplatePoolImpl(options);
}
