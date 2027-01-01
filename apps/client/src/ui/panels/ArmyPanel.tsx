import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { bandit, escort, heroes as heroSpecs, TROOPS, troops as troopSpecs, type HeroId, type TroopId, type Troops } from "@smtb/config";
import type { StrongholdView, Target } from "@smtb/protocol";
import { carryCapacity, countTroops } from "@smtb/sim/shared";
import { branches, heroes as heroText, resourceNames, tierNames } from "@smtb/text";
import { text } from "../../i18n.ts";
import { armies, me, reports, strongholds, worldNow } from "../../state/game.ts";
import { panel, selection } from "../../state/ui.ts";
import { forcePower, freeHeroes, leadModifiers } from "../commanders.ts";
import { ago, Button, compact, Crest, duration, Empty, full, HeroPortrait, Icon, NumberSlider, percent, run, Seal, Sheet, toast, TroopIcon } from "../kit/index.tsx";
import { armyRelation, myArmies, objectOf, placeOf, relationOf, routeFrom } from "../land.ts";
import { balancedTroops, counterOf, counterTroops, mainBranch, mostTroops, restoreTroops } from "../logic/force.ts";
import { banditPower, headcount, lastScout } from "../logic/foes.ts";
import { alreadyOn, gatherPlan, marchSeconds } from "../logic/march.ts";
import { odds, raidOutlook } from "../logic/raid.ts";
import { savedFormation, saveFormation } from "../prefs.ts";

type Mode = "attack" | "gather" | "reinforce" | "rally" | "escort";
const words = {
  title: { attack: "Xuất quân", gather: "Đi thu thập", reinforce: "Viện trợ", rally: "Tập kết", escort: "Áp tiêu" } satisfies Record<Mode, string>,
  go: { attack: "Xuất quân", gather: "Lên đường", reinforce: "Gửi quân", rally: "Kêu gọi tập kết", escort: "Nhận tiêu" } satisfies Record<Mode, string>,
  sent: {
    attack: "Đạo quân đã xuất phát.",
    gather: "Đoàn thu thập đã lên đường.",
    reinforce: "Viện quân đã lên đường.",
    rally: "Đã phất cờ tập kết. Chờ anh em trong bang.",
    escort: "Xe tiêu đã lăn bánh.",
  } satisfies Record<Mode, string>,
  lead: "Ai dẫn quân?",
  chief: "Chủ tướng",
  deputy: "Phó tướng",
  swap: "Đổi vai",
  addDeputy: "Chạm thêm một người nữa làm phó tướng thì đạo quân mạnh hơn.",
  busy: "Đang ở ngoài",
  guarding: "Đang giữ nhà",
  skill: (name: string) => `Tuyệt kỹ ${name}.`,
  troops: "Đệ tử",
  most: "Nhiều nhất",
  balanced: "Cân đối",
  counter: "Khắc chế",
  clear: "Bỏ hết",
  have: (n: number) => `có ${full(n)}`,
  foeKnown: (branch: string, answer: string) => `Địch đông ${branch}. ${answer} khắc được họ.`,
  foeMixed: "Địch trộn đều ba nhánh, không có nhánh nào để khắc riêng.",
  foeUnknown: "Chưa do thám nên chưa rõ trong nhà có bao nhiêu quân. Đi bây giờ là đánh liều.",
  foeSeen: (n: number, when: string) => `Do thám ${when}: ${full(n)} quân.`,
  noHeroes: "Hiệp khách của bạn đều đang ở ngoài. Chờ một đạo trở về rồi hãy xuất quân.",
  noTroops: "Sơn môn đang trống quân. Hãy luyện đệ tử ở Diễn Võ Trường.",
  toTraining: "Tới Diễn Võ Trường",
  full: (max: number, redirect: boolean) => `Cả ${max} đạo đều đang ở ngoài. ${redirect ? "Điều một đạo sẵn có, hoặc chờ quân về." : "Chờ hoặc gọi một đạo về rồi hãy đi."}`,
  outside: "Điều đạo đang ở ngoài",
  redirect: "Điều tới đây",
  here: { march: "Đang tới đây", fight: "Đang giao chiến ở đây", gather: "Đang thu thập ở đây", station: "Đang đóng ở đây", return: "" },
  redirected: "Đạo quân đã đổi hướng.",
  time: "Tới nơi sau",
  carry: "Mang được",
  power: "Lực chiến",
  takes: "Lấy về",
  gathering: "Đào trong",
  noRoad: "Không có đường tới đây. Núi và sông chắn kín lối.",
  shield: "Bạn đang có khiên. Đánh người khác thì khiên mất ngay.",
  raid: (loot: number, fragment: boolean, infamy: number) =>
    [loot > 0 ? `Lấy ${percent(loot)} phần kho không giấu` : "Quá yếu so với bạn nên không có lợi phẩm", fragment ? "có thể được tàn quyển" : "không có tàn quyển", infamy ? `ác danh +${infamy}` : "không tăng ác danh"].join(", ") + ".",
  odds: { easy: "Dễ thắng", even: "Ngang sức", hard: "Dễ thua" },
  wait: "Chờ anh em trong",
  minutes: (s: number) => `${s / 60} phút`,
  tier: ["Tiêu thường", "Tiêu quý", "Tiêu trọng"],
  tierMin: (n: number) => `từ ${full(n)} quân`,
  tooSmall: (n: number) => `Hạng tiêu này cần ít nhất ${full(n)} quân đi theo.`,
  leaving: (name: string) => `${name} đi rồi thì cổng không còn ai chỉ huy.`,
};

