import { describe, expect, it, vi } from "vitest";
import { BufferAttribute, BufferGeometry, MeshBasicMaterial } from "three";
import { shared } from "../src/render/common/materials.ts";
import { QUALITY } from "../src/render/common/quality.ts";
import { detailOf, gradeOf, hitStop, numberSize, shakeOf, troopsOfSize, weightOf } from "../src/render/fx/intensity.ts";
import { Claims, type Loss, mergeLosses, tallyEvery } from "../src/render/fx/merge.ts";
import { plainNumber } from "../src/render/fx/numbers.ts";
import { FxPool } from "../src/render/fx/pool.ts";
import { branchFor, frameOf } from "../src/render/fx/strikes.ts";
import { ease, pulse, Timeline } from "../src/render/fx/timeline.ts";

// Hoa văn cắt giấy dựng bằng Path2D của trình duyệt ngay lúc nạp; ở đây chỉ thử phần tính toán.
vi.hoisted(() => {
  const path: object = new Proxy({}, { get: () => () => undefined });
  (globalThis as { Path2D?: unknown }).Path2D ??= function Path2D() {
    return path;
  };
});

const loss = (over: Partial<Loss>): Loss => ({ id: "a", side: "foe", x: 0, y: 1, z: 0, amount: 10, weight: 0.3, heal: false, ...over });

describe("gộp số sát thương", () => {
  it("nhiều đạo cùng bên đứng sát nhau chỉ còn một số, chỗ hiện nghiêng về đạo mất nhiều", () => {
    const [one, ...rest] = mergeLosses([loss({ x: 0, amount: 10 }), loss({ id: "b", x: 1, amount: 30, weight: 0.6, y: 2 })], 1.5, 10);
    expect(rest).toEqual([]);
    expect(one).toMatchObject({ amount: 40, weight: 0.6, y: 2 });
    expect(one!.x).toBeCloseTo(0.75);
  });

  it("không trộn quân mình với quân địch, cũng không trộn mất với hồi", () => {
    const list = [loss({ side: "mine" }), loss({ side: "foe" }), loss({ side: "mine", heal: true })];
    expect(mergeLosses(list, 5, 10)).toHaveLength(3);
  });

  it("quá nhiều số thì giữ số của mình trước, rồi tới số nặng", () => {
    const list = [loss({ x: 0, weight: 0.9 }), loss({ x: 10, weight: 0.4 }), loss({ x: 20, side: "mine", weight: 0.1 }), loss({ x: 30, side: "ally", weight: 1 })];
    expect(mergeLosses(list, 1, 2).map((l) => l.x)).toEqual([20, 0]);
  });

  it("trận của người lạ chỉ hiện khi nặng, mất 0 quân thì không hiện", () => {
    expect(mergeLosses([loss({ side: "other", weight: 0.2 }), loss({ amount: 0 })], 1, 9)).toEqual([]);
    expect(mergeLosses([loss({ side: "other", weight: 0.5 })], 1, 9)).toHaveLength(1);
  });

  it("càng đông trận thì số càng thưa, trận của mình luôn dày nhất", () => {
    for (const fights of [1, 5, 20]) expect(tallyEvery("mine", fights)).toBeLessThan(tallyEvery("other", fights));
    expect(tallyEvery("mine", 1)).toBe(1);
    expect(tallyEvery("other", 20)).toBeGreaterThan(tallyEvery("other", 2));
  });

  it("quân mất vì tuyệt kỹ không bị đếm lại ở nhịp sau, và nợ chỉ trừ một lần", () => {
    const claims = new Claims();
    claims.claim("a", 30);
    claims.claim("a", 10);
    expect(claims.settle("a", 55)).toBe(15);
    expect(claims.settle("a", 55)).toBe(55);
    claims.claim("a", 80);
    expect(claims.settle("a", 20)).toBe(0);
  });

  it("chấm ngăn nghìn kiểu Việt", () => {
    expect([0.2, 7, 950, 1234, 1_234_567].map(plainNumber)).toEqual(["1", "7", "950", "1.234", "1.234.567"]);
  });
});

