/**
 * Sân khấu rối giấy của trận xem nhanh: hai đội lấy đà, lao vào, khựng lại lúc chạm, rồi giật lùi; tuyệt kỹ và số quân mất
 * vẽ đè lên trên. Cả khung hình chỉ phụ thuộc vào `ms`.
 */
import { BRANCHES, heroes as heroSpecs, type BranchId, type HeroId, type SectId } from "@smtb/config";
import type { SideReport } from "@smtb/protocol";
import { branchShares } from "@smtb/sim/shared";
import { aimsAtOwn, between, clamp, drawAct, easeIn, easeOut, mix, put, rand, ring, scatter, spring, type Act, type Point } from "./fx.ts";
import { bodySprite, burst, crescent, cutout, disc, ink, label, outline, paint, paletteOf, scrapOf, sheet, stamp, weaponSprite, whiteOf, type Ctx } from "./paper.ts";
import { DUEL, INTRO, OUTRO, split, type Beat, type Script } from "./script.ts";

export type Who = "mine" | "foe";
const other = (who: Who): Who => (who === "mine" ? "foe" : "mine");

type Figure = { branch: BranchId; inner: boolean; /** Những lúc ngã xuống và đứng dậy, theo thứ tự thời gian. */ turns: { at: number; down: boolean }[] };
type Force = { sect: SectId | null; heroes: HeroId[]; figures: Figure[] };
/** `show`: diễn luôn tuyệt kỹ của người thắng. `boost`: dòng chữ bay lên ở người thắng. */
export type Duel = { winner: Who | null; show?: boolean; boost?: string };
export type Scene = Record<Who, Force> & { script: Script; duel: Duel | null; winner: Who | null; ambusher: Who | null };

const MAX_FIGURES = 18;
export function forceOf(side: SideReport, beats: readonly Beat[], who: Who): Force {
  const count = side.initial > 0 ? Math.max(4, Math.min(MAX_FIGURES, Math.round(4 + Math.log2(1 + side.initial / 60) * 2.6))) : 0;
  const shares = branchShares(side.troops);
  // Hộ Pháp đứng trước, Cơ Quan đứng sau cùng.
  const branches = BRANCHES.flatMap((b) => Array.from({ length: Math.round(shares[b] * count) }, () => b));
  while (branches.length < count) branches.push(branches.at(-1) ?? "guard");
  branches.length = count;
  const figures = branches.map((branch): Figure => ({ branch, inner: (side.troops[`${branch}2`] ?? 0) > (side.troops[`${branch}1`] ?? 0), turns: [] }));
  // Ngã rải rác trong đội hình chứ không theo hàng.
  const order = figures.map((_, i) => i).sort((a, b) => rand(side.initial, a) - rand(side.initial, b));
  let down = 0;
  for (const beat of beats) {
    const left = beat.left[who];
    const next = left <= 0 ? count : Math.min(count - 1, Math.round((1 - left / side.initial) * count));
    for (; down < next; down++) figures[order[down]!]!.turns.push({ at: beat.impact + 40 + rand(down, 9) * 150, down: true });
    for (; down > next; down--) figures[order[down - 1]!]!.turns.push({ at: beat.impact + 60 + rand(down, 8) * 260, down: false });
  }
  return { sect: side.sect, heroes: side.heroes.map((h) => h.id), figures };
}

// ───────────── Chỗ đứng ─────────────

type Field = Record<Who, Point> & { w: number; h: number; /** Cỡ của mọi thứ trên sân, 1 là sân rộng 335 điểm ảnh. */ u: number; size: number; gap: number; dir: Point };
function fieldOf(w: number, h: number, solo: boolean): Field {
  const wide = w > h * 1.25;
  const u = Math.max(0.72, Math.min(1.8, Math.min(w / (wide ? 500 : 335), h / (wide ? 310 : 400))));
  const mine = solo ? { x: w * 0.25, y: h * 0.8 } : wide ? { x: w * 0.25, y: h * 0.66 } : { x: w * 0.28, y: h * 0.7 };
  const foe = solo ? { x: w * 0.75, y: h * 0.74 } : wide ? { x: w * 0.75, y: h * 0.56 } : { x: w * 0.71, y: h * 0.4 };
  const gap = Math.hypot(foe.x - mine.x, foe.y - mine.y);
  return { w, h, u, size: 56 * u, gap, mine, foe, dir: { x: (foe.x - mine.x) / gap, y: (foe.y - mine.y) / gap } };
}

