import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { ITEMS, items as specs, type HeroId, type ItemId } from "@smtb/config";
import type { CommandArgs } from "@smtb/protocol";
import { buildings as buildingText, heroes as heroText, items as itemText, techniques as techniqueText, troopName } from "@smtb/text";
import { countTroops } from "@smtb/sim/shared";
import { text } from "../../i18n.ts";
import { me } from "../../state/game.ts";
import { panel, pickingCell, scene, selection } from "../../state/ui.ts";
import { Button, Countdown, Empty, full, HeroPortrait, Icon, itemIcons, NumberSlider, RewardList, run, Sheet, toast } from "../kit/index.tsx";

const words = {
  title: "Túi",
  empty: "Túi còn trống. Làm nhiệm vụ, tham gia hoạt động và mở rương ngày để có vật phẩm.",
  pick: "Chạm vào một món để xem và dùng.",
  have: (n: number) => `Đang có ${full(n)}`,
  use: "Dùng",
  useMany: (n: number) => `Dùng ${n}`,
  used: (name: string) => `Đã dùng ${name}.`,
  got: "Nhận được",
  where: "Dùng cho việc nào?",
  noQueue: "Chưa có việc nào đang làm. Hãy xây, luyện hoặc chữa trước.",
  who: "Cho ai dùng?",
  noTracking: "Chưa chọn võ công để truy tầm nên chưa biết đổi thành mảnh nào.",
  toLibrary: "Chọn ở Tàng Kinh Các",
  becomes: (name: string) => `Sẽ thành mảnh của ${name}.`,
  relocate: "Chọn chỗ mới",
  toInn: "Tới Khách Điếm",
  count: "Số lượng",
  train: (n: number, name: string) => `Luyện ${full(n)} ${name}`,
  heal: (n: number) => `Chữa ${full(n)} người`,
  build: (name: string, level: number) => `${name} lên cấp ${level}`,
};
const tones: Record<ItemId, string> = {
  speed_5m: "var(--hoe)",
  speed_1h: "var(--son)",
  xp_small: "var(--dong)",
  xp_big: "var(--cham)",
  res_pack: "var(--hoe)",
  shield_8h: "var(--cham)",
  relocate: "var(--son)",
  fragment_any: "var(--paper-3)",
  token: "var(--dong)",
};
type On = CommandArgs["item.use"]["on"];

