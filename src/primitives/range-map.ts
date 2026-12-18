/** Inclusive-start, exclusive-end index range. */
export interface IndexRange {
  /** Inclusive starting item index. */
  readonly start: number;
  /** Exclusive ending item index. */
  readonly end: number;
}

/**
 * Hybrid uniform + Fenwick-tree variable-size offset map supporting O(1) uniform
 * and O(log N) variable offset queries, range lookups, and single-item updates.
 */
export interface RangeMap {
  /** Total number of items. */
  readonly count: number;
  /** Total pixel size including `paddingTop`. */
  readonly totalSize: number;
  /** Leading offset in pixels before item `0`. */
  paddingTop: number;
  /** Replace `deleteCount` items starting at `index` with `sizes`. */
  splice(index: number, deleteCount: number, sizes?: readonly number[]): void;
  /** Reset the map to `count` items using a uniform `size` (O(1)) or per-index callback (O(N), zero intermediate array). */
  reset(count: number, size: number | ((index: number) => number)): void;
  /** Update a single item's size in O(log N) time. Returns `true` if the size actually changed. */
  setSize(index: number, size: number): boolean;
  /** Return the size of the item at `index` in O(1) time, or `-1` if out of bounds. */
  sizeAt(index: number): number;
  /** Return the start offset of the item at `index`, or `-1` if out of bounds. */
  positionAt(index: number): number;
  /**
   * Return the index of the item covering `position`.
   * Returns `-1` when `position < 0` or the map is empty, and `count` when `position >= totalSize`.
   */
  indexAt(position: number): number;
  /** Return the exclusive end index after `position`, clamped to `count`. */
  indexAfter(position: number): number;
  /** Return the `[start, end)` range of items intersecting `[startPos, endPos)`. */
  range(startPos: number, endPos: number): IndexRange;
}

function ensureBuf(buf: Float64Array | null, needed: number): Float64Array {
  if (buf && buf.length >= needed && buf.length <= needed * 4 + 64) return buf;
  return new Float64Array(buf && buf.length < needed ? Math.max(needed, buf.length * 2) : needed);
}

class RangeMapImpl implements RangeMap {
  count = 0;
  totalSize: number;

  paddingTop_: number;
  uniform_ = -1;
  sizes_: Float64Array | null = null;
  bit_: Float64Array | null = null;
  maxBit_ = 0;

  constructor(paddingTop = 0) {
    this.paddingTop_ = paddingTop;
    this.totalSize = paddingTop;
  }

  get paddingTop(): number {
    return this.paddingTop_;
  }

  set paddingTop(value: number) {
    const delta = value - this.paddingTop_;
    if (delta === 0) return;
    this.paddingTop_ = value;
    this.totalSize += delta;
  }

  splice(index: number, deleteCount: number, sizes: readonly number[] = []): void {
    const ci = index < 0 ? 0 : Math.min(index, this.count);
    const cd = deleteCount < 0 ? 0 : Math.min(deleteCount, this.count - ci);
    const ins = sizes.length;
    const nextCount = this.count - cd + ins;

    if (nextCount === 0) {
      this.reset(0, 0);
      return;
    }

    if (this.sizes_ === null) {
      const target = this.count - cd > 0 ? this.uniform_ : sizes[0];
      let allSame = true;
      for (let i = 0; i < ins; i++) {
        if (sizes[i] !== target) {
          allSame = false;
          break;
        }
      }
      if (allSame) {
        this.reset(nextCount, target);
        return;
      }
      this.promote_();
    }

    const prev = this.sizes_ as Float64Array;
    const next = ensureBuf(prev, nextCount);
    if (next === prev) {
      if (ci + cd < this.count && ins !== cd) {
        prev.copyWithin(ci + ins, ci + cd, this.count);
      }
      prev.set(sizes, ci);
    } else {
      if (ci > 0) next.set(prev.subarray(0, ci), 0);
      next.set(sizes, ci);
      if (ci + cd < this.count) next.set(prev.subarray(ci + cd, this.count), ci + ins);
      this.sizes_ = next;
    }
    this.count = nextCount;
    this.rebuildBit_();
  }

