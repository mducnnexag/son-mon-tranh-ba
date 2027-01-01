import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { bandit, bondOf, combat, escort, heroes as heroSpecs, sectRules, sects as sectSpecs, TROOPS, troops as troopSpecs, type HeroId, type StanceId, type TroopId, type Troops } from "@smtb/config";
import type { StrongholdView, Target } from "@smtb/protocol";
import { carryCapacity, countTroops } from "@smtb/sim/shared";
import { bondNames, branches, heroes as heroText, resourceNames, structureNames, tierNames, troopName } from "@smtb/text";
import { text } from "../../i18n.ts";
import { armies, me, reports, strongholds, worldNow } from "../../state/game.ts";
import { panel, selection } from "../../state/ui.ts";
import { duelErrand, gatherErrand } from "../activities/objective.ts";
import { oddsOf, ratio, type Odds, type Side } from "../activities/odds.ts";
import { equipped, forcePower, freeHeroes, leadModifiers } from "../commanders.ts";
import { ago, Button, compact, Crest, duration, Empty, full, HeroPortrait, Icon, NumberSlider, percent, run, Seal, Sheet, toast, TroopIcon } from "../kit/index.tsx";
import { armyRelation, myArmies, objectOf, placeOf, relationOf, routeFrom, structureOf } from "../land.ts";
import { balancedTroops, counterOf, counterTroops, habitTroops, haulTroops, loadTroops, mainBranch, mostTroops, raidTroops, restoreTroops, tookAll, wallIgnored } from "../logic/force.ts";
import { answerTo } from "../logic/duel.ts";
import { camp as campSide, garrison, headcount, isStale, lastScout, sidePower, stanceHolds, type Scouted } from "../logic/foes.ts";
import { bondEffect } from "../logic/inn.ts";
import { alreadyOn, demolishSeconds, gatherPlan, marchSeconds } from "../logic/march.ts";
import { raidOutlook } from "../logic/raid.ts";
import { savedFormation, saveFormation } from "../prefs.ts";
import { StancePicker, type FoeStance } from "./StancePicker.tsx";

