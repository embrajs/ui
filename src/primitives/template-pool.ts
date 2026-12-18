import type { IDisposable } from "@embra/disposable";

/** Concrete template instance produced by a {@link TemplatePool} factory. */
export interface PooledTemplate<TData> extends IDisposable {
  /** Root DOM element of the pooled template instance. */
  readonly el: HTMLElement;
  /** Consumer-owned reactive bindings or metadata associated with `el`. */
  readonly data: TData;
}

/** Checked-out handle returned by {@link TemplatePool.acquire}. */
export interface TemplatePoolHandle<TData> {
  /** Template bucket identifier under which this handle is pooled. */
  readonly templateId: string;
  /** Root DOM element of the checked-out template instance. */
  readonly el: HTMLElement;
  /** Consumer-owned reactive bindings or metadata associated with `el`. */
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

interface PoolEntry<TData> extends TemplatePoolHandle<TData> {
  reused: boolean;
  connected: boolean;
  readonly dispose_: () => void;
  index_: number;
  pending_: boolean;
}

class TemplatePoolImpl<TData, TInit = void> implements TemplatePool<TData, TInit> {
  readonly create_: (templateId: string, init: TInit) => PooledTemplate<TData>;
  readonly max_: number;
  readonly idle_: Record<string, PoolEntry<TData>[]> = Object.create(null);
  readonly active_: PoolEntry<TData>[] = [];
  readonly pending_: PoolEntry<TData>[] = [];
  inTx_ = false;
  disposed_ = false;

  constructor(options: TemplatePoolOptions<TData, TInit>) {
    this.create_ = options.create;
    this.max_ = options.maxIdle ?? 16;
  }

  get activeCount(): number {
    return this.active_.length;
  }

  get idleCount(): number {
    let total = 0;
    for (const id in this.idle_) {
      total += this.idle_[id].length;
    }
    return total;
  }

  acquire(templateId: string, init?: TInit): TemplatePoolHandle<TData> {
    if (__DEV__ && this.disposed_) {
      throw new ReferenceError("TemplatePool: cannot acquire after dispose()");
    }
    const bucket = this.idle_[templateId];
    let entry = bucket?.pop();

    if (entry) {
      entry.reused = true;
      entry.connected = entry.pending_;
      entry.pending_ = false;
    } else {
      const item = this.create_(templateId, init as TInit);
      entry = {
        templateId,
        el: item.el,
        data: item.data,
        reused: false,
        connected: false,
        dispose_: item.dispose,
        index_: -1,
        pending_: false,
      };
    }

    entry.index_ = this.active_.length;
    this.active_.push(entry);
    return entry;
  }

  release(handle: TemplatePoolHandle<TData>): void {
    const entry = handle as PoolEntry<TData>;
    const idx = entry.index_;
    if (idx < 0 || this.active_[idx] !== entry) {
      if (__DEV__) {
        throw new Error("TemplatePool: handle is not active");
      }
      return;
    }
    const last = this.active_.pop() as PoolEntry<TData>;
    if (idx < this.active_.length) {
      this.active_[idx] = last;
      last.index_ = idx;
    }
    entry.index_ = -1;

    if (this.inTx_) {
      entry.pending_ = true;
      this.pending_.push(entry);
      this.pushIdle_(entry);
      return;
    }

    entry.el.remove();
    if ((this.idle_[entry.templateId]?.length ?? 0) >= this.max_) {
      entry.dispose_();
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
      for (let i = 0; i < this.pending_.length; i++) {
        const entry = this.pending_[i];
        if (entry.pending_) {
          entry.pending_ = false;
          entry.el.remove();
        }
      }
      this.pending_.length = 0;
      this.trimIdle_();
    }
  }

  dispose(): void {
    if (this.disposed_) return;
    this.disposed_ = true;
    for (let i = 0; i < this.active_.length; i++) {
      const entry = this.active_[i];
      entry.index_ = -1;
      entry.el.remove();
      entry.dispose_();
    }
    this.active_.length = 0;
    for (const id in this.idle_) {
      const bucket = this.idle_[id];
      for (let i = 0; i < bucket.length; i++) {
        bucket[i].el.remove();
        bucket[i].dispose_();
      }
      delete this.idle_[id];
    }
    this.pending_.length = 0;
  }

  pushIdle_(entry: PoolEntry<TData>): void {
    let bucket = this.idle_[entry.templateId];
    if (!bucket) {
      bucket = [];
      this.idle_[entry.templateId] = bucket;
    }
    bucket.push(entry);
  }

  trimIdle_(): void {
    for (const id in this.idle_) {
      const bucket = this.idle_[id];
      if (bucket.length > this.max_) {
        const cut = bucket.length - this.max_;
        for (let i = 0; i < cut; i++) {
          bucket[i].el.remove();
          bucket[i].dispose_();
        }
        bucket.splice(0, cut);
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