describe("độ mạnh của đòn", () => {
  it("nặng nhẹ tính theo quân của đạo, tăng dần và không quá 1", () => {
    expect(weightOf(50, 1000)).toBeGreaterThan(weightOf(50, 5000));
    expect(weightOf(1000, 1000)).toBe(1);
    expect([weightOf(0, 100), weightOf(5, 0), weightOf(-3, 100)]).toEqual([0, 0, 0]);
  });

  it("một nhịp đánh thường là nhẹ, tuyệt kỹ là vừa hoặc nặng", () => {
    expect(gradeOf(weightOf(8, 1000))).toBe("light");
    expect(gradeOf(weightOf(25, 1000))).toBe("solid");
    expect(gradeOf(weightOf(50, 1000))).toBe("heavy");
  });

  it("số của tuyệt kỹ luôn to hơn số của đánh thường cùng mức", () => {
    for (const w of [0, 0.3, 0.7, 1]) expect(numberSize(w, true)).toBeGreaterThan(numberSize(w, false) + 8);
  });

  it("chỉ đòn nặng mới dừng hình và rung, không lần nào quá một phần mười giây", () => {
    expect([hitStop(0.3, false), shakeOf(0.3, false), hitStop(0.3, true)]).toEqual([0, 0, 0]);
    expect(hitStop(0.7, true)).toBeGreaterThan(0.04);
    for (const w of [0.6, 0.8, 1]) expect(hitStop(w, true)).toBeLessThan(0.1);
    expect(shakeOf(1, true)).toBeLessThanOrEqual(8);
  });

  it("máy yếu và cảnh đông thì bớt mảnh phụ nhưng không bao giờ về 0", () => {
    const of = (level: number, fights: number) => detailOf(QUALITY[level]!, fights);
    expect(of(0, 1)).toBe(1);
    expect(of(3, 1)).toBeLessThan(of(1, 1));
    expect(of(0, 20)).toBeLessThan(of(0, 2));
    expect(of(3, 40)).toBeGreaterThan(0.05);
  });

  it("độ lớn 1–5 của đạo người lạ đổi ra quân số tăng dần", () => {
    const sizes = [1, 2, 3, 4, 5].map(troopsOfSize);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(troopsOfSize(9)).toBe(sizes[4]);
  });
});

describe("lịch phát", () => {
  it("chạy đúng thứ tự giờ dù đặt lộn xộn, cùng giờ thì ai đặt trước chạy trước", () => {
    const line = new Timeline();
    const ran: string[] = [];
    line.at(3, () => ran.push("c"));
    line.at(1, () => ran.push("a"));
    line.at(1, () => ran.push("b"));
    line.advance(0.5);
    expect(ran).toEqual([]);
    line.advance(2);
    expect(ran).toEqual(["a", "b"]);
    line.advance(10);
    expect(ran).toEqual(["a", "b", "c"]);
    expect(line.idle).toBe(true);
  });

  it("việc đặt thêm khi đang chạy cũng được chạy nếu đã tới giờ", () => {
    const line = new Timeline();
    const ran: number[] = [];
    line.at(1, () => {
      ran.push(1);
      line.at(1.2, () => ran.push(2));
      line.at(9, () => ran.push(3));
    });
    line.advance(2);
    expect(ran).toEqual([1, 2]);
    expect(line.idle).toBe(false);
    line.clear();
    expect(line.idle).toBe(true);
  });

  it("đường cong bắt đầu ở 0, kết thúc ở 1; xung tắt hẳn khi hết giờ", () => {
    for (const curve of Object.values(ease)) {
      expect(curve(0)).toBeCloseTo(0);
      expect(curve(1)).toBeCloseTo(1);
    }
    expect([pulse(-1, 0.1, 0.4), pulse(0.1, 0.1, 0.4), pulse(0.5, 0.1, 0.4), pulse(9, 0.1, 0.4)]).toEqual([0, 1, 0, 0]);
  });
});