type Foe = { title: string; sub: string; lead: ComponentChildren; power: number | null; troops: Troops | null; intel: string | null; victim: StrongholdView | null; human: boolean };

/** Mục tiêu là ai, mạnh cỡ nào, và đã biết gì về quân của họ. */
function study(target: Target): Foe | null {
  const place = placeOf(target);
  if (!place) return null;
  const at = `Ô ${place.x}, ${place.y}`;
  const base = { troops: null, intel: null, victim: null, human: false, power: null };
  if (target.kind === "stronghold") {
    const s = strongholds.get(target.id)!;
    const seen = lastScout(reports.value, s);
    const friendly = relationOf(s) === "ally";
    return {
      ...base,
      title: s.name,
      sub: `${text.level(s.level)} · ${at}`,
      lead: <Crest sect={s.sect} size={46} />,
      power: seen ? forcePower(me.value!, [], seen.troops) : null,
      troops: seen?.troops ?? null,
      intel: seen && words.foeSeen(headcount(seen.troops), ago((worldNow() - seen.at) / 1000)),
      victim: friendly ? null : s,
      human: !s.npc && !friendly,
    };
  }
  if (target.kind === "army") {
    const army = armies.get(target.id)!;
    return { ...base, title: army.ownerName, sub: `${text.armySize[army.size]} · ${at}`, lead: <Crest sect={army.sect} size={46} />, human: !!army.owner && armyRelation(army) === "foe" };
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
  if (camp) return { ...base, title: `Sơn tặc ${text.level(camp.level).toLowerCase()}`, sub: `${full(bandit(camp.level).troops)} quân · ${at}`, lead: <Crest sect={null} size={46} />, power: banditPower(camp.level) };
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

export function ArmyPanel({ target, mode }: { target: Target; mode: Mode }) {
  const player = me.value!;
  const cap = player.armySize;
  const free = freeHeroes(player);

  const [chosen, setChosen] = useState<HeroId[]>(() => {
    const saved = (savedFormation(mode)?.heroes ?? []).filter((h) => free.includes(h));
    if (saved.length) return saved;
    // Người giữ nhà để lại sau cùng, trừ khi không còn ai khác.
    return [...free].sort((a, b) => Number(a === player.garrisonHero) - Number(b === player.garrisonHero)).slice(0, 1);
  });
  const [troops, setTroops] = useState<Troops>(() => {
    const saved = restoreTroops(savedFormation(mode)?.troops ?? {}, player.troops, cap);
    return countTroops(saved) > 0 ? saved : mostTroops(player.troops, cap);
  });
  const [tier, setTier] = useState(0);
  const [wait, setWait] = useState<120 | 300>(120);

  const foe = study(target);
  const lead = chosen.filter((h) => free.includes(h));
  const force = restoreTroops(troops, player.troops, cap);
  const count = countTroops(force);
  const modifiers = leadModifiers(player, lead);
  const place = placeOf(target);
  const route = place && routeFrom(place);
  const pace = mode === "escort" ? escort.tiers[tier]!.speed : 1;
  const seconds = route && count > 0 ? marchSeconds(route, force, modifiers, pace) : null;
  const carry = carryCapacity(force, modifiers, mode === "attack");
  const mine = forcePower(player, lead, force);
  const node = objectOf(target, "node");
  const plan = mode === "gather" && node ? gatherPlan(node.left, carry, node.resource, modifiers) : null;
  const need = mode === "escort" ? Math.ceil(escort.tiers[tier]!.minArmyShare * cap) : 1;
  const branch = foe?.troops ? mainBranch(foe.troops) : null;
  const out = myArmies();
  const noSlot = out.length >= player.maxArmies;
  const movable = mode === "attack" || mode === "gather" || mode === "reinforce" ? out.filter((a) => a.owner === player.id && a.mode !== "rally" && a.mode !== "escort") : [];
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
  const send = async () => {
    const heroes = lead;
    const sent =
      mode === "escort"
        ? await run("escort.send", { tier, post: (target as { id: string }).id, heroes, troops: force })
        : mode === "rally"
          ? await run("rally.create", { target, heroes, troops: force, waitSec: wait })
          : await run("army.send", { heroes, troops: force, target, mode });
    if (sent === undefined) return;
    saveFormation(mode, { heroes, troops: force });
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

  const hostile = mode === "attack" || mode === "rally";
  const outlook = hostile && foe.victim ? raidOutlook({ level: player.buildings.main_hall, power: player.power, sect: player.sect }, foe.victim) : null;
  const verdict = hostile && foe.power !== null && count > 0 ? odds(mine, foe.power) : null;
  /** Ba con số quyết định, luôn nằm ở chân bảng để thấy ngay khi kéo thanh trượt. */
  const stats: [string, ComponentChildren, ("easy" | "even" | "hard")?][] = [
    plan
      ? [words.takes, <span data-testid="army-carry">{full(plan.amount)}</span>]
      : [
          verdict ? words.odds[verdict] : words.power,
          <>
            <span data-testid="army-power">{compact(mine)}</span>
            {foe.power !== null && hostile && <small> / {compact(foe.power)}</small>}
          </>,
          verdict ?? undefined,
        ],
    plan ? [words.gathering, count > 0 ? duration(plan.seconds) : "–"] : [words.carry, <span data-testid="army-carry">{full(carry)}</span>],
    [words.time, <span data-testid="march-time">{seconds !== null ? duration(seconds) : "–"}</span>],
  ];
  const rows = TROOPS.filter((t) => (player.troops[t] ?? 0) > 0).reverse();
  const ready = lead.length > 0 && count >= need && !!route && !noSlot;

  // Hết chỗ lập đạo mới, hoặc không còn ai dẫn, thì điều đạo đang ở ngoài là lối duy nhất: đưa lên đầu.
  const stuck = noSlot || free.length === 0;
  const others = movable.length > 0 && (
    <section class="stack">
      <h3 class="rule">{words.outside}</h3>
      {movable.map((a) => (
        <div key={a.id} class="row">
          {a.own.heroes[0] && <HeroPortrait hero={a.own.heroes[0]} size={44} />}
          <span class="grow">
            <b>{a.own.heroes[0] && heroText[a.own.heroes[0]].name}</b>
            <br />
            <span class="muted num">
              {full(countTroops(a.own.troops))} quân
              {!alreadyOn(a, target, mode) && ` · ${text.armyState[a.state].toLowerCase()}`}
            </span>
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
      sub={`${words.title[mode]} · ${foe.sub}`}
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
      {stuck && others}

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
                return (
                  <button key={h.id} type="button" aria-pressed={at >= 0} disabled={!!h.armyId} onClick={() => toggle(h.id)} data-testid={`lead-${h.id}`}>
                    <HeroPortrait hero={h.id} size={60} />
                    {at >= 0 && <em data-chief={at === 0 || undefined}>{at === 0 ? words.chief : words.deputy}</em>}
                    <b>{heroText[h.id].name}</b>
                    <small>{h.armyId ? words.busy : player.garrisonHero === h.id ? words.guarding : text.level(h.level)}</small>
                  </button>
                );
              })}
            </div>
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

          <section class="stack">
            <h3 class="rule">
              {words.troops}{" "}
              <span class="num tally" data-full={count >= cap || undefined}>
                {full(count)}/{full(cap)}
              </span>
            </h3>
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
                      {foe.intel} {branch ? words.foeKnown(branches[branch].name, branches[counterOf(branch)].name) : words.foeMixed}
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
                  {branch && hostile && (
                    <Button kind="gold" onClick={() => setTroops(counterTroops(player.troops, cap, branch))} testid="troops-counter">
                      {words.counter}
                    </Button>
                  )}
                  <Button kind="quiet" onClick={() => setTroops({})} testid="troops-clear">
                    {words.clear}
                  </Button>
                </div>
                {rows.map((t) => {
                  const { branch: b, tier: rank } = troopSpecs[t];
                  const have = player.troops[t] ?? 0;
                  const name = `${branches[b].name} ${tierNames[rank]}`;
                  return (
                    <div key={t} class="muster" data-branch={b}>
                      <TroopIcon troop={t} size={30} />
                      <div>
                        <p>
                          {name} <small class="num">{words.have(have)}</small>
                        </p>
                        <NumberSlider label={name} value={force[t] ?? 0} max={Math.min(have, cap)} step={cap >= 1_000 ? 10 : 1} onChange={(n) => setOne(t, n)} testid={`troop-${t}`} />
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </section>

          {others}
          {mode === "escort" && count < need && <p class="card" data-tone="alert">{words.tooSmall(need)}</p>}
        </>
      )}
    </Sheet>
  );
}
