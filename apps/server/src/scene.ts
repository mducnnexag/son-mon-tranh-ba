import { positionAt, type Army, type GameApi } from "@smtb/sim";
import { chunkOf, hideDestination, type Range } from "./sight.ts";
import type { Log } from "./world.ts";

/** Người không quen ai. Thứ gì người này không thấy thì phải hỏi `canSee` cho từng người xem. */
const STRANGER = "";

/** Một đạo quân hoặc một vật trên bản đồ, tính một lần cho mọi người xem. */
export type Spot = {
  readonly id: string;
  /** `null` nếu là vật. */
  army: Army | null;
  /** Mảnh bản đồ đang đứng. */
  cx: number;
  cy: number;
  /** Chủ quân và những người có quân trong đạo. */
  players: readonly string[];
  /** Bang của chủ quân. */
  guildId: string | null;
  /** Quân đang nấp, hoặc bẫy. */
  secret: boolean;
  gone: boolean;
  /** Bản cho người ngoài: không có quân số, không lộ đích đến. */
  json: string;
  /** Như trên nhưng chưa cắt đường đi, để biết có thật sự đổi không. */
  full: string;
  /** Lúc phải cho người ngoài biết đoạn đường tiếp theo. */
  refreshAt: number | null;
  /** Bản cho người nhà, `null` là chưa dựng. */
  family: string | null;
};

const keyOf = (cx: number, cy: number): number => cy * 65_536 + cx;

/** Mọi thứ trên bản đồ, xếp theo mảnh. Chỉ tính lại những gì vừa đổi. */
export class Scene {
  #game: GameApi;
  #spots = new Map<string, Spot>();
  #chunks = new Map<number, Set<Spot>>();
  #moving = new Set<Spot>();
  #byPlayer = new Map<string, Set<Spot>>();
  readonly secrets = new Set<Spot>();

  #log: Log;

  constructor(game: GameApi, log: Log) {
    this.#game = game;
    this.#log = log;
    for (const id of game.state.objects.keys()) this.refresh(id);
    for (const id of game.state.armies.keys()) this.refresh(id);
  }

  get(id: string): Spot | undefined {
    return this.#spots.get(id);
  }

  isSecret(id: string): boolean {
    return this.#spots.get(id)?.secret === true;
  }

  /** Các đạo có quân của người này. */
  armiesOf(player: string): Iterable<Spot> {
    return this.#byPlayer.get(player) ?? [];
  }

