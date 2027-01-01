/**
 * Đoàn sơn tặc chở của, đi ngang chỗ nấp của một đạo Đường Môn. Ngoài bản đồ nó là một đạo sơn tặc như mọi đạo khác:
 * đi đường thật, ai chặn đánh cũng được, hết đường thì vào rừng mất. Đạo nấp rút đi giữa chừng thì nó cứ thế đi tiếp.
 *
 * Ai cũng xem được đường nó đã đi, nên đường phải dài, gãy khúc ở vài khu rừng khác nhau, và chỉ đi ngang gần chỗ nấp
 * chứ không đâm thẳng vào đó. Không phần nào gửi cho người chơi nói nó là đoàn chở của hay nó đi vì ai.
 */
import { bandit as banditSpec, convoy as config, map, RESOURCES, sectRules, type Troops } from "@smtb/config";
import { BEARINGS } from "@smtb/protocol";
import { dayEnd, dayOf } from "./activities/day.ts";
import { dispatch, prepareArmy, scheduleArmy } from "./armies.ts";
import { banditTroops } from "./battles.ts";
import type { Army, Player } from "./contract.ts";
import type { Game } from "./game.ts";
import { findPath, terrainSpeed, travelSpeed } from "./path.ts";
import { noResources } from "./rules.ts";
import { Ground } from "./terrain.ts";
import { scoreTroops } from "./troops.ts";

type Point = { x: number; y: number };
type Path = [number, number][];
type Span = readonly [number, number];

const between = (game: Game, [low, high]: Span): number => low + (high - low) * game.random();
const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Sổ của hôm nay. Bản lưu cũ chưa có thì coi như chưa gặp đoàn nào. */
function ledger(game: Game, player: Player): NonNullable<Player["convoys"]> {
  const day = dayOf(game.now);
  const { convoys } = player;
  return convoys?.day === day ? convoys : { day, count: 0, met: convoys?.met ?? false };
}

/** Chưa đánh úp được đoàn nào thì lần nấp này là "lần đầu". Hai đạo cùng nấp thì chỉ đạo vào chỗ trước được tính. */
function isFirst(game: Game, player: Player, army: Army): boolean {
  return !ledger(game, player).met && !game.armiesOf(player.id).some((other) => other !== army && other.convoyAt !== undefined);
}

// ───────────── Hẹn giờ ─────────────

/** Hẹn lúc đoàn kế tiếp lên đường. Gọi khi vừa vào chỗ nấp; `scheduleArmy` đọc `convoyAt` để đặt giờ. */
export function planConvoy(game: Game, army: Army): void {
  const player = game.player(army.owner!);
  if (player.npc) return;
  const first = isFirst(game, player, army);
  // Hôm nay đủ rồi thì tính từ đầu ngày mai.
  const from = !first && ledger(game, player).count >= config.perDay ? dayEnd(game.now) : game.now;
  army.convoyAt = Math.round(from + between(game, first ? config.first.leaveMs : config.laterMs));
}

/** Tới giờ: cho đoàn lên đường, rồi hẹn đoàn sau phòng khi đạo này vẫn còn nấp. */
export function sendConvoy(game: Game, army: Army): void {
  const player = game.player(army.owner!);
  const first = isFirst(game, player, army);
  const book = ledger(game, player);
  const sent = first || book.count < config.perDay ? launch(game, player, army, first) : null;
  planConvoy(game, army);
  if (sent !== null && first) {
    // Đoàn đầu tiên bị ai đó chặn mất giữa đường thì cho đoàn khác thế chỗ.
    army.convoyAt = Math.round(sent) + 30_000;
  } else if (sent !== null) {
    player.convoys = { ...book, count: book.count + 1 };
    game.touchQuietly(player.id);
  }
  scheduleArmy(game, army);
  game.touchArmy(army);
}

/** Người này vừa đánh úp được đoàn của mình. */
export function meetConvoy(game: Game, player: Player): void {
  const book = ledger(game, player);
  // Đoàn của lần đầu chưa tính vào sổ lúc lên đường.
  player.convoys = book.met ? book : { ...book, count: book.count + 1, met: true };
  game.touchQuietly(player.id);
}

// ───────────── Lên đường ─────────────

