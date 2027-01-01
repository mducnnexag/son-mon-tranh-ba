import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import {
  army,
  buildCost,
  clinicPerLevel,
  economy,
  healCost,
  MAX_BUILDING_LEVEL,
  raid,
  RESOURCES,
  SECT_HEROES,
  sectRules,
  sects as sectSpecs,
  trainCost,
  trainSeconds,
  TROOPS,
  troops as specs,
  unlocks,
  type BuildingId,
  type TroopId,
  type Troops,
} from "@smtb/config";
import { buildMs, countTroops, healMs, takeTroops } from "@smtb/sim/shared";
import { branches, buildings as buildingText, heroes as heroText, tierNames, troopName } from "@smtb/text";
import { text } from "../../i18n.ts";
import { me, resources, worldNow, worldSeconds } from "../../state/game.ts";
import { panel, pickingCell, scene, selection } from "../../state/ui.ts";
import {
  buildingIcons,
  buildingTones,
  Button,
  confirm,
  Cost,
  duration,
  Empty,
  full,
  HeroPortrait,
  Icon,
  NumberSlider,
  percent,
  Progress,
  run,
  Seal,
  Sheet,
  Tabs,
  toast,
  TroopIcon,
} from "../kit/index.tsx";
import { trainErrand } from "../activities/objective.ts";
import { buildingStats, hallUnlocks, helperOf, idleHeroes, joinLevel, trainLevel, upgradeBlock } from "../logic/buildings.ts";
import { SpeedUp } from "./SpeedUp.tsx";
import { StancePicker } from "./StancePicker.tsx";

const words = {
  upgrade: "Nâng cấp",
  upgradeTo: (n: number) => `Nâng lên cấp ${n}`,
  building: (n: number) => `Đang xây lên cấp ${n}`,
  takes: "Thời gian",
  costs: "Chi phí",
  max: "Đã tới cấp cao nhất. Thợ cả ngắm công trình rồi gật đầu.",
  needHall: (n: number) => `Cần Chính Điện cấp ${n} trước.`,
  toHall: "Tới Chính Điện",
  shieldEnds: (level: number) => `Lên cấp ${level} thì khiên người mới hết, người khác sẽ cướp được nhà bạn. Nên gia cố Sơn Môn và luyện thêm quân trước.`,
  queueFull: "Cả hai tốp thợ đều đang bận. Chờ một việc xong, hoặc đốt hương cho nhanh.",
  short: "Chưa đủ tài nguyên. Ra giang hồ thu thập, hoặc đánh sơn tặc.",
  toMap: "Ra giang hồ",
  finish: "Hoàn tất ngay, miễn phí",
  freeSoon: `Còn dưới ${economy.freeFinishSec} giây thì được hoàn tất miễn phí.`,
  cancel: "Hủy",
  cancelBuild: { title: "Dừng xây?", body: `Bạn nhận lại ${percent(economy.cancelRefund)} tài nguyên đã bỏ ra. Công sức thợ thì mất.`, yes: "Dừng xây" },
  cancelTrain: { title: "Dừng luyện?", body: `Cả tốp đệ tử này sẽ giải tán. Bạn nhận lại ${percent(economy.cancelRefund)} tài nguyên.`, yes: "Dừng luyện" },
  helped: (n: number) => `Anh em trong bang đã giúp ${n} lượt.`,
  nextUnlock: "Cấp sau mở gì",
  nothingNext: "Cấp sau không mở thêm gì mới, nhưng quân đông hơn và nhà khác được lên cao hơn.",
  path: "Chặng đường phía trước",
  joins: "Ai sẽ tới phò tá",
  here: "Đã tới",
  helps: (name: string, share: number) => `${name} đang rảnh, giúp nhanh hơn ${percent(share)}.`,
  emei: (share: number) => `Phái Nga Mi chữa nhanh hơn ${percent(share)}.`,
  move: (n: number) => (n > 0 ? `Dời nhà (còn ${n} lần)` : "Dời nhà"),
  train: "Luyện đệ tử",
  trainTask: (name: string, n: number) => `“${name}” còn thiếu ${full(n)} người.`,
  trainNow: (n: number) => `Luyện ${full(n)} người`,
  training: (n: number, name: string) => `${full(n)} ${name}`,
  lockedTier: `Bậc Nội Môn mở khi Diễn Võ Trường đạt cấp ${unlocks.secondTier}.`,
  lockedSiege: `Cơ Quan mở khi Diễn Võ Trường đạt cấp ${unlocks.siege}. Có Cơ Quan thì cướp sơn môn mới dễ phá cổng.`,
  opensAt: (level: number) => `Mở ở cấp ${level}`,
  eliteOnly: "Đệ tử riêng của phái bạn, mạnh hơn hẳn người thường.",
  howMany: "Số người",
  heal: "Chữa thương",
  healAll: (n: number) => `Chữa ${full(n)} người`,
  healing: (n: number) => `Đang chữa ${full(n)} người`,
  beds: "Giường bệnh",
  bedsNote: "Hết giường thì người bị thương ở xa không về được.",
  healthy: "Dược Lư vắng người. Mong là cứ vắng mãi như vậy.",
  healWait: "Chữa xong tốp này mới nhận tốp sau.",
  guard: "Giữ nhà",
  guardAbout: "Người giữ nhà chỉ huy quân còn lại trong sơn môn khi bị đánh. Ai đang giữ nhà mà xuất quân thì chỗ này trống.",
  guardSet: (name: string) => `${name} đã nhận giữ cổng.`,
  guardOut: "Đang ở ngoài",
  guardNow: "Đang giữ cổng",
  choose: "Giao cổng",
  dismiss: "Cho nghỉ",
  toLibrary: "Mở Tàng Kinh Các",
};