// ───────────── Dáng của mỗi bên ─────────────

/** `push`: tiến về phía địch. `swing`: góc vung vũ khí. */
type Pose = { push: number; lift: number; tilt: number; swing: number; white: boolean; alpha: number };
const REST = -0.35;

/** Khựng lại một chút ngay lúc chạm rồi mới bật ra. */
const HOLD = { quiet: 55, cast: 95 };

function poseOf(scene: Scene, f: Field, who: Who, ms: number, lag: number, still: boolean): Pose {
  const pose: Pose = { push: 0, lift: 0, tilt: 0, swing: REST, white: false, alpha: 1 };
  const { beats, length } = scene.script;
  const { u } = f;
  const ending = ms - (length - OUTRO);
  if (ending > 0 && scene.winner) {
    if (scene.winner === who) {
      if (!still) pose.lift = Math.abs(Math.sin((ms + lag * 4) / 150)) * 11 * u * clamp(ending / 200);
      pose.swing = -1.3;
    } else {
      pose.push = still ? 0 : -f.size * 2.6 * easeIn((ending - lag) / 900);
      pose.lift = still ? 0 : Math.abs(Math.sin((ms + lag * 5) / 70)) * 4 * u;
      pose.alpha = 1 - clamp((ending - 350) / 500);
    }
    return pose;
  }
  if (still) return pose;

  const beat = beats.findLast((b) => ms >= b.start);
  if (!beat) {
    // Chạy vào sân. Bên bị đánh úp thì đã đứng sẵn, chưa kịp hay biết.
    if (scene.ambusher === other(who)) return pose;
    const t = (ms - lag) / (INTRO * (scene.ambusher ? 0.62 : 0.86));
    pose.push = -(f.size * 2.4) * (1 - easeOut(t));
    pose.lift = t < 1 ? Math.abs(Math.sin((ms + lag * 3) / 62)) * 5 * u : 0;
    pose.alpha = clamp(t * 4);
    return pose;
  }

  const wind = clamp((ms - lag * 0.5 - beat.start) / (beat.impact - beat.start));
  const after = ms - lag * 0.5 - beat.impact;
  const kind = beat.cast && heroSpecs[beat.cast.hero].active?.kind;
  const mine = beat.cast && (beat.cast.mine ? "mine" : "foe") === who;
  const initial = Math.max(1, beat.left[who] + beat.lost[who]);
  const hurt = clamp((beat.lost[who] / initial) * 5);
  // Đòn lớn thì cả đội trúng chớp trắng, đòn thường chỉ vài người.
  pose.white = beat.lost[who] > 0 && ms >= beat.impact && ms < beat.impact + 75 && (beat.cast ? !mine && kind !== "poison" : lag < 26);

  if (!beat.cast || !kind) {
    const reach = f.gap * 0.3 * (beat.leads === who ? 1.05 : 0.78);
    const back = -13 * u;
    if (after < 0) {
      const go = (wind - 0.5) / 0.5;
      pose.push = go <= 0 ? back * easeOut(wind / 0.5) : mix(back, reach, easeIn(go));
      pose.swing = go <= 0 ? mix(REST, -1.5, easeOut(wind / 0.5)) : mix(-1.5, 1, easeIn(go));
      pose.tilt = go <= 0 ? -0.16 * easeOut(wind / 0.5) : mix(-0.16, 0.3, easeIn(go));
    } else {
      const t = after - HOLD.quiet;
      pose.push = mix(reach, 0, easeOut(t / 290)) - (9 + 26 * hurt) * u * Math.sin(Math.PI * clamp(t / 285));
      pose.swing = mix(1, REST, easeOut(t / 240));
      pose.tilt = mix(0.3, 0, easeOut(t / 120)) - 0.4 * hurt * Math.sin(Math.PI * clamp(t / 260));
      pose.lift = t > 0 ? Math.sin(Math.PI * clamp(t / 250)) * (5 + 12 * hurt) * u : 0;
    }
    return pose;
  }

  if (mine) {
    pose.tilt = after < 0 ? -0.12 * easeOut(wind) : 0;
    pose.swing = after < 0 ? mix(REST, -1.5, easeOut(wind)) : mix(1, REST, easeOut((after - 300) / 200));
    // Chiêu che chở thì cả đội nhảy lên hưởng ứng, còn lại thừa thế xông tới.
    if (aimsAtOwn(kind)) pose.lift = Math.sin(Math.PI * clamp((after - 80) / 300)) * 12 * u;
    else pose.push = after < 0 ? -7 * u * easeOut(wind) : f.gap * 0.2 * Math.sin(Math.PI * clamp((after - 60) / 460));
    return pose;
  }
  if (kind === "guard") {
    // Xông vào rồi bị dội ra.
    const t = clamp((after - 40) / 430);
    pose.push = f.gap * 0.3 * Math.sin(Math.PI * t) * (t > 0 && t < 1 ? 1 : 0);
    pose.swing = after < 40 ? REST : mix(1, REST, t);
    return pose;
  }
  if (kind === "renew") return pose;
  pose.tilt = -0.14 * easeOut((wind - 0.4) / 0.6);
  if (after < 0) {
    pose.push = -5 * u * easeOut((wind - 0.4) / 0.6) + (wind > 0.5 ? Math.sin(ms / 17 + lag) * 1.2 * u : 0);
    return pose;
  }
  if (kind === "poison" || kind === "hinder") {
    pose.push = Math.sin(ms / 21 + lag) * 2.6 * u * (1 - clamp((after - 420) / 300));
    pose.tilt = -0.14 * (1 - clamp(after / 500));
    return pose;
  }
  const t = after - HOLD.cast;
  const blow = beat.cast.brief ? 0.6 : 1;
  pose.push = -(26 + 26 * hurt) * blow * u * Math.sin(Math.PI * clamp(t / 520) ** 0.62);
  pose.lift = t > 0 ? Math.sin(Math.PI * clamp(t / 340)) * (14 + 12 * hurt) * blow * u : 0;
  pose.tilt = -(0.16 + 0.5 * blow * Math.sin(Math.PI * clamp(t / 420) ** 0.7));
  return pose;
}