/** Trả về lúc đoàn đi ngang chỗ nấp, `null` nếu không tìm được đường nào. */
function launch(game: Game, player: Player, army: Army, first: boolean): number | null {
  const spot = { x: army.path[0]![0], y: army.path[0]![1] };
  const { level, share, troops } = strengthFor(army.troops);
  const walk = first ? between(game, config.first.walkMs) / 1000 : null;
  const route = planRoute(game, spot, walk);
  if (!route) return null;
  // Lần đầu mà người chơi rút rồi nấp lại thì đoàn trước không còn chở gì, để không ai gom được cả chục đoàn.
  if (first) for (const old of game.state.armies.values()) if (old.convoy?.player === player.id && old.state === "march") unload(game, old);

  const from = { x: route.path[0]![0], y: route.path[0]![1] };
  const [x, y] = route.path[route.path.length - 1]!;
  const band = prepareArmy(game, {
    owner: null,
    mode: "attack",
    heroLevel: banditSpec(level).heroLevel,
    troops,
    target: { kind: "cell", x, y },
    from,
    to: { x, y },
    extra: { convoy: { player: player.id, level, share } },
  });
  const pace = walk === null ? travelSpeed(troops) * terrainSpeed(game.land.terrain, route.path) : route.contact / walk;
  band.path = route.path;
  band.speed = pace;
  const { loot } = banditSpec(level);
  for (const key of RESOURCES) band.cargo[key] = Math.floor(loot[key] * share);
  dispatch(game, band);
  game.notify(player.id, { code: "convoy_near", params: { from: bearing(spot, from) } });
  return game.now + (route.contact / pace) * 1000;
}

function unload(game: Game, army: Army): void {
  delete army.convoy;
  army.cargo = noResources();
  game.touchArmy(army);
}

/** Cấp cao nhất vừa sức đạo nấp. Đạo nhỏ hơn cả trại cấp một thì đoàn cũng nhỏ theo, và chở ít đi chừng ấy. */
function strengthFor(lurking: Troops): { level: number; share: number; troops: Troops } {
  const limit = scoreTroops(lurking) * config.strength;
  let level = 1;
  while (level < map.banditMaxLevel && scoreTroops(banditTroops(level + 1)) <= limit) level++;
  const share = Math.min(1, limit / scoreTroops(banditTroops(level)));
  return { level, share, troops: banditTroops(level, share) };
}

/** Từ `a` nhìn về `b` là hướng nào. Bắc là phía `y` nhỏ. */
function bearing(a: Point, b: Point): (typeof BEARINGS)[number] {
  const eighth = Math.round(Math.atan2(b.x - a.x, a.y - b.y) / (Math.PI / 4));
  return BEARINGS[(eighth + BEARINGS.length) % BEARINGS.length]!;
}

// ───────────── Đường đi ─────────────

/** `contact`: đi chừng này ô thì lọt vào tầm đánh úp. */
type Route = { path: Path; contact: number };

const TRIES = 8;
/** Nhanh hay chậm hơn bước chân thường không quá chừng này thì coi là hợp, khỏi tìm đường khác. */
const NATURAL: Span = [0.75, 1.3];

/**
 * Đường từ một nơi xa, ghé một hai khu rừng, qua sát chỗ nấp, ghé thêm một hai khu rừng nữa rồi tới nơi khác.
 * `walk` là số giây phải đi cho tới lúc ngang chỗ nấp, nếu cần đúng giờ: chọn đường nào đi chừng ấy giây là tự nhiên nhất.
 */
function planRoute(game: Game, spot: Point, walk: number | null): Route | null {
  const usual = walk === null ? 0 : walk * travelSpeed(banditTroops(1));
  let best: (Route & { off: number }) | null = null;
  for (const reach of config.reach) {
    for (let i = 0; i < TRIES; i++) {
      const route = tryRoute(game, spot, reach);
      if (!route) continue;
      if (walk === null) return route;
      const ratio = route.contact / usual;
      if (ratio >= NATURAL[0] && ratio <= NATURAL[1]) return route;
      const off = Math.abs(Math.log(ratio));
      if (!best || off < best.off) best = { ...route, off };
    }
  }
  return best;
}

function tryRoute(game: Game, spot: Point, reach: Span): Route | null {
  const angle = game.random() * 2 * Math.PI;
  const start = gate(game, spot, angle, reach);
  // Đi qua chứ không quay lại: đích nằm ở phía bên kia, lệch tối đa 60 độ.
  const end = gate(game, spot, angle + Math.PI + ((game.random() - 0.5) * 2 * Math.PI) / 3, reach);
  if (!start || !end) return null;
  const path = link(game, [start, ...detours(game, start, spot, spot), besides(game, spot), ...detours(game, spot, end, spot), end]);
  const contact = path && contactAt(path, spot);
  return path && contact ? { path, contact } : null;
}