describe("đánh thường", () => {
  it("đạo một nhánh luôn đánh bằng nhánh đó, đạo trộn lần lượt từng nhánh có quân", () => {
    expect([0, 1, 2].map((turn) => branchFor("siege", turn))).toEqual(["siege", "siege", "siege"]);
    expect([0, 1, 2, 3].map((turn) => branchFor("mixed", turn, ["guard", "siege"]))).toEqual(["guard", "siege", "guard", "siege"]);
  });

  it("hai trục của mặt phẳng chém vuông góc với nhau và với pháp tuyến, dài 1", () => {
    for (const [nx, ny, nz] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.6, 0.64, 0.48]] as const) {
      const { e1, e2 } = frameOf(nx, ny, nz);
      const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, v, i) => sum + v * b[i]!, 0);
      expect(dot(e1, e1)).toBeCloseTo(1, 1);
      expect(dot(e2, e2)).toBeCloseTo(1, 1);
      expect(dot(e1, e2)).toBeCloseTo(0);
      expect(dot(e1, [nx, ny, nz])).toBeCloseTo(0);
    }
  });
});

describe("bể chứa các bản hiệu ứng", () => {
  const make = (capacity: number, live: number) => {
    const base = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
    return new FxPool(base, { aTag: 1, aLife: 2 }, new MeshBasicMaterial(), capacity, live);
  };
  const at = (pool: FxPool, time: number) => {
    shared.uTime.value = time;
    const active = pool.flush();
    const tags = Array.from({ length: pool.drawn }, (_, i) => pool.data[i * pool.stride]);
    return { active, tags };
  };
  const put = (pool: FxPool, tag: number, birth: number, life: number) => (pool.data[pool.slot(birth, life)] = tag);

  it("chỉ vẽ bản còn sống, giữ nguyên thứ tự lớp, hết bản thì cho vòng vẽ nghỉ", () => {
    const pool = make(8, 0);
    for (const [tag, life] of [[1, 1], [2, 5], [3, 1], [4, 5], [5, 3]] as const) put(pool, tag, 0, life);
    expect(at(pool, 0.5)).toEqual({ active: true, tags: [1, 2, 3, 4, 5] });
    expect(at(pool, 2).tags).toEqual([2, 4, 5]);
    expect(at(pool, 4).tags).toEqual([2, 4]);
    expect(at(pool, 6)).toEqual({ active: false, tags: [] });
  });

  it("hình đứng yên của nghề riêng vẫn vẽ nhưng không bắt bản đồ chạy hết tốc", () => {
    const pool = make(8, 4);
    pool.data[pool.liveSlot(true)] = 7;
    expect(at(pool, 1)).toEqual({ active: false, tags: [7] });
    pool.data[pool.liveSlot(true)] = 7;
    pool.data[pool.liveSlot()] = 8;
    expect(at(pool, 1.1)).toEqual({ active: true, tags: [7, 8] });
  });

  it("bản bám theo đạo quân nối ngay sau dãy và biến mất nếu khung sau không vẽ lại", () => {
    const pool = make(8, 4);
    put(pool, 1, 0, 9);
    pool.data[pool.liveSlot()] = 70;
    pool.data[pool.liveSlot()] = 71;
    put(pool, 2, 0, 9);
    expect(at(pool, 1).tags).toEqual([1, 2, 70, 71]);
    expect(at(pool, 2).tags).toEqual([1, 2]);
    for (let i = 0; i < 4; i++) expect(pool.liveSlot()).toBeGreaterThanOrEqual(0);
    expect(pool.liveSlot()).toBe(-1);
  });

  it("đầy thì lấy lại chỗ của bản đã tắt trước, không còn mới ghi đè, và vẫn nối được bản bám theo", () => {
    const pool = make(3, 2);
    shared.uTime.value = 0;
    put(pool, 1, 0, 1);
    put(pool, 2, 0, 9);
    put(pool, 3, 0, 9);
    shared.uTime.value = 2;
    put(pool, 4, 2, 9);
    pool.data[pool.liveSlot()] = 70;
    expect(at(pool, 2).tags).toEqual([2, 3, 4, 70]);
    put(pool, 5, 2, 9);
    expect(at(pool, 3).tags).toHaveLength(3);
    expect(at(pool, 3).tags).toContain(5);
  });

  it("đồng hồ shader quay vòng thì bản cũ không sống lại", () => {
    const pool = make(4, 0);
    shared.uTime.value = 7199;
    put(pool, 1, 7199, 5);
    expect(at(pool, 0.1)).toEqual({ active: false, tags: [] });
  });
});