// ───────────── Vẽ ─────────────

const FIGURE = 1.28;
function drawFigure(c: Ctx, f: Field, sect: SectId | null, who: Who, figure: Figure, i: number, at: Point, pose: Pose, ms: number): void {
  const face = who === "mine" ? 1 : -1;
  const size = FIGURE * f.u;
  const last = figure.turns.findLast((t) => ms >= t.at);
  const t = last ? ms - last.at : 0;
  let { lift, tilt, alpha } = pose;
  let back = 0;
  let scale = 1;
  if (last?.down) {
    const go = easeOut(t / 430);
    back = -(22 + rand(i, 3) * 26) * f.u * go;
    lift = Math.sin(Math.PI * clamp(t / 400)) * 26 * f.u;
    tilt = -(1.45 + rand(i, 5) * 0.25) * go;
    alpha *= 1 - clamp((t - 620) / 700);
  } else if (last) scale = spring(t / 320);
  if (alpha <= 0.02) return;
  const x = at.x + (pose.push + back) * (last?.down ? face : f.dir.x * face);
  const y = at.y + (last?.down ? 0 : pose.push * f.dir.y * face);
  put(c, { x, y }, () => disc(c, 0, 0, 10 * size * (1 - lift / (90 * f.u)), ink()), { sx: 1, sy: 0.34, alpha: 0.2 * alpha });
  const white = pose.white && !last?.down ? whiteOf : <T>(s: T): T => s;
  put(c, { x, y: y - lift }, () => {
    stamp(c, white(bodySprite(figure.branch, sect, figure.inner)), size);
    // Cần bắn của xe Cơ Quan gắn ở đỉnh giá, vũ khí khác cầm ở tay trước.
    const hand = figure.branch === "siege" ? { x: 1.5 * size, y: -26 * size } : { x: 5 * size, y: -14 * size };
    const swing = figure.branch === "ranged" ? (pose.swing - REST) * 0.2 : pose.swing;
    put(c, hand, () => stamp(c, white(weaponSprite(figure.branch, sect, figure.inner)), size), { turn: swing });
  }, { turn: tilt * face, sx: face * scale, sy: scale, alpha });
}

