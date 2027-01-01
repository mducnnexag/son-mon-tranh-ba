/** Đã được vẽ bản gần thì được ưu tiên thêm chừng này đơn vị, để hai vật xấp xỉ nhau không giành chỗ qua lại mỗi khung hình. */
const SLACK = 2.5;

/** Chọn vài vật gần camera nhất để vẽ bản nhiều chi tiết, còn lại vẽ bản nhẹ. Nhớ lựa chọn cũ nên hình không nhấp nháy. */
export class NearPicker {
  #near = new Set<string>();

  /** `limit`: nhiều nhất bao nhiêu vật. `reach`: xa camera hơn chừng này thì thôi. */
  pick(items: readonly { id: string; distance: number }[], limit: number, reach: number): ReadonlySet<string> {
    const ranked = items
      .map(({ id, distance }) => ({ id, rank: distance - (this.#near.has(id) ? SLACK : 0) }))
      .filter((item) => item.rank < reach)
      .sort((a, b) => a.rank - b.rank);
    this.#near = new Set(ranked.slice(0, limit).map((item) => item.id));
    return this.#near;
  }

  has(id: string): boolean {
    return this.#near.has(id);
  }
}
