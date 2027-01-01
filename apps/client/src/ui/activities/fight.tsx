/** Màn diễn lại trận đánh và kết quả. Dùng chung cho vượt ải, bí cảnh và xem lại chiến báo. */
import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { BRANCHES, type BranchId, type Resources, type Reward, type SectId, type TechniqueId } from "@smtb/config";
import type { BattleLog, SideReport } from "@smtb/protocol";
import { branchShares } from "@smtb/sim/shared";
import { heroes as heroText, techniques } from "@smtb/text";
import { Button, Crest, duration, full, HeroPortrait, useLayer } from "../kit/index.tsx";
import { fight, reportText } from "../text-b.ts";
import { Battlefield, Rays, Stamp, Stars, type SceneryKind } from "./art.tsx";
import { celebrate, lootOf, LootGrid, type Loot } from "./celebrate.tsx";
import { play } from "../../audio/index.ts";

export type BattleShow = {
  outcome: "win" | "loss" | "draw";
  me: SideReport;
  foe: SideReport;
  log: BattleLog;
  scene?: SceneryKind;
  title?: string;
  stars?: number;
  reward?: Reward;
  loot?: Partial<Resources>;
  fragment?: TechniqueId | null;
  note?: string;
};

/** Phần quân còn lại của hai bên tại giây `t`, nội suy giữa các mốc. */
export function shareAt(log: BattleLog, t: number): [number, number] {
  const { points } = log;
  const last = points.at(-1);
  if (!last) return [1, 1];
  if (t >= last[0]) return [last[1] / 1000, last[2] / 1000];
  const at = points.findIndex((p) => p[0] > t);
  if (at <= 0) return [points[0]![1] / 1000, points[0]![2] / 1000];
  const [a, b] = [points[at - 1]!, points[at]!];
  const k = (t - a[0]) / Math.max(0.001, b[0] - a[0]);
  return [(a[1] + (b[1] - a[1]) * k) / 1000, (a[2] + (b[2] - a[2]) * k) / 1000];
}

const MAX_FIGURES = 18;
const sectColor: Record<SectId, string> = { thieu_lam: "hoe", hoa_son: "cham", minh_giao: "son" };

/** Đệ tử giấy gấp: áo hai mặt sáng tối, vũ khí theo nhánh. Luôn nhìn sang phải, bên địch được lật lại bằng CSS. */
function Figure({ branch, color, down, n }: { branch: BranchId; color: string; down: boolean; n: number }) {
  return (
    <svg class="b-figure" viewBox="0 0 24 30" data-down={down || undefined} style={{ "--n": n }} aria-hidden="true">
      <polygon points="12,9 4,28 12,28" style={{ fill: `var(--${color})` }} />
      <polygon points="12,9 20,28 12,28" style={{ fill: `color-mix(in srgb, var(--${color}) 72%, var(--ink))` }} />
      <circle cx="12" cy="7" r="4.5" style={{ fill: "color-mix(in srgb, var(--hoe) 26%, var(--paper))", stroke: "var(--ink)", strokeWidth: 1 }} />
      {branch === "guard" && <polygon points="15,13 23,15 22,23 18,27 14,22" style={{ fill: "var(--hoe-dark)", stroke: "var(--ink)", strokeWidth: 1 }} />}
      {branch === "swift" && <polygon points="15,19 23,3 24,6 17,20" style={{ fill: "var(--paper)", stroke: "var(--ink)", strokeWidth: 1 }} />}
      {branch === "ranged" && <polygon points="19,11 20.500,15 24,16.500 20.500,18 19,22 17.500,18 14,16.500 17.500,15" style={{ fill: "var(--paper-3)", stroke: "var(--ink)", strokeWidth: 1 }} />}
    </svg>
  );
}

function figuresOf(side: SideReport, count: number): BranchId[] {
  const shares = branchShares(side.troops);
  // Hộ Pháp đứng trước, Ám Khí đứng sau.
  const list = BRANCHES.flatMap((b) => Array.from({ length: Math.round(shares[b] * count) }, () => b));
  while (list.length < count) list.push(list.at(-1) ?? "guard");
  return list.slice(0, count);
}

function Half({ side, share, mine, hit, cheer }: { side: SideReport; share: number; mine: boolean; hit: boolean; cheer: boolean }) {
  const biggest = side.initial;
  const count = Math.max(4, Math.min(MAX_FIGURES, Math.round(4 + Math.log2(1 + biggest / 60) * 3)));
  const figures = figuresOf(side, count);
  const fallen = Math.round((1 - share) * count);
  const color = side.sect ? sectColor[side.sect] : "neutral";
  return (
    <div class="b-half" data-mine={mine || undefined} data-hit={hit || undefined} data-cheer={cheer || undefined}>
      {figures.map((branch, i) => (
        // Ngã rải rác trong đội hình chứ không theo hàng.
        <Figure key={i} branch={branch} color={color} n={i} down={(i * 7 + 3) % count < fallen} />
      ))}
    </div>
  );
}

function SideHead({ side, share, mine }: { side: SideReport; share: number; mine: boolean }) {
  const lead = side.heroes[0];
  return (
    <div class="b-battle-side" data-mine={mine || undefined}>
      <div class="b-battle-who">
        {lead ? <HeroPortrait hero={lead.id} size={52} alt={heroText[lead.id]?.name ?? ""} /> : <Crest sect={side.sect} size={52} />}
        <span>
          <b>{side.name}</b>
          <small>{lead ? `${heroText[lead.id]?.name ?? ""} · ${lead.level}` : mine ? fight.you : fight.foe}</small>
        </span>
      </div>
      <div class="b-battle-bar">
        <i style={{ width: `${share * 100}%` }} />
      </div>
      <b class="num b-battle-count">{full(Math.round(side.initial * share))}</b>
    </div>
  );
}

