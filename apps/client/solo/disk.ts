/** Nơi cất thế giới: một bảng khóa và chữ. Mỗi lần ghi là trọn vẹn hoặc không có gì. */
export type Disk = {
  /** `false` thì đóng trang là mất. */
  kept: boolean;
  read(): Promise<Map<string, string>>;
  /** Giá trị `null` là xóa khóa đó. */
  write(rows: Iterable<readonly [key: string, value: string | null]>): Promise<void>;
  clear(): Promise<void>;
};

const NAME = "son-mon-tranh-ba";
const TABLE = "rows";

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** Trình duyệt ẩn danh hoặc khung bị chặn lưu trữ thì chơi trong bộ nhớ. */
export async function openDisk(): Promise<Disk> {
  try {
    const opening = indexedDB.open(NAME, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(TABLE);
    const db = await done(opening);
    const commit = (run: (table: IDBObjectStore) => void): Promise<void> =>
      new Promise((resolve, reject) => {
        const change = db.transaction(TABLE, "readwrite");
        change.oncomplete = () => resolve();
        change.onabort = change.onerror = () => reject(change.error);
        run(change.objectStore(TABLE));
      });
    return {
      kept: true,
      async read() {
        const table = db.transaction(TABLE).objectStore(TABLE);
        const [keys, values] = await Promise.all([done(table.getAllKeys()), done(table.getAll())]);
        return new Map(keys.map((key, i) => [String(key), values[i] as string]));
      },
      write: (rows) =>
        commit((table) => {
          for (const [key, value] of rows) value === null ? table.delete(key) : table.put(value, key);
        }),
      clear: () => commit((table) => table.clear()),
    };
  } catch {
    return memoryDisk();
  }
}

export function memoryDisk(): Disk {
  const saved = new Map<string, string>();
  return {
    kept: false,
    read: async () => new Map(saved),
    async write(rows) {
      for (const [key, value] of rows) value === null ? saved.delete(key) : saved.set(key, value);
    },
    clear: async () => saved.clear(),
  };
}
