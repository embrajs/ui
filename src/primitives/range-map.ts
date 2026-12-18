interface RangeGroup {
  start_: number;
  end_: number;
  size_: number;
  offset_: number;
}

/** Inclusive-start, exclusive-end index range. */
export interface IndexRange {
  readonly start: number;
  readonly end: number;
}

/**
 * Run-length-encoded variable-size offset map supporting O(1) uniform and O(log G) variable queries.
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
  /** Reset the map to `count` items of uniform `size` in O(1) time and memory. */
  resetUniform(count: number, size: number): void;
  /** Update a single item's size. Returns `true` if the size actually changed. */
  setSize(index: number, size: number): boolean;
  /** Return the size of the item at `index`, or `-1` if out of bounds. */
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

class RangeMapImpl implements RangeMap {
  count = 0;
  totalSize: number;

  groups_: RangeGroup[] = [];
  paddingTop_: number;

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
    for (let i = 0; i < this.groups_.length; i++) {
      this.groups_[i].offset_ += delta;
    }
  }

  splice(index: number, deleteCount: number, sizes: readonly number[] = []): void {
    const clampedIndex = index < 0 ? 0 : Math.min(index, this.count);
    const clampedDelete = deleteCount < 0 ? 0 : Math.min(deleteCount, this.count - clampedIndex);
    const deleteEnd = clampedIndex + clampedDelete;
    const delta = sizes.length - clampedDelete;

    const next: RangeGroup[] = [];
    let cursorOffset = this.paddingTop_;

    const pushGroup = (start: number, end: number, size: number) => {
      const last = next[next.length - 1];
      if (last && last.size_ === size && last.end_ === start) {
        last.end_ = end;
      } else {
        next.push({ start_: start, end_: end, size_: size, offset_: cursorOffset });
      }
      cursorOffset += (end - start) * size;
    };

    // 1. Groups strictly before `clampedIndex` (and clipped prefix)
    for (let i = 0; i < this.groups_.length; i++) {
      const g = this.groups_[i];
      if (g.start_ >= clampedIndex) break;
      const end = Math.min(g.end_, clampedIndex);
      pushGroup(g.start_, end, g.size_);
    }

    // 2. Inserted sizes
    for (let i = 0; i < sizes.length; i++) {
      pushGroup(clampedIndex + i, clampedIndex + i + 1, sizes[i]);
    }

    // 3. Groups strictly after `deleteEnd` (and clipped suffix) shifted by `delta`
    for (let i = 0; i < this.groups_.length; i++) {
      const g = this.groups_[i];
      if (g.end_ <= deleteEnd) continue;
      const start = Math.max(g.start_, deleteEnd);
      pushGroup(start + delta, g.end_ + delta, g.size_);
    }

    this.groups_ = next;
    this.count += delta;
    this.totalSize = cursorOffset;
  }

  resetUniform(count: number, size: number): void {
    if (count <= 0) {
      this.groups_ = [];
      this.count = 0;
      this.totalSize = this.paddingTop_;
      return;
    }
    this.groups_ = [{ start_: 0, end_: count, size_: size, offset_: this.paddingTop_ }];
    this.count = count;
    this.totalSize = this.paddingTop_ + count * size;
  }

  setSize(index: number, size: number): boolean {
    if (index < 0 || index >= this.count) return false;
    if (this.sizeAt(index) === size) return false;
    this.splice(index, 1, [size]);
    return true;
  }

  sizeAt(index: number): number {
    const g = this.groupAt_(index);
    return g ? g.size_ : -1;
  }

  positionAt(index: number): number {
    const g = this.groupAt_(index);
    return g ? g.offset_ + (index - g.start_) * g.size_ : -1;
  }

  indexAt(position: number): number {
    if (position < 0 || this.count === 0) return -1;
    if (position < this.paddingTop_) return 0;
    if (position >= this.totalSize) return this.count;

    // Binary search for the first group whose end offset > position.
    let lo = 0;
    let hi = this.groups_.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const g = this.groups_[mid];
      const endOffset = g.offset_ + (g.end_ - g.start_) * g.size_;
      if (endOffset <= position) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }

    const group = this.groups_[lo];
    return group.start_ + Math.floor((position - group.offset_) / group.size_);
  }

  indexAfter(position: number): number {
    const idx = this.indexAt(position);
    return idx < 0 ? 0 : Math.min(idx + 1, this.count);
  }

  range(startPos: number, endPos: number): IndexRange {
    if (this.count === 0 || endPos <= startPos || endPos <= this.paddingTop_ || startPos >= this.totalSize) {
      return { start: 0, end: 0 };
    }
    const clampedStart = Math.max(startPos, 0);
    const start = Math.min(this.indexAt(clampedStart), this.count);
    const end = this.indexAfter(Math.max(0, endPos - 1e-6));
    return { start, end: Math.max(end, start) };
  }

  groupAt_(index: number): RangeGroup | undefined {
    if (index < 0 || index >= this.count) return undefined;
    let lo = 0;
    let hi = this.groups_.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (index >= this.groups_[mid].end_) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return this.groups_[lo];
  }
}

/**
 * Create a run-length-encoded variable-size offset map supporting O(1) uniform and O(log G) variable queries.
 */
export function rangeMap(paddingTop = 0): RangeMap {
  return new RangeMapImpl(paddingTop);
}