function Use({ item }: { item: ItemId }) {
  const player = me.value!;
  const have = player.items[item] ?? 0;
  const [wanted, setWanted] = useState(1);
  const count = Math.max(1, Math.min(wanted, have, 100));
  const use = async (on?: On) => {
    const done = await run("item.use", { item, count, ...(on && { on }) });
    if (!done) return;
    const { reward } = done;
    if (reward.res || reward.items || reward.fragments) {
      toast(words.got, { icon: itemIcons[item], tone: "good", body: <RewardList reward={reward} /> });
    } else toast(words.used(itemText[item].name), { icon: itemIcons[item], tone: "good" });
  };
  const choice = (key: string, label: ComponentChildren, on: On) => (
    <li key={key}>
      {label}
      <Button onClick={() => use(on)} testid={`use-on-${key}`}>
        {count > 1 ? words.useMany(count) : words.use}
      </Button>
    </li>
  );

  let action: ComponentChildren;
  if (item === "speed_5m" || item === "speed_1h") {
    const { builds, training, healing } = player;
    const busy = builds.length > 0 || training || healing;
    action = busy ? (
      <>
        <b>{words.where}</b>
        <ul class="targets">
          {builds.map((b) =>
            choice(
              b.building,
              <span>
                {words.build(buildingText[b.building].name, b.level)}
                <small>
                  <Countdown until={b.end} />
                </small>
              </span>,
              { kind: "build", queue: b.id },
            ),
          )}
          {training &&
            choice(
              "train",
              <span>
                {words.train(training.count, troopName(training.troop, player.sect))}
                <small>
                  <Countdown until={training.end} />
                </small>
              </span>,
              { kind: "train" },
            )}
          {healing &&
            choice(
              "heal",
              <span>
                {words.heal(countTroops(healing.troops))}
                <small>
                  <Countdown until={healing.end} />
                </small>
              </span>,
              { kind: "heal" },
            )}
        </ul>
      </>
    ) : (
      <p class="muted">{words.noQueue}</p>
    );
  } else if (item === "xp_small" || item === "xp_big") {
    action = (
      <>
        <b>{words.who}</b>
        <ul class="targets">
          {player.heroes.map((h) =>
            choice(
              h.id,
              <>
                <HeroPortrait hero={h.id satisfies HeroId} size={40} />
                <span>
                  {heroText[h.id].name}
                  <small>
                    {text.level(h.level)} · +{full(specs[item].xp * count)} kinh nghiệm
                  </small>
                </span>
              </>,
              { kind: "hero", hero: h.id },
            ),
          )}
        </ul>
      </>
    );
  } else if (item === "fragment_any" && !player.tracking) {
    action = (
      <div class="row">
        <p class="muted grow">{words.noTracking}</p>
        <Button onClick={() => (panel.value = { kind: "library" })}>{words.toLibrary}</Button>
      </div>
    );
  } else if (item === "relocate") {
    action = (
      <Button
        kind="primary"
        onClick={async () => {
          // Còn lượt miễn phí thì chưa cần đốt lệnh.
          if (player.relocations <= 0 && !(await run("item.use", { item, count: 1 }))) return;
          panel.value = null;
          selection.value = null;
          scene.value = "map";
          pickingCell.value = true;
        }}
        testid="use-item"
      >
        {words.relocate}
      </Button>
    );
  } else if (item === "token") {
    action = (
      <Button kind="primary" icon="inn" onClick={() => (panel.value = { kind: "heroes", tab: "inn" })} testid="to-inn">
        {words.toInn}
      </Button>
    );
  } else {
    action = (
      <>
        {item === "fragment_any" && <p>{words.becomes(techniqueText[player.tracking!].name)}</p>}
        <Button kind="primary" onClick={() => use()} testid="use-item">
          {count > 1 ? words.useMany(count) : words.use}
        </Button>
      </>
    );
  }

  return (
    <section class="stack use" data-testid="item-detail">
      <div class="about">
        <Icon name={itemIcons[item]} tone={tones[item]} />
        <div>
          <h3>{itemText[item].name}</h3>
          <p>{itemText[item].about}</p>
          <p class="muted num">{words.have(have)}</p>
        </div>
      </div>
      {have > 1 && item !== "relocate" && item !== "token" && <NumberSlider label={words.count} value={count} max={Math.min(have, 100)} onChange={(n) => setWanted(Math.max(1, n))} testid="item-count" />}
      {action}
    </section>
  );
}

export function BagPanel() {
  const { items } = me.value!;
  const owned = ITEMS.filter((id) => (items[id] ?? 0) > 0);
  const [picked, setPicked] = useState<ItemId | null>(null);
  const shown = picked && owned.includes(picked) ? picked : null;
  return (
    <Sheet title={words.title} testid="bag-panel">
      {owned.length === 0 ? (
        <Empty icon="bag">{words.empty}</Empty>
      ) : (
        <>
          <div class="bag">
            {owned.map((id) => (
              <button key={id} type="button" aria-pressed={shown === id} onClick={() => setPicked(id)} data-testid={`item-${id}`}>
                <Icon name={itemIcons[id]} tone={tones[id]} />
                <b class="num">{full(items[id]!)}</b>
                <span>{itemText[id].name}</span>
              </button>
            ))}
          </div>
          {shown ? <Use key={shown} item={shown} /> : <p class="muted">{words.pick}</p>}
        </>
      )}
    </Sheet>
  );
}
