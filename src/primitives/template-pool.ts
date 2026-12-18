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
export interface TemplatePoolOptions<TData, TInit = void> {
  /** Factory creating a new template DOM subtree and associated data for `templateId`. */
  readonly create: (templateId: string, init: TInit) => PooledTemplate<TData>;
  /** Maximum idle templates retained per `templateId`. Defaults to `16`. */
  readonly maxIdle?: number;
}

/**
 * Transactional DOM template pool combining same-frame connected reuse (`transact`)
 * with bounded idle capacity (`maxIdle`) and deterministic disposal.
 */
export interface TemplatePool<TData, TInit = void> extends IDisposable {
  /** Number of currently checked-out templates. */
  readonly activeCount: number;
  /** Total number of idle templates cached across all template IDs. */
  readonly idleCount: number;
  /** Acquire a template for `templateId`, reusing an idle instance when available. */
  acquire(templateId: string, ...args: TInit extends void ? [init?: TInit] : [init: TInit]): TemplatePoolHandle<TData>;
  /** Release a previously acquired handle back to the pool. */
  release(handle: TemplatePoolHandle<TData>): void;
  /**
   * Batch releases and acquisitions so templates released and immediately re-acquired
   * in the same frame stay connected in DOM without remove/re-append thrash.
   */
  transact(fn: () => void): void;
}

interface PoolEntry<TData> {
  readonly id_: string;
  readonly item_: PooledTemplate<TData>;
}

class TemplatePoolImpl<TData, TInit = void> implements TemplatePool<TData, TInit> {
  readonly create_: (templateId: string, init: TInit) => PooledTemplate<TData>;
  readonly max_: number;
  readonly idle_ = new Map<string, PoolEntry<TData>[]>();
  readonly active_ = new Set<PoolEntry<TData>>();
  readonly handles_ = new Map<TemplatePoolHandle<TData>, PoolEntry<TData>>();
  readonly pending_ = new Set<PoolEntry<TData>>();
  inTx_ = false;
  disposed_ = false;

  constructor(options: TemplatePoolOptions<TData, TInit>) {
    this.create_ = options.create;
    this.max_ = options.maxIdle ?? 16;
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

  acquire(templateId: string, init?: TInit): TemplatePoolHandle<TData> {
    if (__DEV__ && this.disposed_) {
      throw new ReferenceError("TemplatePool: cannot acquire after dispose()");
    }
    const bucket = this.idle_.get(templateId);
    let entry = bucket?.pop();
    let reused = false;
    let connected = false;

    if (entry) {
      reused = true;
      connected = this.pending_.delete(entry);
    } else {
      entry = { id_: templateId, item_: this.create_(templateId, init as TInit) };
    }

    this.active_.add(entry);
    const handle: TemplatePoolHandle<TData> = {
      templateId,
      el: entry.item_.el,
      data: entry.item_.data,
      reused,
      connected,
    };
    this.handles_.set(handle, entry);
    return handle;
  }

  release(handle: TemplatePoolHandle<TData>): void {
    const entry = this.handles_.get(handle);
    if (!entry) {
      if (__DEV__) {
        throw new Error("TemplatePool: handle is not active");
      }
      return;
    }
    this.handles_.delete(handle);
    this.active_.delete(entry);

    if (this.inTx_) {
      this.pending_.add(entry);
      this.pushIdle_(entry);
      return;
    }

    entry.item_.el.remove();
    if ((this.idle_.get(entry.id_)?.length ?? 0) >= this.max_) {
      entry.item_.dispose();
    } else {
      this.pushIdle_(entry);
    }
  }

  transact(fn: () => void): void {
    if (__DEV__ && this.inTx_) {
      throw new Error("TemplatePool: nested transact() is not allowed");
    }
    this.inTx_ = true;
    try {
      fn();
    } finally {
      this.inTx_ = false;
      for (const entry of this.pending_) {
        entry.item_.el.remove();
      }
      this.pending_.clear();
      this.trimIdle_();
    }
  }

  dispose(): void {
    if (this.disposed_) return;
    this.disposed_ = true;
    for (const entry of this.active_) {
      entry.item_.el.remove();
      entry.item_.dispose();
    }
    this.active_.clear();
    this.handles_.clear();
    for (const bucket of this.idle_.values()) {
      for (let i = 0; i < bucket.length; i++) {
        bucket[i].item_.el.remove();
        bucket[i].item_.dispose();
      }
    }
    this.idle_.clear();
    this.pending_.clear();
  }

  pushIdle_(entry: PoolEntry<TData>): void {
    let bucket = this.idle_.get(entry.id_);
    if (!bucket) {
      bucket = [];
      this.idle_.set(entry.id_, bucket);
    }
    bucket.push(entry);
  }

  trimIdle_(): void {
    for (const bucket of this.idle_.values()) {
      if (bucket.length > this.max_) {
        const excess = bucket.splice(0, bucket.length - this.max_);
        for (let i = 0; i < excess.length; i++) {
          excess[i].item_.el.remove();
          excess[i].item_.dispose();
        }
      }
    }
  }
}

/**
 * Create a transactional DOM template pool combining same-frame connected reuse (`transact`)
 * with bounded idle capacity (`maxIdle`) and deterministic disposal.
 */
export function templatePool<TData, TInit = void>(
  options: TemplatePoolOptions<TData, TInit>,
): TemplatePool<TData, TInit> {
  return new TemplatePoolImpl(options);
}