  reset(count: number, size: number | ((index: number) => number)): void {
    if (count <= 0 || typeof size === "number") {
      this.sizes_ = null;
      this.bit_ = null;
      this.maxBit_ = 0;
      if (count <= 0) {
        this.count = 0;
        this.uniform_ = -1;
        this.totalSize = this.paddingTop_;
      } else {
        this.count = count;
        this.uniform_ = size as number;
        this.totalSize = this.paddingTop_ + count * (size as number);
      }
      return;
    }
    this.count = count;
    this.uniform_ = -1;
    this.sizes_ = ensureBuf(this.sizes_, count);
    this.rebuildBit_(size);
  }

  setSize(index: number, size: number): boolean {
    if (index < 0 || index >= this.count) return false;
    if (this.sizes_ === null) {
      if (this.uniform_ === size) return false;
      if (this.count === 1) {
        this.uniform_ = size;
        this.totalSize = this.paddingTop_ + size;
        return true;
      }
      const promoted = this.promote_();
      promoted[index] = size;
      this.rebuildBit_();
      return true;
    }
    const sizes = this.sizes_;
    const prev = sizes[index];
    if (prev === size) return false;
    const delta = size - prev;
    sizes[index] = size;
    this.totalSize += delta;
    const bit = this.bit_ as Float64Array;
    const n = this.count;
    for (let k = index + 1; k <= n; k += k & -k) {
      bit[k] += delta;
    }
    return true;
  }

  sizeAt(index: number): number {
    if (index < 0 || index >= this.count) return -1;
    return this.sizes_ === null ? this.uniform_ : this.sizes_[index];
  }

  positionAt(index: number): number {
    if (index < 0 || index >= this.count) return -1;
    if (this.sizes_ === null) return this.paddingTop_ + index * this.uniform_;
    let sum = this.paddingTop_;
    const bit = this.bit_ as Float64Array;
    for (let k = index; k > 0; k -= k & -k) {
      sum += bit[k];
    }
    return sum;
  }

  indexAt(position: number): number {
    if (position < 0 || this.count === 0) return -1;
    if (position < this.paddingTop_) return 0;
    if (position >= this.totalSize) return this.count;
    const target = position - this.paddingTop_;
    if (this.sizes_ === null) {
      return Math.min(Math.floor(target / this.uniform_), this.count - 1);
    }
    const bit = this.bit_ as Float64Array;
    const n = this.count;
    let idx = 0;
    let acc = 0;
    for (let step = this.maxBit_; step > 0; step >>= 1) {
      const next = idx + step;
      if (next <= n && acc + bit[next] <= target) {
        acc += bit[next];
        idx = next;
      }
    }
    return idx;
  }

  indexAfter(position: number): number {
    const idx = this.indexAt(position);
    return idx < 0 ? 0 : Math.min(idx + 1, this.count);
  }

  range(startPos: number, endPos: number): IndexRange {
    if (this.count === 0 || endPos <= startPos || endPos <= this.paddingTop_ || startPos >= this.totalSize) {
      return { start: 0, end: 0 };
    }
    const start = Math.min(this.indexAt(Math.max(startPos, 0)), this.count);
    const end = this.indexAfter(Math.max(0, endPos - 1e-6));
    return { start, end: Math.max(end, start) };
  }

  promote_(): Float64Array {
    const n = this.count;
    const sizes = (this.sizes_ = new Float64Array(n));
    sizes.fill(this.uniform_, 0, n);
    this.uniform_ = -1;
    return sizes;
  }

  rebuildBit_(getSize?: (index: number) => number): void {
    const n = this.count;
    const sizes = this.sizes_ as Float64Array;
    const bit = (this.bit_ = ensureBuf(this.bit_, n + 1));
    bit.fill(0, 0, n + 1);
    let total = 0;
    for (let i = 1; i <= n; i++) {
      const s = getSize ? (sizes[i - 1] = getSize(i - 1)) : sizes[i - 1];
      total += s;
      bit[i] += s;
      const parent = i + (i & -i);
      if (parent <= n) bit[parent] += bit[i];
    }
    this.totalSize = this.paddingTop_ + total;
    let p = 1;
    while (p << 1 <= n) p <<= 1;
    this.maxBit_ = p;
  }
}

/**
 * Create a hybrid uniform + Fenwick-tree variable-size offset map supporting O(1) uniform
 * and O(log N) variable offset queries, range lookups, and single-item updates.
 */
export function rangeMap(paddingTop = 0): RangeMap {
  return new RangeMapImpl(paddingTop);
}
