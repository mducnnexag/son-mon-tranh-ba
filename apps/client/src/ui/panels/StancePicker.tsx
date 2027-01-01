import { STANCES, type SectId, type StanceId } from "@smtb/config";
import { sects, stances } from "@smtb/text";
import { StanceSeal } from "../activities/stance.tsx";
import { Icon, percent } from "../kit/index.tsx";
import { answerTo, beatenBy, duelPrize, duelResult } from "../logic/duel.ts";

const words = {
  title: "Tỷ võ đầu trận",
  refuse: "Từ chối",
  refuseNote: "không so tài",
  beats: (name: string) => `thắng ${name}`,
  prize: (share: number) => `Hai chủ tướng so một chiêu. Ai thắng thì quân đánh mạnh hơn ${percent(share)} cả trận, cùng thế là hòa.`,
  refused: "Bạn không so tài: không được lợi gì, cũng không sợ thua.",
  win: (foe: string) => `Do thám thấy họ ra ${foe}. Thế này là thắng.`,
  tie: (foe: string, answer: string) => `Do thám thấy họ cũng ra ${foe}, vậy là hòa. Ra ${answer} thì thắng.`,
  loss: (foe: string, answer: string) => `Do thám thấy họ ra ${foe}, thế này sẽ thua. Ra ${answer} thì thắng.`,
  foeRefuses: "Do thám thấy họ không nhận tỷ võ, bạn ra thế nào cũng như nhau.",
  habit: (sect: string, stance: string, answer: string) => `Chưa rõ họ ra thế gì. Người ${sect} quen ra ${stance}, thử ${answer} xem.`,
  useful: "Nên chọn",
};

/** Điều đã biết về thế của đối phương. */
export type FoeStance = { known: StanceId | null } | { habit: StanceId; sect: SectId } | null;

/** Chọn thế Công, Thủ, Phá hoặc từ chối. `sect` là phái của mình, `foe` là điều đã biết về đối phương. */
export function StancePicker({ value, onChange, sect, foe = null }: { value: StanceId | null; onChange: (s: StanceId | null) => void; sect: SectId; foe?: FoeStance }) {
  const best = foe && ("known" in foe ? foe.known && answerTo(foe.known) : answerTo(foe.habit));
  const sure = !!foe && "known" in foe;
  const name = (s: StanceId) => stances[s].name;
  const hint = !foe
    ? null
    : "habit" in foe
      ? words.habit(sects[foe.sect].name, name(foe.habit), name(best!))
      : !foe.known
        ? words.foeRefuses
        : !value
          ? null
          : duelResult(value, foe.known) === "win"
            ? words.win(name(foe.known))
            : words[duelResult(value, foe.known) as "tie" | "loss"](name(foe.known), name(best!));
  return (
    <section class="stack tight">
      <h3 class="rule">{words.title}</h3>
      <div class="stances" role="radiogroup" aria-label={words.title}>
        {STANCES.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={value === s} onClick={() => onChange(s)} data-testid={`stance-${s}`}>
            <StanceSeal id={s} />
            <b>{name(s)}</b>
            <small>{words.beats(name(beatenBy(s)))}</small>
            {sure && best === s && <em>{words.useful}</em>}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={value === null} onClick={() => onChange(null)} data-testid="stance-none">
          <Icon name="close" />
          <b>{words.refuse}</b>
          <small>{words.refuseNote}</small>
        </button>
      </div>
      <p class="muted">{value ? words.prize(duelPrize(sect)) : words.refused}</p>
      {hint && (
        <p class="intel" data-testid="stance-hint" data-result={sure && value && foe.known ? duelResult(value, foe.known) : undefined}>
          <Icon name="scout" />
          <span>{hint}</span>
        </p>
      )}
    </section>
  );
}