type Mode = "attack" | "gather" | "reinforce" | "rally" | "escort" | "ambush";
const words = {
  title: { attack: "Xuất quân", gather: "Đi thu thập", reinforce: "Viện trợ", rally: "Tập kết", escort: "Áp tiêu", ambush: "Đi mai phục" } satisfies Record<Mode, string>,
  go: { attack: "Xuất quân", gather: "Lên đường", reinforce: "Gửi quân", rally: "Kêu gọi tập kết", escort: "Nhận tiêu", ambush: "Đi nấp" } satisfies Record<Mode, string>,
  sent: {
    attack: "Đạo quân đã xuất phát.",
    gather: "Đoàn thu thập đã lên đường.",
    reinforce: "Viện quân đã lên đường.",
    rally: "Đã phất cờ tập kết. Chờ anh em trong bang.",
    escort: "Xe tiêu đã lăn bánh.",
    ambush: "Đạo quân đi nấp rồi. Giữ kín nhé.",
  } satisfies Record<Mode, string>,
  wreckTitle: "Phá tháp",
  lead: "Ai dẫn quân?",
  chief: "Chủ tướng",
  deputy: "Phó tướng",
  swap: "Đổi vai",
  addDeputy: "Chạm thêm một người nữa làm phó tướng thì đạo quân mạnh hơn.",
  busy: "Đang ở ngoài",
  guarding: "Đang giữ nhà",
  skill: (name: string) => `Tuyệt kỹ ${name}.`,
  bond: (kind: string, effect: string) => `${kind}: cùng dẫn quân thì ${effect}.`,
  bondWith: (kind: string, name: string) => `${kind} của ${name}`,
  troops: "Đệ tử",
  most: "Nhiều nhất",
  balanced: "Cân đối",
  counter: "Khắc chế",
  siege: "Phá cổng",
  haul: "Chở nhiều",
  wreckFast: "Phá nhanh",
  clear: "Bỏ hết",
  have: (n: number) => `có ${full(n)}`,
  foeKnown: (branch: string, answer: string) => `Địch đông ${branch}. ${answer} khắc được họ.`,
  foeMixed: "Địch trộn đều các nhánh, không có nhánh nào để khắc riêng.",
  wall: (share: number) => `Cơ Quan phá cổng: tường Sơn Môn của họ mất ${percent(share)} tác dụng.`,
  noSiege: "Mang theo Cơ Quan thì tường Sơn Môn của họ đỡ cứng hơn.",
  ambush: `Nấp tối đa ${sectRules.duong_mon.ambushMaxMs / 3_600_000} giờ rồi tự về. Địch đi ngang trong ${`${sectRules.duong_mon.ambushRadius}`.replace(".", ",")} ô là đánh úp, ${combat.backstabSec} giây đầu mạnh hơn ${percent(sectRules.duong_mon.ambushBonus)}.`,
  wreck: "Phá trong",
  foeUnknown: "Chưa do thám nên chưa rõ trong nhà có bao nhiêu quân. Đi bây giờ là đánh liều.",
  foeSeen: ({ troops, reinforcements, away = 0 }: Scouted, when: string) =>
    `Do thám ${when}: ${[`${full(headcount(troops))} quân giữ nhà`, reinforcements > 0 && `${full(reinforcements)} viện binh`].filter(Boolean).join(", ")}.${away > 0 ? ` Còn ${full(away)} quân đang ở ngoài, có thể về kịp để đỡ đòn.` : ""}`,
  stale: "Tin đã cũ, quân số có thể đã khác. Nên do thám lại.",
  noHeroes: "Hiệp khách của bạn đều đang ở ngoài. Chờ một đạo trở về rồi hãy xuất quân.",
  noTroops: "Sơn môn đang trống quân. Hãy luyện đệ tử ở Diễn Võ Trường.",
  toTraining: "Tới Diễn Võ Trường",
  full: (max: number, redirect: boolean) => `Cả ${max} đạo đều đang ở ngoài. ${redirect ? "Điều một đạo sẵn có, hoặc chờ quân về." : "Chờ hoặc gọi một đạo về rồi hãy đi."}`,
  outside: "Điều đạo đang ở ngoài",
  redirect: "Điều tới đây",
  here: { march: "Đang tới đây", fight: "Đang giao chiến ở đây", gather: "Đang thu thập ở đây", station: "Đang đóng ở đây", return: "", ambush: "Đang mai phục ở đây", demolish: "Đang phá tháp này" },
  redirected: "Đạo quân đã đổi hướng.",
  time: "Tới nơi sau",
  carry: "Mang được",
  power: "Lực chiến",
  takes: "Lấy về",
  gathering: "Đào trong",
  errand: {
    short: (name: string, n: number) => `“${name}” còn thiếu ${full(n)}.`,
    fit: (time: string) => `Chừng này người gánh vừa đủ, ${time} là về tới nhà.`,
    under: (n: number) => `Chừng này người mới gánh được ${full(n)}.`,
    over: (time: string) => `Mang đông thì gánh lâu đầy, ${time} mới về.`,
    duel: (name: string) => `“${name}” chỉ cần thắng tỷ võ.`,
    duelHint: "Mang hai chục người là đủ. Thắng chiêu đầu là xong việc, trận sau đó thua cũng không sao.",
    duelOnly: "Chỉ đi tỷ võ",
    fill: "Lấy đầy",
    trim: "Vừa đủ",
  },
  soon: (s: number) => (s < 60 ? "chưa đầy một phút" : `chừng ${Math.round(s / 60)} phút`),
  noRoad: "Không có đường tới đây. Núi và sông chắn kín lối.",
  shield: "Bạn đang có khiên. Đánh người khác thì khiên mất ngay.",
  raid: (loot: number, fragment: boolean, infamy: number) =>
    [loot > 0 ? `Lấy ${percent(loot)} phần kho không giấu` : "Quá yếu so với bạn nên không có lợi phẩm", fragment ? "có thể được tàn quyển" : "không có tàn quyển", infamy ? `ác danh +${infamy}` : "không tăng ác danh"].join(", ") + ".",
  odds: { easy: "Dễ thắng", even: "Ngang sức", hard: "Dễ thua", deadly: "Chắc thua" } satisfies Record<Odds, string>,
  oddsStale: "Tin đã cũ",
  wait: "Chờ anh em trong",
  minutes: (s: number) => `${s / 60} phút`,
  tier: ["Tiêu thường", "Tiêu quý", "Tiêu trọng"],
  tierMin: (n: number) => `từ ${full(n)} quân`,
  tooSmall: (n: number) => `Hạng tiêu này cần ít nhất ${full(n)} quân đi theo.`,
  leaving: (name: string) => `${name} đi rồi thì cổng không còn ai chỉ huy.`,
};

