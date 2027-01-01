import type { BranchId } from "@smtb/config";
import type { Effect } from "@smtb/protocol";
import type { PerspectiveCamera } from "three";
import { play, type SoundName } from "../../audio/index.ts";
import { effects, units } from "../../state/game.ts";
import { settings } from "../../state/ui.ts";
import { shared } from "../common/materials.ts";
import { clamp, hashText, lerp } from "../common/noise.ts";
import { RELATION_COLOR } from "../common/palette.ts";
import type { Fighter } from "../map/fights.ts";
import { type Frame, inRect } from "../map/view-frame.ts";
import { chargeOf, drawAuras, drawCharge } from "./auras.ts";
import { cast } from "./casts.ts";
import { type Ctx, overBar, type Unit } from "./context.ts";
import { impact } from "./impacts.ts";
import { detailOf, hitStop, numberSize, shakeOf, weightOf } from "./intensity.ts";
import { FX_COLOR, FxKit } from "./kit.ts";
import { Claims, type Loss, mergeLosses, tallyEvery } from "./merge.ts";
import { NUMBER_STYLE, NumberLayer, plainNumber } from "./numbers.ts";
import { branchesIn, canCast, Roster } from "./roster.ts";
import { aid, ambush, battleStart, bossDown, duel, routed, structureDown, trap, victory } from "./scenes.ts";
import { branchFor, CONTACT, strike } from "./strikes.ts";
import { ease, pulse, Timeline } from "./timeline.ts";
import { Trades } from "./trades.ts";

/** Chỗ đứng của một bên: mặt đất dưới chân, và hướng quay mặt nếu biết. */
export type Spot = { x: number; y: number; z: number; yaw?: number };

/** Dáng mà FX nhờ cảnh diễn cho một đạo quân. Mọi số từ 0 tới 1, trừ hướng đẩy. */
export type UnitPose = {
  /** Chủ tướng giơ tay vận công rồi tung tuyệt kỹ. */
  cast: number;
  /** Đệ tử vung vũ khí: 0 là thu về, 1 là bổ hết tầm. Đúng nhịp một giây của máy chủ. */
  strike: number;
  /** Cả đạo giật lùi vì trúng đòn, theo hướng (`pushX`, `pushZ`) dài 1. */
  recoil: number;
  pushX: number;
  pushZ: number;
  /** Nộ gần đầy, sắp tung chiêu. */
  charge: number;
};

/** Hai bên của một trận ra đòn so le chừng này giây để thấy đánh qua đánh lại. */
const ANSWER = 0.44;
/** Độ nặng tối thiểu của một nhát đao ma đầu. */
const BOSS_BLOW = 0.62;
/** Vận công bao lâu rồi tung chiêu ra, khớp với phần lấy đà chung. */
const WIND_UP = 0.3;
/** Khoảng cách tối thiểu giữa hai lần dừng hình, giây: không để cảnh giật cục. */
const STOP_GAP = 0.9;
const SHAKE_FOR = 0.32;
const calmMedia = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

/** Mọi hiệu ứng giao chiến trên bản đồ. Cảnh chỉ cần gọi lớp này. */
export class BattleFx {
  /** Còn hiệu ứng đang chạy, vòng vẽ chưa được nghỉ. */
  active = false;
  /** Đồng hồ `uTime` của cảnh nhân với số này: 0 trong tích tắc dừng hình khi trúng đòn nặng. */
  timeScale = 1;
  readonly timeline = new Timeline();
  #parent: { add(...objects: object[]): unknown };
  #ground: (x: number, z: number) => number;
  #ctx: Ctx | null = null;
  #roster = new Roster();
  #claims = new Claims();
  #trades = new Trades();
  #queue: Effect[] = [];
  #stop: (() => void) | null = null;
  #last = 0;
  /** Nhịp máy chủ vừa nhận ở khung hình này, dùng lại mảng cho đỡ cấp phát. */
  #ticked: Unit[] = [];
  #ticks = new Map<string, object>();
  #stopLeft = 0;
  #stoppedAt = -9;
  #shake = { left: 0, size: 0 };
  #offset = false;
  #center = { x: 0, z: 0, distance: 30 };
  #find = (id: string): Unit | null => this.#roster.find(id);
  #pose: UnitPose = { cast: 0, strike: 0, recoil: 0, pushX: 0, pushZ: 0, charge: 0 };