/** Nơi đoàn ra đi hoặc đi tới: một trại sơn tặc ở hướng ấy, không có thì một ô trống. */
function gate(game: Game, spot: Point, angle: number, reach: Span): Point | null {
  const far = between(game, reach);
  const at = { x: spot.x + Math.cos(angle) * far, y: spot.y + Math.sin(angle) * far };
  let camp: Point | null = null;
  for (const object of game.state.objects.values()) {
    if (object.kind === "bandit" && distance(object, at) <= CAMP_NEAR && (!camp || distance(object, at) < distance(camp, at))) camp = object;
  }
  const place = camp ?? game.freeCellNear(at.x, at.y, CAMP_NEAR);
  return place && distance(place, spot) >= reach[0] * 0.8 ? { x: place.x, y: place.y } : null;
}
const CAMP_NEAR = 5;

/** Một hai chỗ rẽ ngang giữa hai điểm, cố chọn rừng hoặc đèo, để chỗ gãy khúc nào trông cũng đáng ngờ như nhau. */
function detours(game: Game, a: Point, b: Point, spot: Point): Point[] {
  const count = game.random() < 0.5 ? 1 : 2;
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 1) / (count + 1);
    return grove(game, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, spot);
  }).filter((stop) => stop !== null);
}

const isCover = (game: Game, { x, y }: Point): boolean => {
  const ground = game.land.groundAt(x, y);
  return ground === Ground.forest || ground === Ground.pass;
};

function grove(game: Game, center: Point, spot: Point): Point | null {
  const spread = 6;
  let open: Point | null = null;
  for (let i = 0; i < 24; i++) {
    // Sát mép bản đồ, làm tròn số âm nhỏ ra `-0`: lưu rồi đọc lại thành `0`, hai bên khác nhau. Cộng 0 thì hết.
    const near = (middle: number) => Math.round(middle + (game.random() * 2 - 1) * spread) + 0;
    const at = { x: near(center.x), y: near(center.y) };
    // Ghé chỗ này mà đã lọt vào tầm đánh úp thì không còn là chỗ khác nữa.
    if (!game.land.isWalkable(at.x, at.y) || distance(at, spot) < sectRules.duong_mon.ambushRadius * 2) continue;
    if (isCover(game, at)) return at;
    open ??= at;
  }
  return open;
}

/** Một ô sát chỗ nấp. Chỗ nấp nằm lọt giữa núi thì đành đi qua chính nó. */
function besides(game: Game, spot: Point): Point {
  const around: Point[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx !== 0 || dy !== 0) around.push({ x: Math.round(spot.x) + dx, y: Math.round(spot.y) + dy });
  const walkable = around.filter(({ x, y }) => game.land.isWalkable(x, y));
  const covered = walkable.filter((at) => isCover(game, at));
  const choices = covered.length > 0 ? covered : walkable;
  return choices.length > 0 ? game.pick(choices) : spot;
}

/** Nối các chặng bằng đường đi thật. */
function link(game: Game, stops: readonly Point[]): Path | null {
  const path: Path = [[stops[0]!.x, stops[0]!.y]];
  for (let i = 1; i < stops.length; i++) {
    const leg = findPath(game.land.terrain, stops[i - 1]!, stops[i]!);
    if (!leg) return null;
    path.push(...leg.slice(1));
  }
  return path;
}

/** Đi chừng này ô thì lần đầu lọt vào tầm đánh úp quanh `spot`, `null` nếu không lúc nào. */
function contactAt(path: Path, spot: Point): number | null {
  const step = 0.25;
  let before = 0;
  for (let i = 1; i < path.length; i++) {
    const [[ax, ay], [bx, by]] = [path[i - 1]!, path[i]!];
    const length = Math.hypot(bx - ax, by - ay);
    for (let along = 0; along <= length; along += step) {
      const t = length > 0 ? along / length : 0;
      if (Math.hypot(ax + (bx - ax) * t - spot.x, ay + (by - ay) * t - spot.y) <= sectRules.duong_mon.ambushRadius) return before + along;
    }
    before += length;
  }
  return null;
}