/** `side`: bên kia khi vào trận, tính cho trường hợp xấu nhất. `pierced` là phần tường mình phá được. */
type Foe = { title: string; sub: string; lead: ComponentChildren; side: ((pierced: number) => Side) | null; stale: boolean; troops: Troops | null; intel: string | null; victim: StrongholdView | null; human: boolean; stance: FoeStance };

/** Mục tiêu là ai, mạnh cỡ nào, và đã biết gì về quân của họ. */
function study(target: Target): Foe | null {
  const place = placeOf(target);
  if (!place) return null;
  const at = `Ô ${place.x}, ${place.y}`;
  const base = { troops: null, intel: null, victim: null, human: false, side: null, stale: false, stance: null };
  const habit = (sect: StrongholdView["sect"] | null): FoeStance => sect && { habit: sectSpecs[sect].stance, sect };
  if (target.kind === "stronghold") {
    const s = strongholds.get(target.id)!;
    const seen = lastScout(reports.value, s);
    const friendly = relationOf(s) === "ally";
    return {
      ...base,
      title: s.name,
      sub: `${text.level(s.level)} · ${at}`,
      lead: <Crest sect={s.sect} size={46} />,
      side: seen && ((pierced) => garrison(seen, pierced)),
      stale: !!seen && isStale(seen, worldNow()),
      troops: seen?.troops ?? null,
      intel: seen && words.foeSeen(seen, ago((worldNow() - seen.at) / 1000)),
      victim: friendly ? null : s,
      human: !s.npc && !friendly,
      stance: friendly ? null : seen && stanceHolds(reports.value, s, seen) ? { known: seen.stance } : habit(s.sect),
    };
  }
  if (target.kind === "army") {
    const army = armies.get(target.id)!;
    return { ...base, title: army.ownerName, sub: `${text.armySize[army.size]} · ${at}`, lead: <Crest sect={army.sect} size={46} />, human: !!army.owner && armyRelation(army) === "foe", stance: habit(army.sect) };
  }
  if (target.kind === "cell") {
    return {
      ...base,
      title: "Chỗ nấp",
      sub: at,
      lead: (
        <Seal size={46} tone="var(--duong_mon)">
          <Icon name="ambush" />
        </Seal>
      ),
    };
  }
  const built = structureOf(target);
  if (built) {
    return {
      ...base,
      title: `${structureNames[built.kind].name} của ${built.ownerName}`,
      sub: at,
      lead: (
        <Seal size={46} tone="var(--mac_gia)">
          <Icon name={built.kind} />
        </Seal>
      ),
      human: true,
    };
  }
  const node = objectOf(target, "node");
  if (node) {
    return {
      ...base,
      title: `${resourceNames[node.resource]} ${text.level(node.level).toLowerCase()}`,
      sub: `Còn ${full(node.left)} · ${at}`,
      lead: (
        <Seal size={46} tone={`var(--${node.resource})`}>
          <Icon name={node.resource} />
        </Seal>
      ),
      human: node.by !== null,
    };
  }
  const camp = objectOf(target, "bandit");
  if (camp) return { ...base, title: `Sơn tặc ${text.level(camp.level).toLowerCase()}`, sub: `${full(bandit(camp.level).troops)} quân · ${at}`, lead: <Crest sect={null} size={46} />, side: () => campSide(camp.level) };
  const boss = objectOf(target, "boss");
  if (boss) return { ...base, title: `Ma Đầu ${text.level(boss.level).toLowerCase()}`, sub: `Sinh lực ${compact(boss.hp)} · ${at}`, lead: <Crest sect={null} size={44} /> };
  return {
    ...base,
    title: "Trạm tiêu cục",
    sub: at,
    lead: (
      <Seal size={46} tone="var(--hoe-dark)">
        <Icon name="escort" />
      </Seal>
    ),
  };
}

