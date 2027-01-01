import type { ComponentChildren } from "preact";
import { economy, troops, type BuildingId } from "@smtb/config";
import { buildings as buildingText, branches } from "@smtb/text";
import { countTroops } from "@smtb/sim/shared";
import { me, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { buildingIcons, buildingTones, full, Icon, shortDuration, run, type IconName } from "../kit/index.tsx";
import { suggestBuilding } from "../logic/buildings.ts";
import { playSound } from "../sound.ts";

const words = {
  finish: "Xong ngay",
  idle: "Thợ đang rảnh",
  idleShort: "Xây",
  train: (name: string) => `Luyện ${name}`,
  healing: "Đang chữa",
  hurt: (n: number) => `${full(n)} người bị thương`,
  list: "Việc đang làm",
};

const openBuilding = (building: BuildingId, tab?: "upgrade") => () => (panel.value = { kind: "building", building, ...(tab && { tab }) });

function Slip(props: { icon: IconName; tone: string; name: string; short?: string; start?: number; end?: number; tail?: ComponentChildren; hot?: boolean; idle?: boolean; onClick: () => unknown; testid: string }) {
  const { start, end } = props;
  void worldSeconds.value;
  const now = worldNow();
  return (
    <button
      type="button"
      class="slip"
      data-hot={props.hot || undefined}
      data-idle={props.idle || undefined}
      onClick={() => {
        playSound("tap");
        props.onClick();
      }}
      data-testid={props.testid}
    >
      <Icon name={props.icon} tone={props.tone} />
      <span>
        <b>{props.name}</b>
        {props.short && <i class="num" aria-hidden="true">{props.short}</i>}
        {end !== undefined && (props.hot ? <i>{words.finish}</i> : <i class="num">{shortDuration((end - now) / 1000)}</i>)}
      </span>
      {start !== undefined && end !== undefined && !props.hot && <s style={{ width: `${Math.min(1, Math.max(0, (now - start) / Math.max(1, end - start))) * 100}%` }} />}
    </button>
  );
}

/** Xây, luyện, chữa. Chạm để mở công trình; hàng xây sắp xong thì chạm là hoàn tất miễn phí. */
export function Queues() {
  void worldSeconds.value;
  const player = me.value;
  if (!player) return null;
  const now = worldNow();
  const { builds, training, healing } = player;
  const hurt = countTroops(player.wounded);
  const next = builds.length < economy.buildQueues ? suggestBuilding(player) : null;
  return (
    <div class="queues" role="group" aria-label={words.list}>
      {builds.map((b) => {
        const free = b.end - now <= economy.freeFinishSec * 1000;
        return (
          <Slip
            key={b.id}
            icon={buildingIcons[b.building]}
            tone={buildingTones[b.building]}
            name={buildingText[b.building].name}
            start={b.start}
            end={b.end}
            hot={free}
            onClick={free ? () => void run("build.finish", { queue: b.id }) : openBuilding(b.building, "upgrade")}
            testid={`queue-build-${b.building}`}
          />
        );
      })}
      {next && <Slip key="idle" icon="plus" tone="var(--paper-3)" name={words.idle} short={words.idleShort} idle onClick={openBuilding(next, "upgrade")} testid="queue-idle" />}
      {training && (
        <Slip
          key="train"
          icon={troops[training.troop].branch}
          tone="var(--son)"
          name={words.train(branches[troops[training.troop].branch].name)}
          start={training.start}
          end={training.end}
          onClick={openBuilding("training")}
          testid="queue-train"
        />
      )}
      {healing ? (
        <Slip key="heal" icon="mortar" tone="var(--dong)" name={words.healing} start={healing.start} end={healing.end} onClick={openBuilding("clinic")} testid="queue-heal" />
      ) : (
        hurt > 0 && <Slip key="hurt" icon="wounded" tone="var(--son)" name={words.hurt(hurt)} short={full(hurt)} idle onClick={openBuilding("clinic")} testid="queue-hurt" />
      )}
    </div>
  );
}