  /** Mọi thứ trong vùng này mà không nằm trong `except`. */
  inside(range: Range, except: Range | null, visit: (spot: Spot) => void): void {
    for (let cy = range.y0; cy <= range.y1; cy++) {
      for (let cx = range.x0; cx <= range.x1; cx++) {
        if (except && cx >= except.x0 && cx <= except.x1 && cy >= except.y0 && cy <= except.y1) continue;
        for (const spot of this.#chunks.get(keyOf(cx, cy)) ?? []) visit(spot);
      }
    }
  }

  /**
   * Quân đi lại thì lõi không báo từng bước. Trả về những đạo vừa sang mảnh khác, hoặc sắp đi hết đoạn đường mà
   * người ngoài được biết.
   */
  move(): string[] {
    const { now } = this.#game;
    const moved: string[] = [];
    for (const spot of this.#moving) {
      const { x, y } = positionAt(spot.army!, now);
      const due = spot.refreshAt !== null && now >= spot.refreshAt;
      if (due || chunkOf(x) !== spot.cx || chunkOf(y) !== spot.cy) moved.push(spot.id);
    }
    return moved;
  }

  /** Xem lại một thứ vừa đổi. `seen` cho biết người ngoài có thấy gì khác đi không. */
  refresh(id: string): { spot: Spot | undefined; seen: boolean } {
    try {
      return this.#refresh(id);
    } catch (error) {
      // Thà không ai thấy thứ này còn hơn gửi bản cũ có thể đã thành bí mật, hoặc làm hỏng nhịp của mọi người.
      this.#log.error({ err: error, id }, "không dựng được một thứ trên bản đồ");
      const spot = this.#spots.get(id);
      if (spot) this.#remove(spot);
      return { spot, seen: spot !== undefined };
    }
  }

  #refresh(id: string): { spot: Spot | undefined; seen: boolean } {
    const { state } = this.#game;
    const known = this.#spots.get(id);
    const army = state.armies.get(id);
    const object = army ? undefined : state.objects.get(id);
    if (!army && !object) {
      if (known) this.#remove(known);
      return { spot: known, seen: known !== undefined };
    }
    const { x, y } = army ? positionAt(army, this.#game.now) : object!;
    const cx = chunkOf(x);
    const cy = chunkOf(y);
    const guildId = army?.owner ? (state.players.get(army.owner)?.guildId ?? null) : null;
    const secret = !this.#game.canSee(STRANGER, id);
    const view = army ? this.#outsiderView(id, known) : { full: JSON.stringify(this.#game.objectView(id)) };
    const json = "json" in view ? view.json : view.full;
    const refreshAt = "json" in view ? view.refreshAt : null;

    if (!known) {
      const spot: Spot = { id, army: army ?? null, cx, cy, players: [], guildId, secret, gone: false, json, full: view.full, refreshAt, family: null };
      this.#spots.set(id, spot);
      this.#place(spot);
      this.#follow(spot);
      return { spot, seen: true };
    }
    const moved = cx !== known.cx || cy !== known.cy;
    const seen = moved || json !== known.json || secret !== known.secret || guildId !== known.guildId;
    if (moved) this.#chunks.get(keyOf(known.cx, known.cy))?.delete(known);
    Object.assign(known, { army: army ?? null, cx, cy, guildId, secret, json, full: view.full, refreshAt, family: null });
    if (moved) this.#place(known);
    this.#follow(known);
    return { spot: known, seen };
  }

  #outsiderView(id: string, known: Spot | undefined): Pick<Spot, "json" | "full" | "refreshAt"> {
    const { now } = this.#game;
    const { own: _own, ...view } = this.#game.armyView(id, STRANGER);
    const full = JSON.stringify(view);
    // Chỉ phần bí mật đổi (quân số, hàng mang theo) thì người ngoài không cần biết là có đổi.
    if (known && known.full === full && !(known.refreshAt !== null && now >= known.refreshAt)) return known;
    const hidden = hideDestination(view, now);
    return { full, json: JSON.stringify(hidden.view), refreshAt: hidden.refreshAt };
  }

  #place(spot: Spot): void {
    const key = keyOf(spot.cx, spot.cy);
    let chunk = this.#chunks.get(key);
    if (!chunk) this.#chunks.set(key, (chunk = new Set()));
    chunk.add(spot);
  }

  /** Cập nhật các danh sách phụ. */
  #follow(spot: Spot): void {
    const { army } = spot;
    if (spot.secret) this.secrets.add(spot);
    else this.secrets.delete(spot);
    if (!army) return;
    if (army.path.length > 1) this.#moving.add(spot);
    else this.#moving.delete(spot);
    for (const player of spot.players) this.#byPlayer.get(player)?.delete(spot);
    spot.players = [...new Set([...(army.owner === null ? [] : [army.owner]), ...(army.parts ?? []).map((part) => part.player)])];
    for (const player of spot.players) {
      let set = this.#byPlayer.get(player);
      if (!set) this.#byPlayer.set(player, (set = new Set()));
      set.add(spot);
    }
  }

  #remove(spot: Spot): void {
    spot.gone = true;
    spot.secret = false;
    this.#spots.delete(spot.id);
    this.#chunks.get(keyOf(spot.cx, spot.cy))?.delete(spot);
    this.#moving.delete(spot);
    this.secrets.delete(spot);
    for (const player of spot.players) this.#byPlayer.get(player)?.delete(spot);
  }
}