/**
 * Thế nên ra: khắc lại thế đã biết, hoặc thế quen tay của phái họ. Lời khuyên này nằm khuất dưới mép bảng trên điện thoại,
 * nên phải chọn sẵn chứ không chỉ nói. `undefined` nếu không có gì để dựa vào.
 */
function wiseStance(foe: FoeStance): StanceId | undefined {
  const theirs = foe && ("known" in foe ? foe.known : foe.habit);
  return theirs ? answerTo(theirs) : undefined;
}

const DUEL_PARTY = 20;
const sameTroops = (a: Troops, b: Troops): boolean => TROOPS.every((t) => (a[t] ?? 0) === (b[t] ?? 0));

export function ArmyPanel({ target, mode }: { target: Target; mode: Mode }) {
  const player = me.value!;
  const cap = player.armySize;
  const free = freeHeroes(player);
  const node = objectOf(target, "node");
  const out = myArmies();
  const foe = study(target);
  const errand = mode === "gather" && node ? gatherErrand(player, node.resource, out) : null;
  const duel = mode === "attack" && target.kind === "stronghold" ? duelErrand(player) : null;
  /** Vừa đủ người cho nhiệm vụ: gánh phần còn thiếu, hoặc vài người đi theo xin một chiêu. */
  const light = (heroes: readonly HeroId[]) =>
    duel ? balancedTroops(player.troops, Math.min(cap, DUEL_PARTY)) : loadTroops(player.troops, cap, Math.min(errand!.short, node!.left), leadModifiers(player, heroes));

  const [chosen, setChosen] = useState<HeroId[]>(() => {
    const saved = (savedFormation(mode)?.heroes ?? []).filter((h) => free.includes(h));
    if (saved.length) return saved;
    // Người giữ nhà để lại sau cùng, trừ khi không còn ai khác.
    return [...free].sort((a, b) => Number(a === player.garrisonHero) - Number(b === player.garrisonHero)).slice(0, 1);
  });
  const branch = foe?.troops ? mainBranch(foe.troops) : null;
  const storming = (mode === "attack" || mode === "rally") && !!foe?.victim;
  const [troops, setTroops] = useState<Troops>(() => {
    // Chỉ có một đạo mà đi lấy cho đầy thì mười phút liền không làm được gì khác. Có từ hai đạo thì cứ theo thói quen.
    if (duel || (errand && player.maxArmies === 1)) return light(chosen);
    const habit = habitTroops(savedFormation(mode), player.troops, cap);
    if (habit) return habit;
    // Không có con số nào để theo thì gợi ý sẵn: cướp cổng có Cơ Quan, đi lấy của thì chở được nhiều nhất.
    return storming || target.kind === "structure" ? raidTroops(player.troops, cap, branch) : mode === "gather" ? haulTroops(player.troops, cap) : mostTroops(player.troops, cap);
  });
  const [stance, setStance] = useState<StanceId | null>(() => {
    const saved = savedFormation(mode)?.stance;
    // Người đã từ chối tỷ võ thì lần sau vẫn từ chối, trừ khi nhiệm vụ đòi tỷ võ.
    if (saved === null && !duel) return null;
    return (foe && wiseStance(foe.stance)) ?? saved ?? sectSpecs[player.sect].stance;
  });
  const [tier, setTier] = useState(0);
  const [wait, setWait] = useState<120 | 300>(120);

  const lead = chosen.filter((h) => free.includes(h));
  const force = restoreTroops(troops, player.troops, cap);
  const count = countTroops(force);
  const modifiers = leadModifiers(player, lead);
  const bond = lead[0] && lead[1] ? bondOf(lead[0], lead[1]) : null;
  const place = placeOf(target);
  const route = place && routeFrom(place);
  const pace = mode === "escort" ? escort.tiers[tier]!.speed : 1;
  const seconds = route && count > 0 ? marchSeconds(route, force, modifiers, pace) : null;
  const carry = carryCapacity(force, modifiers, mode === "attack");
  const mine = forcePower(player, lead, force);
  const plan = mode === "gather" && node ? gatherPlan(node.left, carry, node.resource, modifiers, player.sect) : null;
  const need = mode === "escort" ? Math.ceil(escort.tiers[tier]!.minArmyShare * cap) : 1;
  const noSlot = out.length >= player.maxArmies;
  const movable = mode !== "rally" && mode !== "escort" ? out.filter((a) => a.owner === player.id && a.mode !== "rally" && a.mode !== "escort") : [];
  const close = () => (panel.value = null);

  if (!foe) {
    return (
      <Sheet title={words.title[mode]} testid="army-panel">
        <Empty icon="scout">Mục tiêu không còn ở đó nữa.</Empty>
      </Sheet>
    );
  }

  const toggle = (id: HeroId) => setChosen(lead.includes(id) ? lead.filter((h) => h !== id) : [...lead.slice(0, 1), id]);
  const setOne = (id: TroopId, n: number) => setTroops({ ...force, [id]: Math.min(n, cap - (count - (force[id] ?? 0))) });
  const hostile = mode === "attack" || mode === "rally";
  // Chỉ so tài với đạo có hiệp khách của người ta; sơn tặc, ma đầu và mỏ trống thì không.
  const duels = mode === "reinforce" || mode === "ambush" || (hostile && target.kind !== "structure" && (target.kind === "stronghold" || target.kind === "army" || foe.human));
  const send = async () => {
    const heroes = lead;
    // Không hiện phần tỷ võ thì để máy chủ dùng thế quen tay của phái.
    const pose = duels ? stance : undefined;
    const sent =
      mode === "escort"
        ? await run("escort.send", { tier, post: (target as { id: string }).id, heroes, troops: force })
        : mode === "rally"
          ? await run("rally.create", { target, heroes, troops: force, waitSec: wait, stance: pose })
          : await run("army.send", { heroes, troops: force, target, mode, stance: pose });
    if (sent === undefined) return;
    // Đội hình vừa đủ cho một nhiệm vụ không phải thói quen, chuyến sau đừng lấy lại.
    const before = savedFormation(mode);
    const habit = (errand || duel) && sameTroops(force, light(heroes)) ? { troops: before?.troops ?? {}, all: !!before?.all } : { troops: force, all: tookAll(force, player.troops, cap) };
    saveFormation(mode, { heroes, ...habit, ...(duels && { stance }) });
    toast(words.sent[mode], { icon: "check", tone: "good" });
    selection.value = null;
    close();
  };
  const redirect = async (army: string) => {
    if (mode === "escort" || mode === "rally") return;
    if ((await run("army.redirect", { army, target, mode })) === undefined) return;
    toast(words.redirected, { icon: "check", tone: "good" });
    selection.value = null;
    close();
  };

  const outlook = hostile && foe.victim ? raidOutlook({ level: player.buildings.main_hall, power: player.power, sect: player.sect }, foe.victim) : null;
  const theirs = hostile && foe.side ? foe.side(wallIgnored(force, modifiers.wallBreak)) : null;
  const verdict = theirs && count > 0 ? oddsOf(ratio({ troops: force, heroes: equipped(player, lead), sect: player.sect }, theirs)) : null;
  // Mang đúng số người nhiệm vụ tỷ võ cần thì thua trận cũng xong việc, đừng dọa.
  const dueling = !!duel && sameTroops(force, light(lead));
  const tone = dueling || !verdict ? undefined : verdict === "deadly" ? "hard" : foe.stale && verdict !== "hard" ? "even" : verdict;
  const label = dueling ? words.errand.duelOnly : !verdict ? words.power : foe.stale && tone === "even" ? words.oddsStale : words.odds[verdict];
  /** Ba con số quyết định, luôn nằm ở chân bảng để thấy ngay khi kéo thanh trượt. */
  const stats: [string, ComponentChildren, ("easy" | "even" | "hard")?][] = [
    plan
      ? [words.takes, <span data-testid="army-carry">{full(plan.amount)}</span>]
      : [
          label,
          <>
            <span data-testid="army-power">{compact(mine)}</span>
            {theirs && <small> / {compact(sidePower(theirs))}</small>}
          </>,
          tone,
        ],
    plan
      ? [words.gathering, count > 0 ? duration(plan.seconds) : "–"]
      : target.kind === "structure"
        ? [words.wreck, count > 0 ? duration(demolishSeconds(force, modifiers)) : "–"]
        : [words.carry, <span data-testid="army-carry">{full(carry)}</span>],
    [words.time, <span data-testid="march-time">{seconds !== null ? duration(seconds) : "–"}</span>],
  ];
  const hasSiege = (player.troops.siege1 ?? 0) + (player.troops.siege2 ?? 0) > 0;
  const broken = storming ? wallIgnored(force, modifiers.wallBreak) : 0;
  const rows = TROOPS.filter((t) => (player.troops[t] ?? 0) > 0).reverse();
  const ready = lead.length > 0 && count >= need && !!route && !noSlot;

  // Hết chỗ lập đạo mới, hoặc không còn ai dẫn, thì điều đạo đang ở ngoài là lối duy nhất.
  const stuck = noSlot || free.length === 0;
  const others = movable.length > 0 && (
    <section class="afield" aria-label={words.outside}>
      {movable.map((a) => (
        <div key={a.id} class="row">
          {a.own.heroes[0] && <HeroPortrait hero={a.own.heroes[0]} size={40} />}
          <span class="grow">
            <b>{a.own.heroes[0] && heroText[a.own.heroes[0]].name}</b>
            <small class="num">
              {full(countTroops(a.own.troops))} quân
              {!alreadyOn(a, target, mode) && ` · ${text.armyState[a.state].toLowerCase()}`}
            </small>
          </span>
          {alreadyOn(a, target, mode) ? (
            <b class="here">{words.here[a.state]}</b>
          ) : (
            <Button onClick={() => redirect(a.id)} testid={`redirect-${a.id}`}>
              {words.redirect}
            </Button>
          )}
        </div>
      ))}
    </section>
  );

  return (
    <Sheet
      title={foe.title}
      sub={`${target.kind === "structure" ? words.wreckTitle : words.title[mode]} · ${foe.sub}`}
      lead={foe.lead}
      testid="army-panel"
      footer={
        !stuck && (
          <div class="send">
            <dl>
              {stats.map(([label, value, tone]) => (
                <div key={label} data-odds={tone}>
                  <dt>{label}</dt>
                  <dd class="num">{value}</dd>
                </div>
              ))}
            </dl>
            <Button kind="primary" big disabled={!ready} onClick={send} testid="army-send">
              {words.go[mode]}
            </Button>
          </div>
        )
      }
    >
      {!route && <p class="card" data-tone="alert">{words.noRoad}</p>}
      {noSlot && <p class="card" data-tone="alert">{words.full(player.maxArmies, movable.some((a) => !alreadyOn(a, target, mode)))}</p>}
      {hostile && foe.human && player.shieldUntil > worldNow() && (
        <p class="card row" data-tone="alert" data-testid="shield-warning">
          <Icon name="shield" tone="var(--son)" /> <span class="grow">{words.shield}</span>
        </p>
      )}
      {outlook && (
        <p class="verdict" data-odds={outlook.tier === "fair" ? "easy" : outlook.tier === "weak" ? "even" : "hard"}>
          {words.raid(outlook.share, outlook.fragment, outlook.infamy)}
        </p>
      )}

      {free.length === 0 && !noSlot && <p class="card" data-tone="alert">{words.noHeroes}</p>}
      {others}
      {mode === "ambush" && !stuck && (
        <p class="intel">
          <Icon name="ambush" />
          <span>{words.ambush}</span>
        </p>
      )}

      {(duel || (errand && plan && seconds !== null)) && !stuck && (
        <div class="card row" data-testid="army-errand">
          <Icon name="quest" tone="var(--hoe)" />
          {duel ? (
            <p class="grow">
              <b>{words.errand.duel(duel)}</b> {words.errand.duelHint}
            </p>
          ) : (
            <p class="grow">
              <b>{words.errand.short(errand!.name, errand!.short)}</b>{" "}
              {plan!.amount < Math.min(errand!.short, node!.left)
                ? words.errand.under(plan!.amount)
                : (count > countTroops(light(lead)) * 1.5 ? words.errand.over : words.errand.fit)(words.soon(seconds! * 2 + plan!.seconds))}
            </p>
          )}
          {count < Math.min(cap, countTroops(player.troops)) ? (
            <Button onClick={() => setTroops(duel ? raidTroops(player.troops, cap, branch) : haulTroops(player.troops, cap))} testid="troops-fill">
              {words.errand.fill}
            </Button>
          ) : (
            countTroops(light(lead)) < count && (
              <Button onClick={() => setTroops(light(lead))} testid="troops-light">
                {words.errand.trim}
              </Button>
            )
          )}
        </div>
      )}

      {!stuck && (
        <>
          {mode === "escort" && (
            <div class="choices" role="radiogroup" aria-label={words.title.escort}>
              {escort.tiers.map((t, i) => (
                <button key={i} type="button" role="radio" aria-checked={tier === i} onClick={() => setTier(i)} data-testid={`escort-tier-${i}`}>
                  <b>{words.tier[i]}</b>
                  <span class="cost">
                    <Icon name="silver" tone="var(--silver)" /> {full(t.silverPerLevel * player.buildings.main_hall)}
                  </span>
                  <small>{words.tierMin(Math.ceil(t.minArmyShare * cap))}</small>
                </button>
              ))}
            </div>
          )}
          {mode === "rally" && (
            <div class="row">
              <span class="grow">{words.wait}</span>
              {([120, 300] as const).map((s) => (
                <Button key={s} kind={wait === s ? "gold" : "plain"} onClick={() => setWait(s)} testid={`rally-wait-${s}`}>
                  {words.minutes(s)}
                </Button>
              ))}
            </div>
          )}

          <section class="stack">
            <h3 class="rule">{words.lead}</h3>
            <div class="leads">
              {player.heroes.map((h) => {
                const at = lead.indexOf(h.id);
                // Người hợp hoặc kỵ với chủ tướng thì thấy ngay trước khi chọn.
                const tie = lead[0] && at !== 0 ? bondOf(lead[0], h.id) : null;
                return (
                  <button key={h.id} type="button" aria-pressed={at >= 0} disabled={!!h.armyId} onClick={() => toggle(h.id)} data-testid={`lead-${h.id}`}>
                    <HeroPortrait hero={h.id} size={60} />
                    {at >= 0 && <em data-chief={at === 0 || undefined}>{at === 0 ? words.chief : words.deputy}</em>}
                    {tie && (
                      <span class="tie" data-good={bondEffect(tie).good}>
                        <Icon name="bond" label={words.bondWith(bondNames[tie], heroText[lead[0]!].name)} />
                      </span>
                    )}
                    <b>{heroText[h.id].name}</b>
                    <small>{h.armyId ? words.busy : player.garrisonHero === h.id ? words.guarding : text.level(h.level)}</small>
                  </button>
                );
              })}
            </div>
            {bond && (
              <p class="bond" data-good={bondEffect(bond).good} data-testid="army-bond">
                <Icon name="bond" /> <span>{words.bond(bondNames[bond], bondEffect(bond).text)}</span>
              </p>
            )}
            {lead.length === 1 && free.some((h) => h !== lead[0] && h !== player.garrisonHero) && <p class="muted">{words.addDeputy}</p>}
            {lead[0] && (
              <p class="muted">
                {heroSpecs[lead[0]].active && words.skill(heroText[lead[0]].skill)} {heroText[lead[0]].effect}{" "}
                {player.garrisonHero && lead.includes(player.garrisonHero) && words.leaving(heroText[player.garrisonHero].name)}{" "}
                {lead.length === 2 && (
                  <button type="button" class="link" onClick={() => setChosen([lead[1]!, lead[0]!])} data-testid="lead-swap">
                    {words.swap}
                  </button>
                )}
              </p>
            )}
          </section>

          {duels && <StancePicker value={stance} onChange={setStance} sect={player.sect} foe={foe.stance} />}

          <section class="stack">
            <div class="row">
              <h3 class="rule grow">
                {words.troops}{" "}
                <span class="num tally" data-full={count >= cap || undefined}>
                  {full(count)}/{full(cap)}
                </span>
              </h3>
              {rows.length > 0 && (
                <Button kind="quiet" onClick={() => setTroops({})} testid="troops-clear">
                  {words.clear}
                </Button>
              )}
            </div>
            {rows.length === 0 ? (
              <div class="row">
                <p class="grow muted">{words.noTroops}</p>
                <Button onClick={() => (panel.value = { kind: "building", building: "training" })}>{words.toTraining}</Button>
              </div>
            ) : (
              <>
                {foe.intel && hostile && (
                  <p class="intel" data-testid="army-intel">
                    <Icon name="scout" />
                    <span>
                      {foe.intel} {foe.stale && words.stale} {branch ? words.foeKnown(branches[branch].name, branches[counterOf(branch)].name) : words.foeMixed}
                    </span>
                  </p>
                )}
                {hostile && foe.victim && !foe.intel && (
                  <p class="intel" data-testid="army-unscouted">
                    <Icon name="scout" />
                    <span>{words.foeUnknown}</span>
                  </p>
                )}
                <div class="presets">
                  <Button onClick={() => setTroops(mostTroops(player.troops, cap))} testid="troops-most">
                    {words.most}
                  </Button>
                  <Button onClick={() => setTroops(balancedTroops(player.troops, cap))} testid="troops-balanced">
                    {words.balanced}
                  </Button>
                  {storming && hasSiege && (
                    <Button kind="gold" onClick={() => setTroops(raidTroops(player.troops, cap, branch))} testid="troops-siege">
                      {words.siege}
                    </Button>
                  )}
                  {(mode === "gather" || target.kind === "structure") && hasSiege && (
                    <Button kind="gold" onClick={() => setTroops(haulTroops(player.troops, cap))} testid="troops-haul">
                      {mode === "gather" ? words.haul : words.wreckFast}
                    </Button>
                  )}
                  {branch && hostile && (
                    <Button kind="gold" onClick={() => setTroops(counterTroops(player.troops, cap, branch))} testid="troops-counter">
                      {words.counter}
                    </Button>
                  )}
                </div>
                {rows.map((t) => {
                  const { branch: b, tier: rank } = troopSpecs[t];
                  const have = player.troops[t] ?? 0;
                  const usual = `${branches[b].name} ${tierNames[rank]}`;
                  const own = troopName(t, player.sect);
                  const elite = sectSpecs[player.sect].elite === t;
                  const name = elite ? own : usual;
                  return (
                    <div key={t} class="muster" data-branch={b}>
                      <TroopIcon troop={t} size={30} />
                      <div>
                        <p>
                          <span>
                            {name} {elite && <small>{branches[b].name}</small>}
                          </span>
                          <small class="num">{words.have(have)}</small>
                        </p>
                        <NumberSlider label={name} value={force[t] ?? 0} max={Math.min(have, cap)} step={cap >= 1_000 ? 10 : 1} onChange={(n) => setOne(t, n)} testid={`troop-${t}`} />
                      </div>
                    </div>
                  );
                })}
                {storming && hasSiege && (
                  <p class="intel" data-testid="army-wall">
                    <Icon name="siege" />
                    <span>{broken > 0 ? words.wall(broken) : words.noSiege}</span>
                  </p>
                )}
              </>
            )}
          </section>

          {mode === "escort" && count < need && <p class="card" data-tone="alert">{words.tooSmall(need)}</p>}
        </>
      )}
    </Sheet>
  );
}