/** Người dẫn đội: chân dung dán trên que tre như con rối. */
function drawHero(c: Ctx, hero: HeroId, who: Who, at: Point, tall: number, { lift = 0, tilt = 0, alpha = 1, white = false }: Partial<Pose>): void {
  const face = who === "mine" ? 1 : -1;
  const art = cutout(hero);
  const pal = paletteOf(heroSpecs[hero].sect);
  put(c, at, () => disc(c, 0, 0, tall * 0.3, ink()), { sx: 1, sy: 0.3, alpha: 0.24 * alpha });
  put(c, { x: at.x, y: at.y - lift }, () => {
    sheet(c, [[-tall * 0.018, 0], [-tall * 0.018, -tall * 0.3], [tall * 0.018, -tall * 0.3], [tall * 0.018, 0]], paint("hoe-dark"), 1);
    c.translate(0, -tall * 0.14);
    if (art) stamp(c, white ? whiteOf(art) : art, tall / 100);
    else disc(c, 0, -tall * 0.4, tall * 0.3, pal.main, 2);
    // Tấm đế màu phái che chỗ cắt ngang thân.
    sheet(c, [[-tall * 0.33, -tall * 0.07], [tall * 0.33, -tall * 0.07], [tall * 0.26, tall * 0.05], [-tall * 0.26, tall * 0.05]], pal.main, 1.6);
    sheet(c, [[0, -tall * 0.07], [tall * 0.33, -tall * 0.07], [tall * 0.26, tall * 0.05], [0, tall * 0.05]], pal.dark);
  }, { turn: tilt * face, alpha });
}

type Blow = { at: Point; ms: number; power: number; face: number; seed: number };
/** Chỗ đòn chạm: tia giấy tóe ra và hai nhát chém chéo nhau. */
function drawBlow(c: Ctx, f: Field, { at, ms, power, face, seed }: Blow): void {
  if (ms < 0 || ms > 320) return;
  const r = f.size * (0.5 + 0.55 * power);
  put(c, at, () => {
    burst(c, r, 9, seed);
    c.fillStyle = paint("hoe");
    c.fill();
    outline(c, 1.8);
    burst(c, r * 0.6, 8, seed + 0.4);
    c.fillStyle = paint("paper");
    c.fill();
  }, { sx: spring(ms / 90), alpha: 1 - clamp((ms - 90) / 130) });
  for (const [i, turn] of [-0.75, 0.55].entries()) {
    const t = clamp((ms - i * 55) / 130);
    if (t <= 0) continue;
    put(c, at, () => {
      c.translate(0, r * 1.5);
      crescent(c, r * 2, -Math.PI / 2 - 0.62, -Math.PI / 2 - 0.62 + 1.24 * easeOut(t), r * 0.3);
      c.fillStyle = paint("paper");
      c.fill();
      outline(c, 1.8);
    }, { turn: turn + (rand(seed, i) - 0.5) * 0.5, sx: face, sy: 1, alpha: 1 - clamp((ms - 150 - i * 40) / 130) });
  }
}