/** Người đang rảnh giúp được việc này, nếu có. */
function Helper({ job }: { job: "healSpeed" | "buildSpeed" }) {
  const best = helperOf(me.value!, job);
  return best ? (
    <p class="row" data-testid={`helper-${job}`}>
      <HeroPortrait hero={best.hero} size={36} /> <span class="grow">{words.helps(heroText[best.hero].name, best.share)}</span>
    </p>
  ) : null;
}

function Upgrade({ building }: { building: BuildingId }) {
  void worldSeconds.value;
  const player = me.value!;
  const level = player.buildings[building];
  const queue = player.builds.find((b) => b.building === building);
  const have = resources.value!;
  const next = level + 1;
  const block = upgradeBlock(player, have, building);
  return (
    <>
      <div class="growth">
        {buildingStats(building, level).map((s) => (
          <div key={s.label}>
            <span>{s.label}</span>
            <b class="num">{s.now}</b>
            {s.next !== null && s.next !== s.now && (
              <>
                <Icon name="arrow" />
                <b class="num next">{s.next}</b>
              </>
            )}
          </div>
        ))}
      </div>
      {queue ? (
        <section class="stack">
          <h3 class="rule">{words.building(queue.level)}</h3>
          <Progress start={queue.start} end={queue.end} />
          {queue.helps > 0 && <p class="muted">{words.helped(queue.helps)}</p>}
          {queue.end - worldNow() <= economy.freeFinishSec * 1000 ? (
            <Button kind="gold" big onClick={() => run("build.finish", { queue: queue.id })} testid="build-finish">
              {words.finish}
            </Button>
          ) : (
            <>
              <SpeedUp on={{ kind: "build", queue: queue.id }} end={queue.end} />
              <div class="row">
                <p class="muted grow">{words.freeSoon}</p>
                <Button
                  kind="quiet"
                  onClick={async () => {
                    const { title, body, yes } = words.cancelBuild;
                    if (await confirm(title, body, yes)) await run("build.cancel", { queue: queue.id });
                  }}
                  testid="build-cancel"
                >
                  {words.cancel}
                </Button>
              </div>
            </>
          )}
        </section>
      ) : block === "max" ? (
        <p class="card" data-tone="good">
          {words.max}
        </p>
      ) : (
        <>
          <dl class="facts">
            <div>
              <dt>{words.costs}</dt>
              <dd>
                <Cost cost={buildCost(building, next)} />
              </dd>
            </div>
            <div>
              <dt>{words.takes}</dt>
              <dd data-testid="build-time">{duration(buildMs(idleHeroes(player), building, next) / 1000)}</dd>
            </div>
          </dl>
          <Helper job="buildSpeed" />
          {building === "main_hall" && next === raid.newbieShieldMaxLevel && player.shieldUntil > worldNow() && (
            <p class="card row" data-tone="alert" data-testid="shield-ends">
              <Icon name="shield" /> <span class="grow">{words.shieldEnds(next)}</span>
            </p>
          )}
          {block === "main_hall" && (
            <div class="card row" data-tone="alert">
              <span class="grow">{words.needHall(next)}</span>
              <Button onClick={() => (panel.value = { kind: "building", building: "main_hall" })} testid="to-main-hall">
                {words.toHall}
              </Button>
            </div>
          )}
          {block === "queue" && (
            <p class="card" data-tone="alert">
              {words.queueFull}
            </p>
          )}
          {block === "resources" && (
            <div class="card row" data-tone="alert">
              <span class="grow">{words.short}</span>
              <Button
                onClick={() => {
                  panel.value = null;
                  scene.value = "map";
                }}
              >
                {words.toMap}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** Nút nâng cấp ở chân bảng. Không hiện khi đang xây hoặc đã tới đỉnh. */
function upgradeFooter(building: BuildingId): ComponentChildren {
  const player = me.value!;
  const block = upgradeBlock(player, resources.value!, building);
  if (block === "max" || block === "building") return undefined;
  const next = player.buildings[building] + 1;
  return (
    <Button kind="primary" big disabled={block !== null} onClick={() => run("build.start", { building })} testid="build-start">
      {words.upgradeTo(next)}
    </Button>
  );
}

/** Năm người của phái, ai tới ở cấp nào. */
function Joins() {
  const player = me.value!;
  const level = player.buildings.main_hall;
  return (
    <section class="stack">
      <h3 class="rule">{words.joins}</h3>
      <ol class="joins">
        {SECT_HEROES[player.sect].map((hero) => {
          const at = joinLevel(player.sect, hero)!;
          const here = player.heroes.some((h) => h.id === hero);
          return (
            <li key={hero} data-next={(!here && at === level + 1) || undefined}>
              <button type="button" onClick={() => (panel.value = { kind: "heroes", hero })} data-testid={`joins-${hero}`}>
                <HeroPortrait hero={hero} size={52} dim={!here} />
                <b>{heroText[hero].name}</b>
                <small>{here ? words.here : text.level(at)}</small>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function HallExtras() {
  const player = me.value!;
  const next = player.buildings.main_hall + 1;
  const list = hallUnlocks(player.sect);
  const soon = list.filter((u) => u.level === next);
  // Người gia nhập đã có dải riêng bên dưới, danh sách chỉ kể những thứ còn lại.
  const later = list.filter((u) => u.level > next && !u.hero);
  return (
    <>
      {next <= MAX_BUILDING_LEVEL && (
        <section class="stack">
          <h3 class="rule">{words.nextUnlock}</h3>
          {soon.length ? (
            <ul class="unlocks" data-soon>
              {soon.map((u) => (
                <li key={u.text}>{u.text}</li>
              ))}
            </ul>
          ) : (
            <p class="muted">{words.nothingNext}</p>
          )}
        </section>
      )}
      <Joins />
      {later.length > 0 && (
        <section class="stack">
          <h3 class="rule">{words.path}</h3>
          <ul class="unlocks">
            {later.map((u) => (
              <li key={u.text}>
                <small>{text.level(u.level)}</small> {u.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Button
        icon="token"
        onClick={() => {
          panel.value = null;
          selection.value = null;
          scene.value = "map";
          pickingCell.value = true;
        }}
        testid="relocate"
      >
        {words.move(Math.min(player.relocations, 99))}
      </Button>
    </>
  );
}

/** Số người luyện được nhiều nhất với kho hiện tại. */
function trainable(troop: TroopId): number {
  const have = resources.value!;
  const { cost } = specs[troop];
  return Math.min(army.maxTrainBatch, ...RESOURCES.filter((r) => cost[r] > 0).map((r) => Math.floor(have[r] / cost[r])));
}

function useTraining() {
  const player = me.value!;
  const level = player.buildings.training;
  const errand = trainErrand(player);
  const [troop, setTroop] = useState<TroopId>(() => {
    const tier = level >= unlocks.secondTier ? 2 : 1;
    const asked = `${errand?.branch ?? "guard"}${tier}` as const;
    return trainLevel(asked) > level ? `guard${tier}` : asked;
  });
  const max = trainable(troop);
  const [wanted, setWanted] = useState<number | null>(null);
  // Nhiệm vụ thiếu bao nhiêu thì chọn sẵn bấy nhiêu: mẻ đầy sân mất cả nửa giờ. Thiếu hơn một mẻ thì cứ từng mẻ vừa.
  const task = errand && errand.short <= army.maxTrainBatch && (!errand.branch || errand.branch === specs[troop].branch) ? errand : null;
  return { troop, setTroop, max, count: Math.min(max, wanted ?? task?.short ?? 50 * level), setWanted, level, task };
}

function Train({ form }: { form: ReturnType<typeof useTraining> }) {
  const player = me.value!;
  const { training } = player;
  const { troop, setTroop, max, count, setWanted, level, task } = form;
  const { elite } = sectSpecs[player.sect];
  if (training) {
    const { branch, tier } = specs[training.troop];
    return (
      <>
        <div class="row">
          <TroopIcon troop={training.troop} size={44} />
          <div class="grow">
            <h3>{words.training(training.count, elite === training.troop ? troopName(training.troop, player.sect) : branches[branch].name)}</h3>
            <p class="muted">{elite === training.troop ? branches[branch].name : tierNames[tier]}</p>
          </div>
        </div>
        <Progress start={training.start} end={training.end} />
        <SpeedUp on={{ kind: "train" }} end={training.end} />
        <Button
          kind="quiet"
          onClick={async () => {
            const { title, body, yes } = words.cancelTrain;
            if (await confirm(title, body, yes)) await run("train.cancel", {});
          }}
          testid="train-cancel"
        >
          {words.cancel}
        </Button>
      </>
    );
  }
  const second = level >= unlocks.secondTier;
  // Bậc cao lên trước. Nhánh chưa mở vẫn hiện, để biết còn gì đang chờ.
  const ids = TROOPS.filter((t) => second || specs[t].tier === 1).sort((a, b) => specs[b].tier - specs[a].tier);
  const { branch } = specs[troop];
  return (
    <>
      <div class="choices" role="radiogroup" aria-label={words.train}>
        {ids.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={troop === id} disabled={trainLevel(id) > level} onClick={() => setTroop(id)} data-testid={`train-${id}`}>
            <TroopIcon troop={id} size={36} />
            <b>{id === elite ? troopName(id, player.sect) : branches[specs[id].branch].name}</b>
            <small class="num">
              {second && <>{tierNames[specs[id].tier]}<br /></>}
              {trainLevel(id) > level ? words.opensAt(trainLevel(id)) : `có ${full(player.troops[id] ?? 0)}`}
            </small>
          </button>
        ))}
      </div>
      <p class="muted">
        {branches[branch].about} {troop === elite && words.eliteOnly}
      </p>
      {level < unlocks.siege && <p class="muted">{words.lockedSiege}</p>}
      {!second && <p class="muted">{words.lockedTier}</p>}
      <div>
        <b>{words.howMany}</b>
        <NumberSlider label={words.howMany} value={count} max={max} step={max >= 400 ? 10 : 1} onChange={setWanted} testid="train-count" />
        {task && (
          <p class="muted" data-testid="train-errand">
            {words.trainTask(task.name, task.short)}
          </p>
        )}
      </div>
      <dl class="facts">
        <div>
          <dt>{words.costs}</dt>
          <dd>
            <Cost cost={trainCost(troop, Math.max(1, count))} />
          </dd>
        </div>
        <div>
          <dt>{words.takes}</dt>
          <dd>{duration(trainSeconds(troop, count, level))}</dd>
        </div>
      </dl>
      {max === 0 && (
        <p class="card" data-tone="alert">
          {words.short}
        </p>
      )}
    </>
  );
}

/** Những người chữa được ngay với kho hiện tại: hết cả nếu đủ, không thì một phần. */
function healable(): Troops {
  const { wounded } = me.value!;
  const have = resources.value!;
  const cost = healCost(wounded);
  const share = Math.min(1, ...RESOURCES.filter((r) => cost[r] > 0).map((r) => have[r] / cost[r]));
  return takeTroops(wounded, Math.floor(countTroops(wounded) * share));
}

function Heal() {
  const player = me.value!;
  const { wounded, healing, buildings } = player;
  const hurt = countTroops(wounded);
  const now = healable();
  const inBed = hurt + countTroops(healing?.troops ?? {});
  const beds = clinicPerLevel * buildings.clinic;
  return (
    <>
      <dl class="facts">
        <div>
          <dt>{words.beds}</dt>
          <dd>
            {full(inBed)}/{full(beds)}
          </dd>
        </div>
      </dl>
      {healing && (
        <section class="stack">
          <h3 class="rule">{words.healing(countTroops(healing.troops))}</h3>
          <Progress start={healing.start} end={healing.end} />
          <SpeedUp on={{ kind: "heal" }} end={healing.end} />
        </section>
      )}
      {hurt === 0 && !healing && <Empty icon="mortar">{words.healthy}</Empty>}
      {hurt > 0 && (
        <>
          <ul class="ward">
            {TROOPS.filter((t) => wounded[t]).map((t) => (
              <li key={t}>
                <TroopIcon troop={t} size={28} /> {troopName(t, player.sect)} <b class="num">{full(wounded[t]!)}</b>
              </li>
            ))}
          </ul>
          {healing ? (
            <p class="muted">{words.healWait}</p>
          ) : (
            <dl class="facts">
              <div>
                <dt>{words.costs}</dt>
                <dd>
                  <Cost cost={healCost(countTroops(now) ? now : wounded)} />
                </dd>
              </div>
              <div>
                <dt>{words.takes}</dt>
                <dd>{duration(healMs(player.sect, idleHeroes(player), countTroops(now) ? now : wounded, buildings.training) / 1000)}</dd>
              </div>
            </dl>
          )}
        </>
      )}
      {player.sect === "nga_mi" && <p>{words.emei(sectRules.nga_mi.healSpeed)}</p>}
      <Helper job="healSpeed" />
      <p class="muted">{words.bedsNote}</p>
    </>
  );
}

function Guard() {
  const { heroes, garrisonHero, garrisonStance, sect } = me.value!;
  return (
    <>
      <p class="muted">{words.guardAbout}</p>
      <ul class="roster">
        {heroes.map((h) => {
          const on = garrisonHero === h.id;
          return (
            <li key={h.id} data-on={on || undefined}>
              <HeroPortrait hero={h.id} size={60} />
              <div>
                <b>{heroText[h.id].name}</b>
                <span>
                  {text.level(h.level)} · {heroText[h.id].role}
                </span>
                {(on || h.armyId) && <small>{on ? words.guardNow : words.guardOut}</small>}
              </div>
              <Button
                kind={on ? "quiet" : "plain"}
                disabled={!on && !!h.armyId}
                onClick={async () => {
                  if ((await run("garrison.set", { hero: on ? null : h.id, stance: garrisonStance })) !== undefined && !on) toast(words.guardSet(heroText[h.id].name), { icon: "shield", tone: "good" });
                }}
                testid={`garrison-${h.id}`}
              >
                {on ? words.dismiss : words.choose}
              </Button>
            </li>
          );
        })}
      </ul>
      {garrisonHero && <StancePicker value={garrisonStance} sect={sect} onChange={(stance) => void run("garrison.set", { hero: garrisonHero, stance })} />}
    </>
  );
}

/** Công trình có việc riêng thì mở vào việc đó trước, trừ khi người ta tới để nâng cấp. */
const jobs: Partial<Record<BuildingId, string>> = { training: words.train, clinic: words.heal, wall: words.guard };

export function BuildingPanel({ building, first }: { building: BuildingId; first?: "upgrade" | undefined }) {
  const player = me.value!;
  const level = player.buildings[building];
  const job = jobs[building];
  const [tab, setTab] = useState<"job" | "upgrade">(job && !first ? "job" : "upgrade");
  const training = useTraining();
  const patients = healable();
  const hurt = countTroops(player.wounded);

  const footer =
    tab === "upgrade" ? (
      upgradeFooter(building)
    ) : building === "training" && !player.training ? (
      <Button kind="primary" big disabled={training.count === 0} onClick={() => run("train.start", { troop: training.troop, count: training.count })} testid="train-start">
        {words.trainNow(training.count)}
      </Button>
    ) : building === "clinic" && hurt > 0 && !player.healing ? (
      <Button kind="primary" big disabled={countTroops(patients) === 0} onClick={() => run("heal.start", { troops: patients })} testid="heal-start">
        {words.healAll(countTroops(patients) || hurt)}
      </Button>
    ) : undefined;

  return (
    <Sheet
      title={buildingText[building].name}
      lead={
        <Seal size={50} note="Cấp">
          {level}
        </Seal>
      }
      testid={`building-${building}`}
      footer={footer}
      tabs={
        job && (
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "job", label: job },
              { id: "upgrade", label: words.upgrade },
            ]}
          />
        )
      }
    >
      {tab === "job" ? (
        building === "training" ? (
          <Train form={training} />
        ) : building === "clinic" ? (
          <Heal />
        ) : (
          <Guard />
        )
      ) : (
        <>
          <div class="about">
            <Icon name={buildingIcons[building]} tone={buildingTones[building]} />
            <p>{buildingText[building].about}</p>
          </div>
          {building === "library" && (
            <Button kind="gold" icon="book" onClick={() => (panel.value = { kind: "library" })} testid="open-library">
              {words.toLibrary}
            </Button>
          )}
          <Upgrade building={building} />
          {building === "main_hall" && <HallExtras />}
        </>
      )}
    </Sheet>
  );
}
