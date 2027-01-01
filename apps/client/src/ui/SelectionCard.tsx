import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { bandit, unlocks } from "@smtb/config";
import type { ArmyView, MapObject, StrongholdView, Target } from "@smtb/protocol";
import { countTroops } from "@smtb/sim/shared";
import { heroes as heroText, resourceNames, sects } from "@smtb/text";
import { text } from "../i18n.ts";
import { armiesRev, guild, me, objectsRev, reports, strongholds, strongholdsRev, worldNow, worldSeconds } from "../state/game.ts";
import { armies } from "../state/game.ts";
import { panel, pickingCell, scene, selection } from "../state/ui.ts";
import { bestPower } from "./commanders.ts";
import { ago, Bar, Button, compact, Countdown, Cost, Crest, duration, full, HeroPortrait, Icon, layerOpen, percent, run, Seal, toast, TroopIcon, type IconName } from "./kit/index.tsx";
import { armyRelation, objectOf, placeOf, relationOf, routeFrom, type Relation } from "./land.ts";
import { banditPower, headcount, lastScout } from "./logic/foes.ts";
import { marchSeconds, nodeCapacity, scoutSeconds, total } from "./logic/march.ts";
import { odds, raidOutlook, STRONG } from "./logic/raid.ts";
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
  odds: { easy: "Dễ thắng", even: "Ngang sức", hard: "Nguy hiểm" },
  oddsNote: "so với đạo mạnh nhất bạn gom được lúc này",
  reward: "Chiến lợi phẩm",
  shielded: "Đang có khiên",
  wanted: "Bị truy nã",
  burning: "Đang giao chiến",
  outlook: {
    fair: "Xứng tay",
    strong: "Lực chiến cao hơn bạn",
    weak: "Lực chiến kém bạn",
    bully: "Lực chiến kém bạn quá xa",
  },
  loot: (share: number) => (share > 0 ? `Lấy ${percent(share)} phần kho không giấu` : "Không có lợi phẩm"),
  fragment: (yes: boolean) => (yes ? "có thể rơi tàn quyển" : "không có tàn quyển"),
  infamy: (n: number) => (n > 0 ? `ác danh +${n}` : "không tăng ác danh"),
  scouted: (n: number, when: string) => `Do thám ${when}: ${full(n)} quân giữ nhà`,
  unscouted: "Chưa rõ trong nhà có bao nhiêu quân. Do thám trước cho chắc.",
  cargo: "Đang mang",
  people: "Quân số",
  arrive: { march: "Tới nơi", return: "Về tới nhà", gather: "Đầy tải", fight: "Giao chiến", station: "Đồn trú" },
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

function Verdict({ foe }: { foe: number }) {
  const verdict = odds(bestPower(me.value!), foe);
  return (
    <p class="verdict" data-odds={verdict}>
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
    view.actions = [{ id: "reinforce", label: words.reinforce, icon: "reinforce", main: true, onClick: send(target, "reinforce") }, profile(s.id)];
    return view;
  }
  const outlook = raidOutlook({ level: player.buildings.main_hall, power: player.power, sect: player.sect }, s);
  const mood = outlook.tier === "fair" && s.power > player.power * STRONG ? "strong" : outlook.tier;
  const scouted = lastScout(reports.value, s);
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
      <p class="verdict" data-odds={mood === "fair" ? "easy" : mood === "bully" ? "hard" : "even"} data-testid="raid-outlook">
        <b>{words.outlook[mood]}.</b> <span>{[words.loot(outlook.share), words.fragment(outlook.fragment), words.infamy(outlook.infamy)].join(", ")}.</span>
      </p>
      {!scouted && !shielded && (
        <p class="intel">
          <Icon name="scout" />
          <span>{words.unscouted}</span>
        </p>
      )}
      {scouted && (
        <p class="intel">
          <Icon name="scout" /> {words.scouted(headcount(scouted.troops), ago((worldNow() - scouted.at) / 1000))}
          {(["guard", "swift", "ranged"] as const).map((b) => {
            const n = (scouted.troops[`${b}1`] ?? 0) + (scouted.troops[`${b}2`] ?? 0);
            return n ? (
              <span key={b} class="cost">
                <TroopIcon troop={`${b}1`} size={18} /> {compact(n)}
              </span>
            ) : null;
          })}
        </p>
      )}
    </>
  );
  view.actions = [
    { id: "attack", label: words.attack, icon: "attack", main: true, locked: shielded && words.lockedShield, onClick: send(target, "attack") },
    scoutAction(target),
    ...rallyAction(target),
    profile(s.id),
  ];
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
  if (relation === "mine" && army.state !== "return") {
    view.actions.push({
      id: "recall",
      label: words.recall,
      icon: "back",
      main: true,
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

function banditCard(target: Target, camp: MapObject & { kind: "bandit" }): View {
  const { troops, loot, xp } = bandit(camp.level);
  return {
    lead: <Crest sect={null} size={48} />,
    title: words.bandit,
    sub: [camp.fighting && words.burning, `${full(troops)} quân`].filter(Boolean).join(" · "),
    facts: [[words.level, camp.level], [words.power, compact(banditPower(camp.level))], road(target)],
    body: (
      <>
        <Verdict foe={banditPower(camp.level)} />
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
      ...(odds(bestPower(me.value!), banditPower(camp.level)) === "easy" ? [] : rallyAction(target)),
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
  if (target.kind === "cell") return null;
  const node = objectOf(target, "node");
  if (node) return nodeCard(target, node);
  const camp = objectOf(target, "bandit");
  if (camp) return banditCard(target, camp);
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
  if (!me.value || scene.value !== "map" || !target || target.kind === "cell" || pickingCell.value) return null;
  return <Card key={`${target.kind}:${target.id}`} target={target} />;
}