/** Con số nảy lên rồi rơi về, tan dần. */
function drawNumber(c: Ctx, at: Point, text: string, px: number, ms: number, tone: "deal" | "take" | "heal", calm: boolean): void {
  const life = 880;
  if (ms < 0 || ms > life) return;
  const pop = calm ? 1 : ms < 90 ? mix(0.3, 1.45, easeOut(ms / 90)) : mix(1.45, 1, easeOut((ms - 90) / 150));
  const hop = calm ? 0 : Math.sin(Math.PI * clamp(ms / 300)) * 0.9 + easeOut(ms / life) * 0.9;
  const [fill, edge] = tone === "deal" ? ["hoe-light", "ink"] : tone === "heal" ? ["dong-light", "ink"] : ["son", "paper"];
  put(c, { x: at.x, y: at.y - hop * px }, () => label(c, text, px, paint(fill), paint(edge)), { sx: pop, alpha: 1 - clamp((ms - life + 260) / 260) });
}
const number = new Intl.NumberFormat("vi-VN");

/** Nơi hai bên đứng khi tỷ võ, và các mốc của màn ấy. */
function drawDuel(c: Ctx, f: Field, scene: Scene, duel: Duel, homes: Record<Who, Point>, tall: number, ms: number, calm: boolean): void {
  const solo = !scene.mine.figures.length;
  const middle = between(f.mine, f.foe, 0.5);
  const wind = clamp((ms - DUEL.ready) / (DUEL.impact - DUEL.ready));
  const after = ms - DUEL.impact;
  const big = solo ? 1 : 1.35;
  const gone = solo ? 0 : easeIn((ms - DUEL.leave) / (DUEL.end - DUEL.leave));
  const spot = (who: Who): Point => {
    const face = who === "mine" ? 1 : -1;
    const ready = { x: middle.x - face * f.size * (solo ? 1.35 : 1.15), y: middle.y + f.size * 0.75 };
    const step = solo ? 1 : easeOut((ms - DUEL.start) / (DUEL.reveal - DUEL.start - 60));
    let push = 0;
    if (!calm) {
      if (after < 0) push = wind < 0.45 ? -12 * f.u * easeOut(wind / 0.45) : mix(-12 * f.u, f.size * 0.5, easeIn((wind - 0.45) / 0.55));
      else if (duel.winner === who) push = mix(f.size * 0.5, 0, easeOut((after - 90) / 260));
      else push = mix(f.size * 0.5, 0, easeOut((after - 60) / 120)) - f.size * (duel.winner ? (solo ? 0.55 : 0.85) : 0.35) * easeOut((after - 70) / 300);
    }
    const from = between(homes[who], ready, step * (1 - gone));
    return { x: from.x + push * face * (1 - gone), y: from.y };
  };
  const spots = { mine: spot("mine"), foe: spot("foe") };
  const chest = (p: Point): Point => ({ x: p.x, y: p.y - tall * 0.5 });
  const champion = duel.winner && scene[duel.winner].heroes[0];
  const skill = champion && heroSpecs[champion].active;
  const act: Act | null = duel.show && duel.winner && champion && skill ? { hero: champion, skill, from: chest(spots[duel.winner]), own: chest(spots[duel.winner]), foe: chest(spots[other(duel.winner)]), size: f.size * 0.95, wind, after } : null;
  // Hào quang sau lưng người thắng.
  if (duel.winner && after > 60 && !gone) put(c, chest(spots[duel.winner]), () => {
    burst(c, tall * 0.95, 14, calm ? 0 : ms / 1_400, 0.62);
    c.fillStyle = paint("hoe-light");
    c.fill();
  }, { sx: calm ? 1 : spring((after - 60) / 260), alpha: 0.8 * (solo ? 1 : 1 - clamp((ms - DUEL.leave) / 200)) });
  if (act && ms >= DUEL.ready) drawAct(c, act, "under", calm);
  for (const who of ["foe", "mine"] as const) {
    const hero = scene[who].heroes[0];
    if (!hero) continue;
    const lost = duel.winner === other(who) && after > 60;
    const tilt = calm ? 0 : after < 0 ? (wind < 0.45 ? -0.14 * easeOut(wind / 0.45) : mix(-0.14, 0.22, easeIn((wind - 0.45) / 0.55))) : lost ? -0.5 * easeOut((after - 60) / 220) * (1 - (solo ? 0.5 : 1) * easeOut((after - 420) / 300)) : mix(0.22, 0, easeOut((after - 90) / 200));
    const lift = calm || !lost ? 0 : Math.sin(Math.PI * clamp((after - 70) / 320)) * 22 * f.u;
    drawHero(c, hero, who, spots[who], tall * mix(big, 1, gone), { tilt: tilt * (1 - gone), lift, white: lost && after < 130 });
  }
  if (act && ms >= DUEL.ready) drawAct(c, act, "over", calm);
  const hit = duel.winner ? chest(spots[other(duel.winner)]) : chest(middle);
  drawBlow(c, f, { at: duel.winner ? between(hit, chest(middle), 0.4) : hit, ms: after, power: 1, face: duel.winner === "foe" ? -1 : 1, seed: 5 });
  const loser = duel.winner && scene[other(duel.winner)].heroes[0];
  if (!calm && loser) scatter(c, hit, scrapOf[heroSpecs[loser].sect], paletteOf(heroSpecs[loser].sect), { seed: 77, count: 14, ms: after, power: 260 * f.u, size: 7 * f.u });
  if (duel.winner && duel.boost) drawNumber(c, { x: spots[duel.winner].x, y: spots[duel.winner].y - tall * 1.3 }, duel.boost, 25 * f.u, after - 240, "deal", calm);
}