function Losses({ side, mine }: { side: SideReport; mine: boolean }) {
  return (
    <div class="b-losses" data-mine={mine || undefined}>
      <b>{mine ? fight.you : fight.foe}</b>
      <dl>
        <dt>{fight.left}</dt>
        <dd class="num">{full(side.left)}</dd>
        <dt>{fight.wounded}</dt>
        <dd class="num">{full(side.wounded)}</dd>
        <dt>{fight.dead}</dt>
        <dd class="num">{full(side.dead)}</dd>
      </dl>
    </div>
  );
}

export function BattleStage({ show, onDone, children }: { show: BattleShow; onDone: () => void; children?: ComponentChildren }) {
  const end = show.log.points.at(-1)?.[0] ?? 0;
  const [t, setT] = useState(end ? 0 : end);
  const [over, setOver] = useState(!end);
  const speed = useRef(1);
  const root = useRef<HTMLDivElement>(null);
  useLayer(root, over ? onDone : () => setOver(true), true);

  useEffect(() => {
    if (over) {
      play(show.outcome === "win" ? "win" : "loss");
      return;
    }
    play("clash");
    // Trận dài mấy cũng diễn gọn trong 6 tới 9 giây.
    const rate = end / Math.min(9, Math.max(6, end / 15));
    let frame = 0;
    let last = performance.now();
    let now = 0;
    const step = (at: number) => {
      now += (Math.min(100, at - last) / 1000) * rate * speed.current;
      last = at;
      setT(Math.min(end, now));
      if (now >= end) setTimeout(() => setOver(true), 500);
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [over]);

  const [mine, foe] = over ? shareAt(show.log, end) : shareAt(show.log, t);
  const window_ = Math.max(3, end / 7);
  const signature = over ? undefined : show.log.signatures.findLast((s) => t >= s.at && t < s.at + window_);
  const signatureKey = signature ? `${signature.at}-${signature.mine}` : "";
  useEffect(() => {
    if (signatureKey) play("signature");
  }, [signatureKey]);

  const loot: Loot[] = [...lootOf(show.reward ?? {}), ...lootOf({ res: show.loot ?? {} })];
  if (show.fragment) loot.push({ key: "fragment", icon: "fragment", tone: "var(--paper-3)", amount: "×1", name: techniques[show.fragment]?.name ?? "Tàn quyển" });
  const won = show.outcome === "win";

  return (
    <div ref={root} tabIndex={-1} class="b-battle" role="dialog" aria-modal="true" aria-label={show.title ?? fight.replay} data-testid="battle" data-over={over || undefined}>
      <div class="b-battle-sky">
        <Battlefield kind={show.scene ?? "campaign"} />
      </div>
      {show.title && <h2 class="b-battle-title">{show.title}</h2>}
      <div class="b-battle-heads">
        <SideHead side={show.me} share={mine} mine />
        <span class="b-battle-time num">{duration(over ? end : t)}</span>
        <SideHead side={show.foe} share={foe} mine={false} />
      </div>
      <div class="b-battle-field">
        <Half side={show.me} share={mine} mine hit={!!signature && !signature.mine} cheer={over && won} />
        {!over && t > 0 && <i class="b-clash" aria-hidden="true" />}
        <Half side={show.foe} share={foe} mine={false} hit={!!signature?.mine} cheer={over && show.outcome === "loss"} />
      </div>
      {signature && (
        <div class="b-signature" key={signatureKey} data-mine={signature.mine || undefined}>
          <HeroPortrait hero={signature.hero} size={84} />
          <span>
            <small>{heroText[signature.hero]?.name}</small>
            <b>{heroText[signature.hero]?.skill}</b>
          </span>
        </div>
      )}
      {over ? (
        <div class="b-battle-result" data-testid="battle-result" data-outcome={show.outcome}>
          <div class="b-battle-verdict">
            {won && <Rays />}
            <Stamp text={fight[show.outcome]} tone={won ? "var(--son)" : show.outcome === "loss" ? "var(--ink)" : "var(--cham)"} />
            {show.stars !== undefined && <Stars count={show.stars} pop />}
          </div>
          <div class="row" style={{ alignItems: "stretch" }}>
            <Losses side={show.me} mine />
            <Losses side={show.foe} mine={false} />
          </div>
          {loot.length > 0 && <LootGrid loot={loot} pop />}
          {show.note && <p>{show.note}</p>}
          {children ?? (
            <Button kind="gold" big onClick={onDone} testid="battle-done">
              {won && loot.length > 0 ? "Nhận lấy" : "Xong"}
            </Button>
          )}
        </div>
      ) : (
        <div class="b-battle-controls">
          <Button onClick={() => void (speed.current *= 2)}>{fight.faster}</Button>
          <Button onClick={() => setOver(true)} testid="battle-skip">
            {fight.skip}
          </Button>
        </div>
      )}
      <span class="sr" role="status">
        {over ? `${reportText.outcome[show.outcome]}` : ""}
      </span>
    </div>
  );
}

/** Mở màn diễn trận. Trả về khi người chơi bấm xong. */
export function showBattle(show: BattleShow): Promise<void> {
  return new Promise((resolve) =>
    celebrate((done) => (
      <BattleStage
        show={show}
        onDone={() => {
          done();
          resolve();
        }}
      />
    )),
  );
}
