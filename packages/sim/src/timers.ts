type Entry = { at: number; key: string };

const before = (a: Entry, b: Entry) => a.at < b.at || (a.at === b.at && a.key < b.key);

/**
 * Hàng đợi hẹn giờ. Mỗi khóa có tối đa một giờ hẹn, đặt lại thì giờ cũ hết hiệu lực.
 * Cùng giờ thì theo thứ tự khóa, nên dựng lại từ trạng thái đã lưu vẫn chạy đúng thứ tự cũ.
 */
export class Timers {
  #heap: Entry[] = [];
  #due = new Map<string, number>();

  set(key: string, at: number | null): void {
    if (at === null) {
      this.#due.delete(key);
      return;
    }
    if (this.#due.get(key) === at) return;
    this.#due.set(key, at);
    this.#push({ at, key });
  }

  peek(): Entry | undefined {
    for (;;) {
      const top = this.#heap[0];
      if (!top || this.#due.get(top.key) === top.at) return top;
      this.#pop();
    }
  }

  take(): Entry | undefined {
    const top = this.peek();
    if (!top) return undefined;
    this.#pop();
    this.#due.delete(top.key);
    return top;
  }

  #push(entry: Entry): void {
    const heap = this.#heap;
    let i = heap.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!before(entry, heap[parent]!)) break;
      heap[i] = heap[parent]!;
      i = parent;
    }
    heap[i] = entry;
  }

  #pop(): void {
    const heap = this.#heap;
    const last = heap.pop();
    if (!last || heap.length === 0) return;
    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child >= heap.length) break;
      if (child + 1 < heap.length && before(heap[child + 1]!, heap[child]!)) child++;
      if (!before(heap[child]!, last)) break;
      heap[i] = heap[child]!;
      i = child;
    }
    heap[i] = last;
  }
}
