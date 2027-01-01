/** Tìm đối thủ: vài sơn môn gần, vừa sức, không có khiên, và cướp được tàn quyển gì. */
import { useState } from "preact/hooks";
import { SECTS, techniques as specs, type SectId } from "@smtb/config";
import { sects, techniques } from "@smtb/text";
import { guild, me, reports, strongholds, strongholdsRev, worldNow, worldSeconds } from "../../state/game.ts";
import { foeTraits } from "../text-b.ts";
import { flyTo } from "../activities/go.ts";
import { rankFoes, travelMinutes } from "../activities/objective.ts";
import { compact, Crest, Empty, Icon, Sheet } from "../kit/index.tsx";
import { lastScout } from "../logic/foes.ts";
import { raidOutlook, STRONG } from "../logic/raid.ts";

const SHOWN = 6;
const words = {
  title: "Tìm đối thủ",
  about: "Sơn môn gần, vừa sức và đang không có khiên",
  any: "Mọi phái",
  level: (n: number) => `Cấp ${n}`,
  road: (cells: number, minutes: number) => `${cells} dặm · ~${minutes} phút`,
  tracked: (name: string) => `Có thể rơi mảnh ${name}`,
  fragment: "Có thể rơi tàn quyển",
  strong: "Lực chiến cao hơn bạn, nên rủ bang",
  scouted: "Đã do thám",
  none: "Chưa có đối thủ đáng đánh",
  noneHint: "Sơn môn phái này đang có khiên, hoặc yếu hơn bạn quá xa nên cướp không được gì. Chọn phái khác, hay chờ một lát rồi tìm lại.",
  tip: "Cùng lực chiến nhưng quân giữ nhà có thể đông hơn bạn tưởng. Do thám trước rồi hãy xuất quân.",
};

export function FindPanel() {
  void strongholdsRev.value;
  const player = me.value!;
  const tracking = player.tracking && !player.learned.includes(player.tracking) ? player.tracking : null;
  const [sect, setSect] = useState<SectId | null>(tracking ? specs[tracking].sect : null);
  // Mỗi giây tính lại, vì khiên hết từng lúc.
  void worldSeconds.value;
  const found = rankFoes(player, strongholds.values(), { guildTag: guild.value?.tag ?? null, now: worldNow() })
    .filter(({ foe }) => !sect || foe.sect === sect)
    .map((found) => ({ ...found, outlook: raidOutlook({ level: player.buildings.main_hall, power: player.power, sect: player.sect }, found.foe), strong: found.foe.power > player.power * STRONG }))
    // Đánh không được gì mà còn mang ác danh thì đừng gợi ý.
    .filter(({ outlook }) => outlook.fragment)
    // Người đánh được đứng trước người phải rủ bang mới đánh nổi; trong mỗi nhóm vẫn gần và vừa sức trước.
    .sort((a, b) => Number(a.strong) - Number(b.strong))
    .slice(0, SHOWN);

  return (
    <Sheet title={words.title} sub={words.about} testid="find-panel">
      <div class="find-sects" role="radiogroup" aria-label={words.title}>
        {[null, ...SECTS].map((id) => (
          <button key={id ?? "any"} type="button" role="radio" aria-checked={id === sect} onClick={() => setSect(id)} data-testid={`find-${id ?? "any"}`}>
            {id ? <Crest sect={id} size={24} /> : <Icon name="map" />} {id ? sects[id].name : words.any}
          </button>
        ))}
      </div>
      {sect && (
        <p class="intel" data-testid="find-advice">
          <Icon name="scout" />
          <span>{foeTraits[sect].advice}</span>
        </p>
      )}
      {found.length === 0 ? (
        <Empty icon="shield">
          <b>{words.none}.</b> {words.noneHint}
        </Empty>
      ) : (
        <ul class="find-list">
          {found.map(({ foe, far, strong }) => (
            <li key={foe.id}>
              <button type="button" onClick={() => flyTo(foe, { kind: "stronghold", id: foe.id })} data-testid={`foe-${foe.id}`}>
                <Crest sect={foe.sect} size={42} />
                <span class="grow">
                  <b class="clip">{foe.name}</b>
                  <small class="num">
                    {words.level(foe.level)} · <Icon name="power" label="Lực chiến" /> {compact(foe.power)} · {words.road(Math.round(far), travelMinutes(far))}
                  </small>
                  <small>
                    {sects[foe.sect].name}: {foeTraits[foe.sect].short.toLowerCase()}
                  </small>
                  <small data-tone={strong ? "bad" : "good"}>
                    {strong ? words.strong : tracking && specs[tracking].sect === foe.sect ? words.tracked(techniques[tracking].name) : words.fragment}
                    {lastScout(reports.value, foe) && ` · ${words.scouted}`}
                  </small>
                </span>
                <Icon name="arrow" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p class="muted">{words.tip}</p>
    </Sheet>
  );
}
