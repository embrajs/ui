interface RangeGroup {
  start: number;
  end: number;
  size: number;
  offset: number;
}

/** Inclusive-start, exclusive-end index range. */
export interface IndexRange {
  readonly start: number;
  readonly end: number;
}

/**
 * Run-length-encoded variable-size offset map supporting O(1) uniform and O(log G) variable queries.
 */
export class RangeMap {
  #groups: RangeGroup[] = [];
  #count = 0;
  #paddingTop: number;
  #totalSize: number;

  constructor(paddingTop = 0) {
    this.#paddingTop = paddingTop;
    this.#totalSize = paddingTop;
  }

  /** Total number of items. */
  get count(): number {
    return this.#count;
  }

  /** Total pixel size including `paddingTop`. */
  get totalSize(): number {
    return this.#totalSize;
  }

  /** Leading offset in pixels before item `0`. */
  get paddingTop(): number {
    return this.#paddingTop;
  }

  set paddingTop(value: number) {
    const delta = value - this.#paddingTop;
    if (delta === 0) return;
    this.#paddingTop = value;
    this.#totalSize += delta;
    for (let i = 0; i < this.#groups.length; i++) {
      this.#groups[i].offset += delta;
    }
  }

  /**
   * Replace `deleteCount` items starting at `index` with `sizes`.
   */
  splice(index: number, deleteCount: number, sizes: readonly number[] = []): void {
    const clampedIndex = index < 0 ? 0 : Math.min(index, this.#count);
    const clampedDelete = deleteCount < 0 ? 0 : Math.min(deleteCount, this.#count - clampedIndex);
    const deleteEnd = clampedIndex + clampedDelete;
    const delta = sizes.length - clampedDelete;

    const next: RangeGroup[] = [];
    let cursorOffset = this.#paddingTop;

    const pushGroup = (start: number, end: number, size: number) => {
      const last = next[next.length - 1];
      if (last && last.size === size && last.end === start) {
        last.end = end;
      } else {
        next.push({ start, end, size, offset: cursorOffset });
      }
      cursorOffset += (end - start) * size;
    };

    // 1. Groups strictly before `clampedIndex` (and clipped prefix)
    for (let i = 0; i < this.#groups.length; i++) {
      const g = this.#groups[i];
      if (g.start >= clampedIndex) break;
      const end = Math.min(g.end, clampedIndex);
      pushGroup(g.start, end, g.size);
    }

    // 2. Inserted sizes
    for (let i = 0; i < sizes.length; i++) {
      pushGroup(clampedIndex + i, clampedIndex + i + 1, sizes[i]);
    }

    // 3. Groups strictly after `deleteEnd` (and clipped suffix) shifted by `delta`
    for (let i = 0; i < this.#groups.length; i++) {
      const g = this.#groups[i];
      if (g.end <= deleteEnd) continue;
      const start = Math.max(g.start, deleteEnd);
      pushGroup(start + delta, g.end + delta, g.size);
    }

    this.#groups = next;
    this.#count += delta;
    this.#totalSize = cursorOffset;
  }

  /**
   * Reset the map to `count` items of uniform `size` in O(1) time and memory.
   */
  resetUniform(count: number, size: number): void {
    if (count <= 0) {
      this.#groups = [];
      this.#count = 0;
      this.#totalSize = this.#paddingTop;
      return;
    }
    this.#groups = [{ start: 0, end: count, size, offset: this.#paddingTop }];
    this.#count = count;
    this.#totalSize = this.#paddingTop + count * size;
  }

  /** Update a single item's size. Returns `true` if the size actually changed. */
  setSize(index: number, size: number): boolean {
    if (index < 0 || index >= this.#count) return false;
    if (this.sizeAt(index) === size) return false;
    this.splice(index, 1, [size]);
    return true;
  }

  /** Return the size of the item at `index`, or `-1` if out of bounds. */
  sizeAt(index: number): number {
    const g = this.#groupAtIndex(index);
    return g ? g.size : -1;
  }

  /** Return the start offset of the item at `index`, or `-1` if out of bounds. */
  positionAt(index: number): number {
    const g = this.#groupAtIndex(index);
    return g ? g.offset + (index - g.start) * g.size : -1;
  }

  /**
   * Return the index of the item covering `position`.
   * Returns `-1` when `position < 0` or the map is empty, and `count` when `position >= totalSize`.
   */
  indexAt(position: number): number {
    if (position < 0 || this.#count === 0) return -1;
    if (position < this.#paddingTop) return 0;
    if (position >= this.#totalSize) return this.#count;

    // Binary search for the first group whose end offset > position.
    let lo = 0;
    let hi = this.#groups.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const g = this.#groups[mid];
      const endOffset = g.offset + (g.end - g.start) * g.size;
      if (endOffset <= position) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }

    const group = this.#groups[lo];
    return group.start + Math.floor((position - group.offset) / group.size);
  }

  /** Return the exclusive end index after `position`, clamped to `count`. */
  indexAfter(position: number): number {
    const idx = this.indexAt(position);
    return idx < 0 ? 0 : Math.min(idx + 1, this.#count);
  }

  /** Return the `[start, end)` range of items intersecting `[startPos, endPos)`. */
  range(startPos: number, endPos: number): IndexRange {
    if (this.#count === 0 || endPos <= startPos || endPos <= this.#paddingTop || startPos >= this.#totalSize) {
      return { start: 0, end: 0 };
    }
    const clampedStart = Math.max(startPos, 0);
    const start = Math.min(this.indexAt(clampedStart), this.#count);
    const end = this.indexAfter(Math.max(0, endPos - 1e-6));
    return { start, end: Math.max(end, start) };
  }

  #groupAtIndex(index: number): RangeGroup | undefined {
    if (index < 0 || index >= this.#count) return undefined;
    let lo = 0;
    let hi = this.#groups.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (index >= this.#groups[mid].end) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return this.#groups[lo];
  }
}