/** Rung giảm dần sau mỗi cú chạm. */
const jolt = (ms: number, span: number): number => (ms < 0 || ms > span ? 0 : (1 - ms / span) ** 2);

export function drawStage(c: Ctx, w: number, h: number, scene: Scene, ms: number, calm: boolean): void {
  const solo = !scene.mine.figures.length && !scene.foe.figures.length;
  const f = fieldOf(w, h, solo);
  /** Đủ xa để phủ kín màn hình, vì sân chỉ là một phần của nó. */
  const reach = Math.max(w, h) * 2;
  const { beats } = scene.script;
  const tall = (solo ? 150 : 82) * f.u;
  const now = beats.findLast((b) => ms >= b.start) ?? null;
  const dueling = !!scene.duel && ms >= DUEL.start && (solo || ms < DUEL.end);

  c.save();
  if (!calm) {
    // Rung nhẹ và dí máy quay vào chỗ trúng đòn.
    const struck = scene.duel && ms >= DUEL.impact && ms < DUEL.end ? { ms: ms - DUEL.impact, power: 7 } : now ? { ms: ms - now.impact, power: !now.cast ? 3.2 : now.cast.brief ? 5 : 9.5 } : null;
    const k = struck ? jolt(struck.ms, 300) : 0;
    if (struck && k > 0) {
      c.translate(w / 2 + Math.sin(struck.ms * 0.11) * struck.power * k * f.u, h / 2 + Math.cos(struck.ms * 0.145) * struck.power * 0.7 * k * f.u);
      c.scale(1 + (struck.power / 260) * k, 1 + (struck.power / 260) * k);
      c.translate(-w / 2, -h / 2);
    }
  }

  const places = (who: Who): { home: Point; ranks: Point[]; leads: Point[] } => {
    const face = who === "mine" ? 1 : -1;
    const home = f[who];
    const rows = 4;
    const count = scene[who].figures.length;
    const cols = Math.ceil(count / rows);
    return {
      home,
      ranks: Array.from({ length: count }, (_, i) => {
        const col = Math.floor(i / rows);
        const row = i % rows;
        // Hàng cuối thiếu người thì dồn vào giữa.
        const inCol = col === cols - 1 ? count - col * rows : rows;
        return {
          x: home.x + face * (((cols - 1) / 2 - col) * 22 + 6 + (row - 1.5) * 3 + (rand(i, 1) - 0.5) * 6) * f.u,
          y: home.y + ((row - (inCol - 1) / 2) * 19 + (rand(i, 2) - 0.5) * 5) * f.u + f.size * 0.25,
        };
      }),
      leads: scene[who].heroes.map((_, i) => ({ x: home.x - face * (i ? f.size * 0.75 : f.size * 0.12), y: home.y - f.size * (i ? 0.42 : 0.3) })),
    };
  };
  const stand = { mine: places("mine"), foe: places("foe") };
  const middleOf = (who: Who, ms: number): Point => {
    const { push } = poseOf(scene, f, who, ms, 0, calm);
    const face = who === "mine" ? 1 : -1;
    return { x: f[who].x + push * f.dir.x * face, y: f[who].y + push * f.dir.y * face };
  };

  /** Tuyệt kỹ của nhịp này và phần dư của nhịp trước. */
  const acts = beats.flatMap((b): { beat: Beat; act: Act }[] => {
    const skill = b.cast && heroSpecs[b.cast.hero].active;
    if (!b.cast || !skill || ms < b.start || ms > b.impact + 1_100) return [];
    const who = b.cast.mine ? "mine" : "foe";
    const from = stand[who].leads[0] ?? f[who];
    return [{ beat: b, act: { hero: b.cast.hero, skill, from: { x: from.x + (who === "mine" ? 1 : -1) * f.size * 0.3, y: from.y - f.size * 0.6 }, own: f[who], foe: middleOf(other(who), Math.min(ms, b.impact)), size: f.size, wind: clamp((ms - b.start) / (b.impact - b.start)), after: ms - b.impact } }];
  });

  // Trời sầm lại và tia giấy tỏa ra sau lưng người tung tuyệt kỹ.
  const star = acts.findLast(({ act }) => act.after < 320);
  if (star) {
    const { act, beat } = star;
    const dark = (act.after < 0 ? clamp(act.wind / 0.35) : 1 - clamp(act.after / 320)) * (beat.cast!.brief ? 0.5 : 1);
    c.fillStyle = ink(0.46 * dark);
    c.fillRect(-reach, -reach, reach * 3, reach * 3);
    const pal = paletteOf(heroSpecs[act.hero].sect);
    put(c, act.from, () => {
      for (let i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6);
        sheet(c, [[0, 0], [reach, -reach * 0.11], [reach, reach * 0.11]], pal.light);
      }
    }, { turn: calm ? 0 : ms / 1_500, alpha: 0.3 * dark });
  }
  for (const { act } of acts) drawAct(c, act, "under", calm);

  // Ai đứng cao hơn trên màn hình thì vẽ trước.
  const cast: { y: number; draw: () => void }[] = [];
  for (const who of ["mine", "foe"] as const) {
    const { sect, figures, heroes } = scene[who];
    for (const [i, figure] of figures.entries()) {
      const at = stand[who].ranks[i]!;
      const lag = rand(i, 6) * 70;
      cast.push({ y: at.y, draw: () => drawFigure(c, f, sect, who, figure, i, at, poseOf(scene, f, who, ms, lag, calm), ms) });
    }
    for (const [i, hero] of heroes.entries()) {
      if (i === 0 && dueling) continue;
      const at = stand[who].leads[i]!;
      const pose = poseOf(scene, f, who, ms, i * 30, calm);
      const face = who === "mine" ? 1 : -1;
      const casting = now?.cast && (now.cast.mine ? "mine" : "foe") === who && i === 0 ? now : null;
      // Người ra chiêu bật lên trước đội, lớn hẳn ra, rồi lùi về.
      const rise = !casting || calm ? 0 : ms < casting.impact ? spring((ms - casting.start) / 260) : 1 - easeOut((ms - casting.impact - 160) / 300);
      const grow = 1 + rise * (casting?.cast?.brief ? 0.2 : 0.42);
      cast.push({
        y: at.y + (rise > 0.02 ? f.size : 0),
        draw: () => drawHero(c, hero, who, { x: at.x + (pose.push * f.dir.x + rise * f.size * 0.42) * face, y: at.y + pose.push * f.dir.y * face + rise * f.size * 0.2 }, tall * grow * (i ? 0.72 : 1), { ...pose, lift: pose.lift + rise * f.size * 0.16, white: pose.white && !casting }),
      });
    }
  }
  for (const { draw } of cast.sort((a, b) => a.y - b.y)) draw();
  if (dueling) drawDuel(c, f, scene, scene.duel!, { mine: stand.mine.leads[0] ?? f.mine, foe: stand.foe.leads[0] ?? f.foe }, tall, ms, calm);
  for (const { act } of acts) drawAct(c, act, "over", calm);

  for (const [i, beat] of beats.entries()) {
    const after = ms - beat.impact;
    if (after < 0 || after > 1_300) continue;
    const kind = beat.cast && heroSpecs[beat.cast.hero].active?.kind;
    const face = beat.leads === "mine" ? 1 : -1;
    const center = { mine: middleOf("mine", beat.impact), foe: middleOf("foe", beat.impact) };
    for (const who of ["mine", "foe"] as const) {
      const lost = beat.lost[who];
      const share = clamp((Math.abs(lost) / Math.max(1, beat.left[who] + Math.max(0, lost))) * 4);
      const byCast = !!kind && (beat.cast!.mine ? "mine" : "foe") !== who;
      const chest = { x: center[who].x, y: center[who].y - f.size * 0.3 };
      if (lost > 0) {
        if (!kind) drawBlow(c, f, { at: between(chest, between(center.mine, center.foe, 0.5), 0.5), ms: after, power: share * 0.6, face, seed: i * 2 + (who === "mine" ? 0 : 1) });
        else if (byCast && kind !== "poison") drawBlow(c, f, { at: chest, ms: after, power: 0.55 + share * 0.5, face: beat.cast!.mine ? 1 : -1, seed: i * 2 });
        const sect = scene[who].sect;
        if (!calm) scatter(c, chest, sect ? scrapOf[sect] : "shard", paletteOf(sect), { seed: i * 2 + (who === "mine" ? 1 : 0), count: Math.round(byCast ? 18 + share * 10 : 6 + share * 10), ms: after, power: (byCast ? 330 : 190) * f.u, size: (byCast ? 7.5 : 5.5) * f.u });
        if (!calm && byCast) ring(c, { x: center[who].x, y: center[who].y + f.size * 0.6 }, f.size * (0.5 + 1.9 * easeOut(after / 420)), 8 * (1 - clamp(after / 420)), paint("paper"), 0.9);
      }
      if (!lost) continue;
      // Hạ độc thì hao dần từng chút, còn lại là một con số lớn.
      const parts = kind === "poison" && byCast && lost > 3 ? split(lost, 4) : [lost];
      const px = (byCast ? 25 + share * 15 : 17 + share * 9) * f.u * (parts.length > 1 ? 0.68 : 1);
      for (const [n, part] of parts.entries()) {
        const drip = parts.length > 1;
        const spot = { x: chest.x + (drip ? (n % 2 ? 0.55 : -0.55) * f.size : ((i % 3) - 1) * f.size * 0.3), y: chest.y - f.size * (0.75 + n * (drip ? 0.3 : 0)) };
        drawNumber(c, spot, `${part > 0 ? "−" : "+"}${number.format(Math.abs(part))}`, px, after - 30 - n * 130, lost < 0 ? "heal" : who === "foe" ? "deal" : "take", calm);
      }
    }
    // Chớp giấy trắng đúng một khoảnh khắc ở đòn lớn.
    if (!calm && beat.cast && !beat.cast.brief && after < 90) {
      c.fillStyle = paint("paper", 0.34 * (1 - after / 90));
      c.fillRect(-reach, -reach, reach * 3, reach * 3);
    }
  }
  c.restore();
}
