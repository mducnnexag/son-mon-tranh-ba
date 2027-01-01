import { Fragment, type ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { bandit, BRANCHES, hermitAid, RESOURCES, structures, unlocks, type Resources } from "@smtb/config";
import type { ArmyView, MapObject, StrongholdView, Target } from "@smtb/protocol";
import { countTroops, Ground } from "@smtb/sim/shared";
import { heroes as heroText, resourceNames, sects, stances, structureNames } from "@smtb/text";
import { text } from "../i18n.ts";
import { armiesRev, guild, me, objectsRev, reports, resources, strongholds, strongholdsRev, worldNow, worldSeconds } from "../state/game.ts";
import { armies } from "../state/game.ts";
import { panel, pickingCell, placing, scene, selection } from "../state/ui.ts";
import { wants } from "./activities/objective.ts";
import { oddsOf, ratio, type Odds } from "./activities/odds.ts";
import { bestSide } from "./commanders.ts";
import { ago, Bar, Button, compact, confirm, Countdown, Cost, Crest, duration, full, HeroPortrait, Icon, layerOpen, percent, ResourceIcon, run, Seal, toast, TroopIcon, type IconName } from "./kit/index.tsx";
import { armyRelation, getTerrain, objectOf, placeOf, relationOf, routeFrom, structureOf, type Relation } from "./land.ts";
import { banditPower, camp, garrison, headcount, isStale, lastScout, stanceHolds, type Scouted } from "./logic/foes.ts";
import { marchSeconds, nodeCapacity, scoutSeconds, total } from "./logic/march.ts";
import { raidMood, raidOutlook } from "./logic/raid.ts";
import { place, placeable, placingBlock, problemAt } from "./Placing.tsx";
import { playSound } from "./sound.ts";
import "./selection.css";

const words = {
  coords: "Tọa độ",
  power: "Lực chiến",
  road: (x: number, y: number) => `Tới ô ${x}, ${y}`,
  noRoad: "Không có đường",
  level: "Cấp",
  left: "Còn lại",
  bandit: "Sơn tặc",
  boss: "Ma Đầu",
  bossLeaves: "Rời đi sau",
  bossAbout: "Nhiều bang cùng đánh mới hạ nổi",
  bossMercy: "Chỉ đánh ngã, không giết ai. Cứ mạnh dạn ra tay.",
  post: "Trạm tiêu cục",
  postLeft: (n: number) => (n > 0 ? `Hôm nay còn ${n} chuyến` : "Hôm nay đã hết chuyến"),
  postAbout: "Áp tiêu tới đây để lĩnh ngân lượng. Coi chừng người chặn đường.",
  node: { food: "Ruộng hoang", wood: "Rừng gỗ quý", iron: "Mỏ huyền thiết", silver: "Mỏ bạc" },
  nodeMine: "Quân của bạn đang khai thác ở đây.",
  nodeAlly: "Đồng minh đang khai thác ở đây.",
  nodeTaken: "Có người đang khai thác. Muốn lấy thì phải đánh đuổi.",
  odds: { easy: "Dễ thắng", even: "Ngang sức", hard: "Nguy hiểm", deadly: "Chắc thua" },
  oddsNote: "so với đạo mạnh nhất bạn gom được lúc này",
  alone: (verdict: string) => `${verdict} nếu đi một mình`,
  reward: "Chiến lợi phẩm",
  shielded: "Đang có khiên",
  wanted: "Bị truy nã",
  burning: "Đang giao chiến",
  outlook: {
    fair: "Xứng tay",
    strong: "Lực chiến cao hơn bạn",
    weak: "Lực chiến kém bạn",
    bully: "Lực chiến kém bạn quá xa",
    lower: "Cấp thấp hơn bạn",
    lowest: "Cấp thấp hơn bạn quá xa",
  },
  loot: (share: number) => (share > 0 ? `Lấy ${percent(share)} phần kho không giấu` : "Không có lợi phẩm"),
  fragment: (yes: boolean) => (yes ? "có thể rơi tàn quyển" : "không có tàn quyển"),
  infamy: (n: number) => (n > 0 ? `ác danh +${n}` : "không tăng ác danh"),
  scouted: (n: number, when: string) => `Do thám ${when}: ${full(n)} quân giữ nhà`,
  away: (n: number) => `Còn ${full(n)} quân đang ở ngoài, có thể về kịp.`,
  unscouted: "Chưa rõ trong nhà có bao nhiêu quân. Do thám trước cho chắc.",
  foeStance: { some: (name: string) => `Họ sẽ ra thế ${name} khi tỷ võ.`, none: "Họ không nhận tỷ võ.", stale: "Sau trận vừa rồi họ có thể đã đổi thế." },
  aid: "Chữa giúp",
  aided: (n: number) => `Đã chữa khỏi ${full(n)} người.`,
  aidNone: "Nhà này không có ai bị thương.",
  aidWait: (time: string) => `Vừa chữa giúp xong, nghỉ thêm ${time} nữa.`,
  hermit: {
    sick: (n: number) => `${full(n)} người ở đây đang đau ốm. Chữa giúp tốn`,
    thanks: "họ biếu lại",
    eased: (n: number) => `ác danh giảm ${n}`,
    busy: "Nhà này đang bị đánh. Chờ yên rồi hãy tới chữa.",
    poor: (n: number) => `Cần ${full(n)} ngân lượng tiền thuốc.`,
    done: (n: number) => `Đã chữa khỏi ${full(n)} người. Quà của họ đã vào kho.`,
  },
  hiddenOurs: "Đang nấp. Người ngoài bang không thấy.",
  hiddenFoe: "Họ đang nấp chờ đánh úp. Bạn đã nhận ra, đừng đi ngang qua.",
  structure: {
    ready: "Dựng xong sau",
    life: "Còn đứng",
    remove: "Gỡ",
    removeAsk: (name: string) => ({ title: `Gỡ ${name.toLowerCase()} này?`, body: "Gỡ rồi thì không được hoàn lại tài nguyên.", yes: "Gỡ đi" }),
    removed: "Đã gỡ.",
    wreck: "Phá tháp",
    wreckHint: "Mang theo Cơ Quan thì phá nhanh hơn.",
    foeTrap: "Bẫy của người khác thì không phá được, chỉ có tránh.",
  },
  cell: {
    forest: "Ven rừng",
    pass: "Đèo núi",
    open: "Đất trống",
    at: (x: number, y: number) => `Ô ${x}, ${y}`,
    about: { trap: "Giăng bẫy ở đây", tower: "Dựng tháp canh ở đây", ambush: "Rừng rậm, đèo hẹp: cho quân nấp ở đây để đánh úp kẻ đi ngang." },
    act: { trap: "Đặt bẫy", tower: "Dựng tháp", ambush: "Đi nấp" },
  },
  cargo: "Đang mang",
  people: "Quân số",
  arrive: { march: "Tới nơi", return: "Về tới nhà", gather: "Đầy tải", fight: "Giao chiến", station: "Đồn trú", ambush: "Nấp tới", demolish: "Phá xong" },
  enter: "Vào sơn môn",
  move: "Dời nhà",
  attack: "Xuất quân",
  drive: "Đánh đuổi",
  gather: "Thu thập",
  scout: "Do thám",
  reinforce: "Viện trợ",
  rally: "Tập kết",
  escort: "Áp tiêu",
  profile: "Hồ sơ",
  recall: "Gọi về",
  recalled: "Đạo quân đang quay về.",
  scoutSent: (time: string) => `Chim câu đã bay, tới nơi sau ${time}.`,
  locked: (what: string, level: number) => `${what} mở khi Chính Điện đạt cấp ${level}.`,
  needGuild: "Cần vào bang hội mới tập kết được.",
  lockedShield: "Sơn môn này đang có khiên. Chờ khiên hết rồi hãy tới.",
  noEscort: "Hôm nay đã hết lượt áp tiêu.",
};

type Action = { id: string; label: string; icon: IconName; main?: boolean; locked?: string | false; onClick: () => unknown };
type View = { lead: ComponentChildren; title: string; relation?: Relation; sub: string; facts: [string, ComponentChildren][]; body?: ComponentChildren; actions: Action[] };

const send = (target: Target, mode: "attack" | "gather" | "reinforce" | "rally" | "escort") => () => void (panel.value = { kind: "army", target, mode });
const profile = (player: string): Action => ({ id: "profile", label: words.profile, icon: "player", onClick: () => (panel.value = { kind: "profile", player }) });

function road(target: Target): [string, ComponentChildren] {
  const place = placeOf(target);
  const route = place && routeFrom(place);
  return [place ? words.road(place.x, place.y) : "", route ? `~${duration(marchSeconds(route))}` : words.noRoad];
}

function scoutAction(target: Target): Action {
  return {
    id: "scout",
    label: words.scout,
    icon: "scout",
    onClick: async () => {
      const at = placeOf(target);
      const home = me.value;
      if ((await run("scout.send", { target })) !== undefined && at && home) toast(words.scoutSent(duration(scoutSeconds(home, at))), { icon: "scout", tone: "good" });
    },
  };
}

function rallyAction(target: Target): Action[] {
  const player = me.value!;
  if (!guild.value) return [];
  return [
    {
      id: "rally",
      label: words.rally,
      icon: "rally",
      locked: player.buildings.main_hall < unlocks.rally && words.locked(words.rally, unlocks.rally),
      onClick: send(target, "rally"),
    },
  ];
}

/** Nga Mi chữa giúp người cùng bang. */
function aidAction(friend: string): Action[] {
  const player = me.value!;
  const member = guild.value?.roster.find((m) => m.id === friend);
  if (player.sect !== "nga_mi" || !member) return [];
  const wait = player.aidReadyAt - worldNow();
  return [
    {
      id: "aid",
      label: words.aid,
      icon: "wounded",
      locked: member.wounded === 0 ? words.aidNone : wait > 0 && words.aidWait(duration(wait / 1000)),
      onClick: async () => {
        const done = await run("guild.aid", { player: friend });
        if (done) toast(words.aided(done.healed), { icon: "wounded", tone: "good" });
      },
    },
  ];
}

/** Nga Mi chữa giúp môn phái ẩn cư: không cần chung bang, được biếu quà và bớt ác danh. */
function hermitAction(s: StrongholdView): Action[] {
  const player = me.value!;
  if (player.sect !== "nga_mi" || !s.npc) return [];
  const { silver } = hermitAid(player.buildings.clinic, s.level);
  const wait = player.aidReadyAt - worldNow();
  return [
    {
      id: "aid",
      label: words.aid,
      icon: "wounded",
      locked: wait > 0 ? words.aidWait(duration(wait / 1000)) : s.underAttack ? words.hermit.busy : (resources.value ?? player.res).silver < silver && words.hermit.poor(silver),
      onClick: async () => {
        const done = await run("guild.aid", { player: s.id });
        if (done) toast(words.hermit.done(done.healed), { icon: "wounded", tone: "good" });
      },
    },
  ];
}
/** Giá và quà nằm giữa câu, nên không xuống dòng như `Cost`. */
const inline = (res: Partial<Resources>) =>
  RESOURCES.filter((r) => res[r]).map((r, i) => (
    <Fragment key={r}>
      {i > 0 && " "}
      <b class="cost">
        <ResourceIcon resource={r} /> {full(res[r]!)}
      </b>
    </Fragment>
  ));
function HermitAid({ level }: { level: number }) {
  const player = me.value!;
  const { healed, silver, reward } = hermitAid(player.buildings.clinic, level);
  const eased = Math.min(-(reward.infamy ?? 0), player.infamy);
  return (
    <p class="intel" data-testid="hermit-aid">
      <Icon name="wounded" />
      <span>
        {words.hermit.sick(healed)} {inline({ silver })}, {words.hermit.thanks} {inline(reward.res ?? {})}
        {eased > 0 && `, ${words.hermit.eased(Math.round(eased))}`}.
      </span>
    </p>
  );
}

/**
 * Đã do thám thì nói thẳng đánh được hay không, thay cho câu so lực chiến cả môn phái: "Xứng tay" mà trong nhà đông gấp rưỡi
 * thì vẫn thua sạch. `null` khi tin đã cũ mà lại là tin tốt, hoặc ở nhà không còn quân để so.
 */
function siegeOdds(scouted: Scouted): Odds | null {
  const mine = bestSide(me.value!);
  if (headcount(mine.troops) === 0) return null;
  const verdict = oddsOf(ratio(mine, garrison(scouted)));
  return isStale(scouted, worldNow()) && tones[verdict] !== "hard" ? null : verdict;
}
/** Đạo mạnh nhất gom được lúc này so với trại sơn tặc. */
const campOdds = (level: number): Odds => oddsOf(ratio(bestSide(me.value!), camp(level)));
const tones = { easy: "easy", even: "even", hard: "hard", deadly: "hard" } as const satisfies Record<Odds, string>;
function Verdict({ level }: { level: number }) {
  const verdict = campOdds(level);
  return (
    <p class="verdict" data-odds={tones[verdict]}>
      <b>{words.odds[verdict]}</b> <span>{words.oddsNote}.</span>
    </p>
  );
}

function strongholdCard(target: Target & { kind: "stronghold" }, s: StrongholdView): View {
  const player = me.value!;
  const relation = relationOf(s);
  const shielded = s.shieldUntil > worldNow();
  const sub = [sects[s.sect].name, s.guild && `[${s.guild}]`].filter(Boolean).join(" · ");
  const view: View = {
    lead: <Crest sect={s.sect} size={48} />,
    title: s.name,
    relation,
    sub,
    facts: [
      [words.level, s.level],
      [words.power, compact(s.power)],
    ],
    actions: [],
  };
  if (relation === "mine") {
    view.facts.push([words.coords, `${s.x}, ${s.y}`]);
    view.actions = [
      { id: "enter", label: words.enter, icon: "home", main: true, onClick: () => ((selection.value = null), (scene.value = "home")) },
      { id: "move", label: words.move, icon: "token", onClick: () => ((selection.value = null), (pickingCell.value = true)) },
    ];
    return view;
  }
  view.facts.push(road(target));
  if (relation === "ally") {
    view.actions = [{ id: "reinforce", label: words.reinforce, icon: "reinforce", main: true, onClick: send(target, "reinforce") }, ...aidAction(s.id), profile(s.id)];
    return view;
  }
  const outlook = raidOutlook({ level: player.buildings.main_hall, power: player.power, sect: player.sect }, s);
  const mood = raidMood(outlook.tier, player, s);
  const scouted = lastScout(reports.value, s);
  const seen = scouted && mood !== "bully" && mood !== "lowest" ? siegeOdds(scouted) : null;
  view.body = (
    <>
      {(shielded || s.wanted || s.underAttack) && (
        <p class="row wrap">
          {shielded && (
            <span class="tag" style={{ "--tone": "var(--cham)" }}>
              <Icon name="shield" /> {words.shielded} <Countdown until={s.shieldUntil} />
            </span>
          )}
          {s.wanted && (
            <span class="tag" style={{ "--tone": "var(--son-dark)" }}>
              <Icon name="infamy" /> {words.wanted}
            </span>
          )}
          {s.underAttack && (
            <span class="tag" style={{ "--tone": "var(--son)" }}>
              <Icon name="attack" /> {words.burning}
            </span>
          )}
        </p>
      )}
      <p class="verdict" data-odds={seen ? tones[seen] : mood === "fair" ? "easy" : mood === "bully" || mood === "lowest" ? "hard" : "even"} data-testid="raid-outlook">
        <b>{seen ? (tones[seen] === "hard" ? words.alone(words.odds[seen]) : words.odds[seen]) : words.outlook[mood]}.</b> <span>{[words.loot(outlook.share), words.fragment(outlook.fragment), words.infamy(outlook.infamy)].join(", ")}.</span>
      </p>
      {player.sect === "nga_mi" && s.npc && <HermitAid level={s.level} />}
      {!scouted && !shielded && (
        <p class="intel">
          <Icon name="scout" />
          <span>{words.unscouted}</span>
        </p>
      )}
      {scouted && (
        <p class="intel">
          <Icon name="scout" /> {words.scouted(headcount(scouted.troops), ago((worldNow() - scouted.at) / 1000))}
          {BRANCHES.map((b) => {
            const n = (scouted.troops[`${b}1`] ?? 0) + (scouted.troops[`${b}2`] ?? 0);
            return n ? (
              <span key={b} class="cost">
                <TroopIcon troop={`${b}1`} size={18} /> {compact(n)}
              </span>
            ) : null;
          })}
          {!!scouted.away && <small data-testid="scout-away">{words.away(scouted.away)}</small>}
          <small>{!stanceHolds(reports.value, s, scouted) ? words.foeStance.stale : scouted.stance ? words.foeStance.some(stances[scouted.stance].name) : words.foeStance.none}</small>
        </p>
      )}
    </>
  );
  const attack: Action = { id: "attack", label: words.attack, icon: "attack", locked: shielded && words.lockedShield, onClick: send(target, "attack") };
  // Đang được nhờ do thám hay chữa giúp mà nút lớn lại là "Xuất quân" thì người mới bấm nhầm, mất cả đạo quân.
  const scout = scoutAction(target);
  // Thêm nút chữa giúp thì bớt nút hồ sơ cho khỏi chật: môn phái ẩn cư không có gì để xem.
  const aid = hermitAction(s);
  const first = aid[0] && wants(player, "aid") ? [...aid, attack, scout] : wants(player, "scout") ? [scout, attack, ...aid] : [attack, scout, ...aid];
  view.actions = [...first.map((a, i) => ({ ...a, main: i === 0 })), ...rallyAction(target), ...(aid[0] ? [] : [profile(s.id)])];
  return view;
}

function armyCard(target: Target & { kind: "army" }, army: ArmyView): View {
  const relation = armyRelation(army);
  const mine = relation === "mine" || me.value!.heroes.some((h) => h.armyId === army.id);
  const view: View = {
    lead: army.hero ? <HeroPortrait hero={army.hero} size={48} /> : army.mode === "scout" ? <Seal size={48} tone="var(--cham)"><Icon name="scout" /></Seal> : <Crest sect={army.sect} size={48} />,
    title: mine && army.hero ? heroText[army.hero].name : army.ownerName,
    relation: mine ? "mine" : relation,
    sub: [text.armyMode[army.mode], text.armyState[army.state]].join(" · "),
    facts: [],
    actions: [],
  };
  const { own } = army;
  if (own) {
    const end = army.state === "gather" ? own.gatherEndsAt : own.arriveAt;
    view.facts = [
      [words.people, `${full(countTroops(own.troops))}/${full(own.initial)}`],
      ...(end ? [[words.arrive[army.state], <Countdown until={end} />] as [string, ComponentChildren]] : []),
    ];
    if (total(own.cargo) > 0) {
      view.body = (
        <p class="row wrap">
          <span class="muted">{words.cargo}</span> <Cost cost={own.cargo} check={false} />
        </p>
      );
    }
  } else if (army.mode !== "scout") view.facts = [[words.people, text.armySize[army.size] ?? ""], road(target)];
  if (army.hidden) {
    view.body = (
      <p class="intel">
        <Icon name="ambush" />
        <span>{mine || relation === "ally" ? words.hiddenOurs : words.hiddenFoe}</span>
      </p>
    );
  }
  if (relation === "mine" && army.state !== "return") {
    view.actions.push({
      id: "recall",
      label: words.recall,
      icon: "back",
      // Đạo đang nấp thì việc đúng là để yên. Nút đỏ lớn ở đây chỉ dụ người ta bấm nhầm, mất cả công đi.
      main: army.state !== "ambush",
      onClick: async () => {
        if ((await run("army.recall", { army: army.id })) !== undefined) toast(words.recalled, { icon: "back", tone: "good" });
      },
    });
  }
  if (!mine && relation !== "ally" && army.mode !== "scout") {
    view.actions.push({ id: "attack", label: words.attack, icon: "attack", main: true, onClick: send(target, "attack") });
    if (army.owner) view.actions.push(scoutAction(target));
  }
  if (!mine && army.owner) view.actions.push(profile(army.owner));
  return view;
}

function nodeCard(target: Target, node: MapObject & { kind: "node" }): View {
  const holder = node.by === null ? null : node.by === me.value!.id ? "mine" : relationOf(strongholds.get(node.by) ?? { id: node.by, guild: null, npc: false });
  const capacity = nodeCapacity(node.resource, node.level);
  const view: View = {
    lead: (
      <Seal size={48} tone={`var(--${node.resource})`}>
        <Icon name={node.resource} />
      </Seal>
    ),
    title: words.node[node.resource],
    sub: resourceNames[node.resource],
    facts: [[words.level, node.level], road(target)],
    body: (
      <>
        <Bar value={node.left / capacity} color={`color-mix(in srgb, var(--${node.resource}) 60%, var(--paper))`} label={`${words.left} ${full(node.left)} / ${compact(capacity)}`} />
        {holder && <p>{holder === "mine" ? words.nodeMine : holder === "ally" ? words.nodeAlly : words.nodeTaken}</p>}
      </>
    ),
    actions: [],
  };
  if (!holder) view.actions = [{ id: "gather", label: words.gather, icon: "gather", main: true, onClick: send(target, "gather") }];
  else if (holder !== "mine" && holder !== "ally") view.actions = [{ id: "attack", label: words.drive, icon: "attack", main: true, onClick: send(target, "attack") }, profile(node.by!)];
  return view;
}

function banditCard(target: Target, { level, fighting }: MapObject & { kind: "bandit" }): View {
  const { troops, loot, xp } = bandit(level);
  return {
    lead: <Crest sect={null} size={48} />,
    title: words.bandit,
    sub: [fighting && words.burning, `${full(troops)} quân`].filter(Boolean).join(" · "),
    facts: [[words.level, level], [words.power, compact(banditPower(level))], road(target)],
    body: (
      <>
        <Verdict level={level} />
        <p class="row wrap">
          <Cost cost={loot} check={false} />
          <span class="cost">
            <Icon name="star" tone="var(--hoe)" label="Kinh nghiệm" /> {compact(xp)}
          </span>
        </p>
      </>
    ),
    actions: [
      { id: "attack", label: words.attack, icon: "attack", main: true, onClick: send(target, "attack") },
      // Một mình lo được thì khỏi gọi cả bang.
      ...(campOdds(level) === "easy" ? [] : rallyAction(target)),
    ],
  };
}

function bossCard(target: Target, boss: MapObject & { kind: "boss" }): View {
  return {
    lead: (
      <Seal size={48} tone="var(--ink)">
        <Icon name="infamy" />
      </Seal>
    ),
    title: words.boss,
    sub: words.bossAbout,
    facts: [[words.level, boss.level], [words.bossLeaves, <Countdown until={boss.endsAt} />], road(target)],
    body: (
      <>
        <Bar value={boss.hp / boss.maxHp} color="var(--son-light)" label={`${full(boss.hp)} / ${compact(boss.maxHp)}`} />
        <p>{words.bossMercy}</p>
      </>
    ),
    actions: [{ id: "attack", label: words.attack, icon: "attack", main: true, onClick: send(target, "attack") }, ...rallyAction(target)],
  };
}

function postCard(target: Target): View {
  const player = me.value!;
  return {
    lead: (
      <Seal size={48} tone="var(--hoe-dark)">
        <Icon name="escort" />
      </Seal>
    ),
    title: words.post,
    sub: words.postLeft(player.escort.left),
    facts: [road(target)],
    body: <p>{words.postAbout}</p>,
    actions: [
      {
        id: "escort",
        label: words.escort,
        icon: "escort",
        main: true,
        locked: player.buildings.main_hall < unlocks.escort ? words.locked(words.escort, unlocks.escort) : player.escort.left <= 0 && words.noEscort,
        onClick: send(target, "escort"),
      },
    ],
  };
}

/** Ô đất: chỉ có ích với người đặt được bẫy, tháp hoặc đi nấp được. */
function cellCard(target: Target & { kind: "cell" }): View | null {
  const kinds = placeable().filter((kind) => kind !== "ambush" || !problemAt(kind, target));
  const terrain = getTerrain();
  if (!kinds.length || !terrain) return null;
  const ground = terrain.ground[target.y * terrain.size + target.x];
  const w = words.cell;
  return {
    lead: (
      <Seal size={48} tone="var(--dong)">
        <Icon name={kinds.includes("ambush") ? "ambush" : "locate"} />
      </Seal>
    ),
    title: ground === Ground.forest ? w.forest : ground === Ground.pass ? w.pass : w.open,
    sub: w.at(target.x, target.y),
    facts: [road(target)],
    body: (
      <>
        {kinds.map((kind) => (
          <p key={kind} class="intel">
            <Icon name={kind} />
            <span>
              {w.about[kind]} {kind !== "ambush" && <Cost cost={structures[kind].cost} />}
            </span>
          </p>
        ))}
      </>
    ),
    actions: kinds.map((kind, i) => {
      const problem = placingBlock(kind, target, problemAt(kind, target));
      return { id: kind, label: w.act[kind], icon: kind, main: i === 0, locked: problem ?? false, onClick: () => place(kind, target) };
    }),
  };
}

function structureCard(target: Target, built: MapObject & { kind: "trap" | "tower" }): View {
  const w = words.structure;
  const relation = relationOf({ id: built.owner, guild: built.guild, npc: false });
  const { name, about } = structureNames[built.kind];
  const rising = built.readyAt > worldNow();
  const view: View = {
    lead: (
      <Seal size={48} tone="var(--mac_gia)">
        <Icon name={built.kind} />
      </Seal>
    ),
    title: name,
    relation,
    sub: relation === "mine" ? "" : built.ownerName,
    facts: [[rising ? w.ready : w.life, <Countdown until={rising ? built.readyAt : built.expiresAt} />], road(target)],
    body: <p>{relation !== "foe" ? about : built.kind === "trap" ? w.foeTrap : `${about} ${w.wreckHint}`}</p>,
    actions: [],
  };
  if (relation === "mine") {
    view.actions.push({
      id: "remove",
      label: w.remove,
      icon: "close",
      onClick: async () => {
        const { title, body, yes } = w.removeAsk(name);
        if (!(await confirm(title, body, yes)) || (await run("structure.remove", { structure: built.id })) === undefined) return;
        toast(w.removed, { icon: "check" });
        selection.value = null;
      },
    });
    return view;
  }
  if (relation === "foe" && built.kind === "tower") view.actions.push({ id: "attack", label: w.wreck, icon: "hammer", main: true, onClick: send(target, "attack") });
  view.actions.push(profile(built.owner));
  return view;
}

/** `null` nếu mục tiêu đã biến mất khỏi tầm mắt. */
function describe(target: Target): View | null {
  if (target.kind === "stronghold") {
    const s = strongholds.get(target.id);
    return s ? strongholdCard(target, s) : null;
  }
  if (target.kind === "army") {
    const army = armies.get(target.id);
    return army ? armyCard(target, army) : null;
  }
  if (target.kind === "cell") return cellCard(target);
  const built = structureOf(target);
  if (built) return structureCard(target, built);
  const node = objectOf(target, "node");
  if (node) return nodeCard(target, node);
  const lair = objectOf(target, "bandit");
  if (lair) return banditCard(target, lair);
  const boss = objectOf(target, "boss");
  if (boss) return bossCard(target, boss);
  return objectOf(target, "post") ? postCard(target) : null;
}

function Card({ target }: { target: Target }) {
  // Các `Map` đổi tại chỗ, nên phải nghe số phiên bản.
  void [strongholdsRev.value, objectsRev.value, armiesRev.value, worldSeconds.value];
  const ref = useRef<HTMLElement>(null);
  const view = describe(target);
  const gone = !view;
  const seen = useRef(false);
  if (view) seen.current = true;
  useEffect(() => {
    if (!gone) return;
    // Vừa bay tới một chỗ xa thì máy chủ chưa kịp gửi vật ở đó: đợi một lát rồi hẵng coi là mất.
    const timer = setTimeout(() => (selection.value = null), seen.current ? 0 : 5_000);
    return () => clearTimeout(timer);
  }, [gone]);
  useEffect(() => {
    playSound("open");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && !layerOpen() && (selection.value = null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!view) return null;
  return (
    <section ref={ref} class="pick" aria-label={view.title} data-testid="selection" data-kind={target.kind}>
      <header>
        {view.lead}
        <div>
          <h2>{view.title}</h2>
          <p>
            {view.relation && (
              <span class="rel" data-rel={view.relation}>
                {text.relation[view.relation]}
              </span>
            )}
            {view.sub}
          </p>
        </div>
        <Button kind="quiet" icon="close" label={text.close} onClick={() => (selection.value = null)} sound="close" testid="selection-close">
          {null}
        </Button>
      </header>
      {view.facts.length > 0 && (
        <dl>
          {view.facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd class="num">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {view.body}
      {view.actions.length > 0 && (
        <div class="acts">
          {view.actions.map((a) => (
            <Button
              key={a.id}
              kind={a.main && !a.locked ? "primary" : "plain"}
              icon={a.locked ? "lock" : a.icon}
              class={a.main ? "main" : ""}
              onClick={() => (a.locked ? toast(a.locked, { icon: "lock" }) : a.onClick())}
              testid={`act-${a.id}`}
            >
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Thẻ của thứ vừa chạm trên bản đồ: đủ thông tin để quyết định, và những việc làm được với nó. */
export function SelectionCard() {
  const target = selection.value;
  if (!me.value || scene.value !== "map" || !target || pickingCell.value || placing.value) return null;
  return <Card key={target.kind === "cell" ? `${target.x}:${target.y}` : `${target.kind}:${target.id}`} target={target} />;
}