  constructor(parent: { add(...objects: object[]): unknown }, ground: (x: number, z: number) => number) {
    this.#parent = parent;
    this.#ground = ground;
  }

  /** Số bản đang vẽ của từng khối, để đo. */
  get counts(): number[] {
    return this.#ctx?.kit.counts ?? [];
  }
  get context(): Ctx | null {
    return this.#ctx;
  }

  /** Bắt đầu và ngừng nghe máy chủ. Gọi khi bản đồ hiện ra và khuất đi. */
  enter(): void {
    this.#stop ??= effects.on((effect) => {
      if (effect.kind !== "build_done") this.#queue.push(effect);
    });
  }
  leave(): void {
    this.#stop?.();
    this.#stop = null;
    this.#queue.length = 0;
    this.#clear();
    this.#roster.clear();
    this.#trades.clear();
    this.#ticks.clear();
    this.timeScale = 1;
    this.#stopLeft = this.#shake.left = 0;
    this.active = false;
  }

  #clear(): void {
    this.timeline.clear();
    this.#ctx?.kit.clear();
    this.#ctx?.numbers.clear();
  }

  #prepare(frame: Frame): Ctx {
    let ctx = this.#ctx;
    if (!ctx) {
      const kit = new FxKit(this.#parent, frame.particles, frame.quality.level >= 2 ? 0.5 : 1);
      ctx = this.#ctx = {
        kit,
        numbers: new NumberLayer(this.#parent),
        timeline: this.timeline,
        labels: frame.labels,
        grow: 1,
        detail: 1,
        zoom: "near",
        calm: false,
        night: 0,
        distance: 30,
        unit: 0.02,
        ground: this.#ground,
        jolt: (stop, pixels) => this.#jolt(stop, pixels),
        sound: (name, x, z, delay, volume) => this.#sound(name, x, z, delay, volume),
      };
    }
    ctx.zoom = frame.detail;
    ctx.grow = frame.detail === "near" ? clamp(frame.distance / 30, 0.92, 1.15) : clamp(frame.distance / 26, 1.15, 2.6);
    ctx.detail = detailOf(frame.quality, this.#roster.fights);
    ctx.calm = settings.peek().calm || (calmMedia?.matches ?? false);
    ctx.night = frame.night;
    // Camera mở 40 độ theo chiều dọc; `uPixel` là hai chia cho số điểm ảnh CSS.
    ctx.distance = frame.distance;
    ctx.unit = frame.distance * 0.364 * shared.uPixel.value.y;
    ctx.labels = frame.labels;
    this.#center.x = (frame.rect.x0 + frame.rect.x1) / 2;
    this.#center.z = (frame.rect.z0 + frame.rect.z1) / 2;
    this.#center.distance = frame.distance;
    return ctx;
  }

  /** Gọi mỗi khung hình, sau khi đã đặt chỗ các đạo quân và trước `decals.end()`, `particles.flush()`. */
  update(frame: Frame, foes: ReadonlyMap<string, Fighter>, locate: (id: string) => Spot | null): void {
    const ctx = this.#prepare(frame);
    const now = shared.uTime.value;
    if (now < this.#last - 1) this.#clear();
    this.#last = now;
    const roster = this.#roster;

    const gone = roster.pair(foes, frame.now);
    for (const unit of roster.units.values()) roster.place(unit, locate(unit.id), frame, this.#ground);
    if (gone) for (const unit of gone) this.#leaveFight(ctx, frame, unit);
    this.#readTicks(ctx, frame, now);

    for (let i = 0; i < this.#queue.length; i++) this.#run(ctx, frame, this.#queue[i]!, locate);
    this.#queue.length = 0;
    this.timeline.advance(now);

    for (const unit of roster.units.values()) {
      if (!inRect(frame.rect, unit.x, unit.z, 2)) continue;
      drawAuras(ctx, unit, now, frame.dt);
      if (canCast(unit) && now - unit.castAt > 1) drawCharge(ctx, unit, now, chargeOf(unit));
    }
    this.#drawTide(ctx, frame, now);
    this.#trades.update(ctx, frame, roster.units, roster.foes, locate);

    const drawn = ctx.kit.flush();
    this.active = ctx.numbers.flush() || drawn || !this.timeline.idle;
    this.#settle(frame);
  }

  // ───────────── Nhịp một giây của máy chủ ─────────────

  #losses: Loss[] = [];

  #readTicks(ctx: Ctx, frame: Frame, now: number): void {
    const ticked = this.#ticked;
    ticked.length = 0;
    const roster = this.#roster;
    for (const unit of roster.units.values()) {
      const state = units.get(unit.id);
      if (!state || this.#ticks.get(unit.id) === state) continue;
      const first = !this.#ticks.has(unit.id);
      this.#ticks.set(unit.id, state);
      const drop = Math.max(0, unit.left - state.left) / 1000;
      unit.left = state.left;
      unit.rage = state.rage;
      unit.status = state.status;
      if (first && state.lost === 0) continue;
      unit.turn++;
      unit.tickAt = now;
      const lost = this.#claims.settle(unit.id, state.lost);
      const share = state.lost > 0 ? Math.max(drop, state.lost / unit.total) * (lost / state.lost) : 0;
      unit.bleed += (share - unit.bleed) * 0.35;
      unit.owedLost += lost;
      unit.owedShare += share;
      unit.owedHeal += Math.max(0, state.healed);
      ticked.push(unit);
    }
    if (ticked.length === 0) return;

    const losses = this.#losses;
    losses.length = 0;
    for (const unit of ticked) {
      const foe = roster.foes.get(unit.id);
      if (!foe || !inRect(frame.rect, unit.x, unit.z, 3)) continue;
      // Bên có mã nhỏ hơn ra đòn trước, bên kia đánh trả.
      // Cảnh tự cho ma đầu bổ đao đúng lúc tin tới, nên đòn của nó chạm ngay và bên kia luôn là bên đánh trả.
      const bossy = unit.kind === "boss" || foe.kind === "boss";
      const delay = unit.kind === "boss" ? 0.02 - CONTACT : (bossy || unit.id < foe.id ? 0 : ANSWER) + hashText(unit.id < foe.id ? unit.id : foe.id) * 0.12;
      this.#attack(ctx, unit, foe, delay, now);
      this.#tally(ctx, unit);
    }
    this.#showLosses(ctx, now);
  }

  /** `unit` đánh `foe` ở nhịp này. */
  #attack(ctx: Ctx, unit: Unit, foe: Unit, delay: number, now: number): void {
    // Máy vẽ chậm thì đồng hồ hình chạy chậm hơn máy chủ: bỏ bớt nhịp chứ không chồng nhịp sau lên nhịp trước.
    if (now + delay - unit.strikeAt < 0.6 && unit.strikeAt - now < 1) return;
    unit.strikeAt = now + delay;
    if (ctx.zoom === "far") return;
    // Vừa tung tuyệt kỹ thì nhịp này không đánh thường, để tuyệt kỹ được đứng một mình.
    if (now - unit.castAt < 0.95) return;
    const branch: BranchId = branchFor(unit.branch, unit.turn, branchesIn(unit.id));
    strike(ctx, unit, foe, branch, delay);
    const mine = unit.relation === "mine" || foe.relation === "mine";
    const volume = mine ? 1 : 0.55;
    ctx.sound(unit.kind === "boss" ? "boss_strike" : (`strike_${unit.kind === "stronghold" ? "ranged" : branch}` as const), unit.x, unit.z, Math.max(0, delay + 0.1), volume);

    const dx = foe.x - unit.x;
    const dz = foe.z - unit.z;
    const far = Math.hypot(dx, dz) || 1;
    // Nhiều đạo cùng đánh một đích: chỉ đạo ghép cặp với nó mới tạo cú trúng đòn đầy đủ.
    const lead = this.#roster.foes.get(foe.id) === unit;
    const bossy = unit.kind === "boss";
    // Ma đầu bổ đao thì cú chạm luôn nặng, dù phần quân mất nhỏ.
    const weight = bossy ? Math.max(BOSS_BLOW, weightOf(foe.owedShare, 1)) : lead ? weightOf(foe.owedShare, 1) : 0.15;
    impact(ctx, foe, dx / far, dz / far, weight, false, delay + CONTACT);
    if (!lead) return;
    const at = now + delay + CONTACT;
    this.timeline.at(at, () => {
      if (at - foe.recoilAt < 0.3) return;
      foe.recoilAt = at;
      foe.recoil = clamp(weight * 0.8, 0.12, 0.7);
      foe.pushX = dx / far;
      foe.pushZ = dz / far;
      // Ma đầu đánh đều mỗi giây nên chỉ rung, không dừng hình.
      if (mine) ctx.jolt(bossy ? 0 : hitStop(weight, false), bossy ? 6 : shakeOf(weight, false));
    });
    if (weight > 0.25) ctx.sound(weight > 0.5 ? "hit_heavy" : "hit_light", foe.x, foe.z, delay + CONTACT, volume * 0.8);
  }

  /** Góp quân mất của một bên vào sổ, tới lượt thì đưa ra hiện thành số. */
  #tally(ctx: Ctx, unit: Unit): void {
    const every = tallyEvery(unit.side, this.#roster.fights);
    if ((unit.turn + Math.floor(hashText(unit.id) * 12)) % every !== 0) return;
    const { id, side, x, z } = unit;
    // Nhìn gần thì số của đánh thường bay lên từ khối đệ tử, của ma đầu từ ngang ngực nó. Còn lại từ trên thanh quân.
    const y = unit.kind === "boss" ? lerp(unit.y, unit.barY, 0.5) : unit.kind === "army" && ctx.zoom === "near" ? unit.y + 1.05 * ctx.grow : overBar(ctx, unit, 0);
    if (unit.owedLost > 0) this.#losses.push({ id, side, x, y, z, amount: unit.owedLost, weight: weightOf(unit.owedShare / every, 1), heal: false });
    if (unit.owedHeal > 0) this.#losses.push({ id, side, x, y, z, amount: unit.owedHeal, weight: weightOf(unit.owedHeal, unit.total), heal: true });
    unit.owedLost = unit.owedShare = unit.owedHeal = 0;
  }

  #showLosses(ctx: Ctx, now: number): void {
    const near = ctx.zoom === "near" ? 1.6 : ctx.zoom === "mid" ? 2.6 : 9;
    const limit = ctx.zoom === "near" ? 10 : ctx.zoom === "mid" ? 8 : 3;
    for (const loss of mergeLosses(this.#losses, near, limit)) {
      const unit = this.#roster.units.get(loss.id);
      const foe = this.#roster.foes.get(loss.id);
      if (ctx.zoom === "far" && loss.side !== "mine" && loss.side !== "foe") continue;
      // Số hiện đúng lúc đòn của đối thủ chạm tới.
      const delay = loss.heal ? 0.55 : Math.max(0, (foe?.strikeAt ?? now) - now + CONTACT);
      const away = foe && unit ? Math.sign(unit.x - foe.x) : 0;
      const style = loss.heal ? NUMBER_STYLE.heal : NUMBER_STYLE[loss.side];
      const sign = loss.heal ? "+" : loss.side === "mine" ? "−" : "";
      const size = numberSize(loss.weight, false) * (loss.side === "other" ? 0.8 : 1);
      ctx.numbers.show(sign + plainNumber(loss.amount), loss.x + away * 0.25, loss.y + (loss.heal ? 0.35 : 0), loss.z, size, style, 0.25 + loss.weight * 0.25, away * 14, delay, 0.95);
    }
  }

  // ───────────── Sự kiện lớn ─────────────

  #run(ctx: Ctx, frame: Frame, effect: Effect, locate: (id: string) => Spot | null): void {
    const find = (id: string): Unit | null => {
      const fresh = !this.#roster.units.has(id);
      const unit = this.#find(id);
      // Bên vừa vào trận chưa được đặt chỗ ở khung hình này.
      if (unit && fresh && !this.#roster.place(unit, locate(id), frame, this.#ground)) {
        this.#roster.units.delete(id);
        return null;
      }
      return unit;
    };
    if (effect.kind === "signature") for (const hit of effect.hits) this.#claims.claim(hit.unit, hit.lost);
    if (effect.kind === "build_done" || !inRect(frame.rect, effect.x, effect.y, 5)) return;
    switch (effect.kind) {
      case "signature":
        return cast(ctx, effect, find);
      case "duel":
        return duel(ctx, effect, find);
      case "ambush":
        return ambush(ctx, effect, find);
      case "trap":
        return trap(ctx, effect, find);
      case "structure_down":
        return structureDown(ctx, effect);
      case "aid":
        return aid(ctx, effect);
      case "battle_start":
        return battleStart(ctx, effect);
      case "boss_down":
        return bossDown(ctx, effect);
      case "battle_end": {
        const winner = effect.winner ? find(effect.winner) : null;
        if (winner) victory(ctx, winner, winner.relation === "mine");
      }
    }
  }

  /** Một bên rời trận. Hết quân thì diễn cảnh tan hàng. */
  #leaveFight(ctx: Ctx, frame: Frame, unit: Unit): void {
    this.#ticks.delete(unit.id);
    if (unit.kind !== "army" || unit.left > 120 || !inRect(frame.rect, unit.x, unit.z, 2)) return;
    routed(ctx, unit);
    ctx.sound("rout", unit.x, unit.z, 0, unit.relation === "mine" ? 1 : 0.6);
  }

  // ───────────── Thế trận, dừng hình, rung ─────────────

  /** Trận của mình: mũi tên giấy trên đất đẩy về phía bên đang mất quân nhanh hơn. */
  #drawTide(ctx: Ctx, frame: Frame, now: number): void {
    if (ctx.zoom === "far") return;
    for (const unit of this.#roster.units.values()) {
      if (unit.relation !== "mine") continue;
      const foe = this.#roster.foes.get(unit.id);
      if (!foe || unit.turn < 3 || now - unit.tickAt > 2.5 || !inRect(frame.rect, unit.x, unit.z, 1)) continue;
      const gap = clamp(Math.log2((foe.bleed + 0.001) / (unit.bleed + 0.001)) / 1.6, -1, 1);
      const force = Math.abs(gap);
      if (force < 0.12) continue;
      const [from, to] = gap > 0 ? [unit, foe] : [foe, unit];
      const dx = to.leadX - from.leadX;
      const dz = to.leadZ - from.leadZ;
      const color = RELATION_COLOR[gap > 0 ? "mine" : "foe"];
      const beat = ctx.calm ? 0 : 0.06 * Math.sin(now * 5);
      const t = (to.kind === "army" ? 0.45 : 0.3) + beat;
      ctx.kit.liveGlyph("push", from.leadX + dx * t, from.leadY + 0.06, from.leadZ + dz * t + 0.3 * ctx.grow, (0.34 + 0.3 * force) * ctx.grow, color, FX_COLOR.paper, 0.5 + 0.4 * force, Math.atan2(dx, -dz), 2);
    }
  }

  #jolt(stopSeconds: number, pixels: number): void {
    const ctx = this.#ctx!;
    if (ctx.zoom !== "near" || ctx.calm) return;
    const now = shared.uTime.value;
    if (stopSeconds > 0 && now - this.#stoppedAt > STOP_GAP) {
      this.#stoppedAt = now;
      this.#stopLeft = stopSeconds;
    }
    if (pixels > this.#shake.size * (this.#shake.left / SHAKE_FOR)) {
      this.#shake.size = pixels;
      this.#shake.left = SHAKE_FOR;
    }
  }

  /** Dừng hình và rung chạy theo giờ thật, vì giờ của cảnh đang đứng lại. */
  #settle(frame: Frame): void {
    this.#stopLeft = Math.max(0, this.#stopLeft - frame.dt);
    this.timeScale = this.#stopLeft > 0 ? 0 : 1;
    const shake = this.#shake;
    const camera: PerspectiveCamera = frame.camera;
    if (shake.left > 0) {
      const width = 2 / shared.uPixel.value.x;
      const height = 2 / shared.uPixel.value.y;
      const k = (shake.left / SHAKE_FOR) ** 2 * shake.size;
      // Hai nhịp lệch nhau, tắt dần: rung như đất dội chứ không nhảy loạn.
      const t = (SHAKE_FOR - shake.left) * 62;
      camera.setViewOffset(width, height, Math.sin(t) * k * 0.6, Math.cos(t * 1.27) * k, width, height);
      this.#offset = true;
      shake.left = Math.max(0, shake.left - frame.dt);
      this.active = true;
    } else if (this.#offset) {
      camera.clearViewOffset();
      this.#offset = false;
    }
    if (this.#stopLeft > 0) this.active = true;
  }

  #sound(name: SoundName, x: number, z: number, delay: number, volume = 1): void {
    const { distance } = this.#center;
    const away = Math.hypot(x - this.#center.x, z - this.#center.z) / (distance * 0.75);
    const level = volume * clamp(1.25 - away, 0, 1) * clamp(34 / distance, 0.3, 1);
    if (level > 0.06) play(name, level, delay);
  }

  // ───────────── Dáng đạo quân ─────────────

  /** Dáng của một đạo lúc này, `null` khi đứng bình thường. Đối tượng trả về được dùng lại cho lần gọi sau. */
  pose(id: string): UnitPose | null {
    const unit = this.#roster.units.get(id);
    if (!unit) return null;
    const now = shared.uTime.value;
    const pose = this.#pose;
    const cast = now - unit.castAt;
    pose.cast = cast < 0 ? 0 : cast < WIND_UP ? ease.out(cast / WIND_UP) : pulse(cast - WIND_UP, 0, 0.5);
    const swing = now - unit.strikeAt;
    // Bổ xuống trong khoảng 0,14 giây cuối trước lúc chạm, rồi thu về chậm hơn.
    pose.strike = swing < CONTACT - 0.14 || swing > CONTACT + 0.38 ? 0 : swing < CONTACT ? ease.in((swing - CONTACT + 0.14) / 0.14) : 1 - ease.inOut((swing - CONTACT) / 0.38);
    pose.recoil = unit.recoil * pulse(now - unit.recoilAt, 0.06, 0.42);
    pose.pushX = unit.pushX;
    pose.pushZ = unit.pushZ;
    pose.charge = canCast(unit) ? chargeOf(unit) : 0;
    return pose;
  }

  dispose(): void {
    this.leave();
    this.#ctx?.kit.dispose();
    this.#ctx?.numbers.dispose();
    this.#ctx = null;
  }
}
