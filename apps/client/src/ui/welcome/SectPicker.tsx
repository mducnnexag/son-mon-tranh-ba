import { useEffect, useRef, useState } from "preact/hooks";
import { elite, SECT_HEROES, SECTS, sects as specs, troops, unlocks, type HeroId, type SectId } from "@smtb/config";
import { alignments, branches, heroes, sects, tierNames } from "@smtb/text";
import { Crest, HeroPortrait, Icon, percent, TroopIcon } from "../kit/index.tsx";
import { playSound } from "../sound.ts";

const words = {
  sect: "Chọn môn phái",
  easy: "Dễ chơi",
  rule: "Luật riêng",
  elite: (name: string, troop: string) => `${name}, ${troop} mạnh hơn ${percent(elite.bonus)}`,
  heroes: "Năm người sẽ theo bạn",
  start: "Theo bạn từ đầu",
  later: (level: number) => `Tới khi Chính Điện đạt cấp ${level}`,
};
/** Phái có lối chơi dễ vào: giữ nhà, hoặc gom góp và được báo trước khi bị đánh. */
const EASY: readonly SectId[] = ["thieu_lam", "cai_bang"];
/** Kéo ngang chừng này điểm ảnh thì sang phái bên cạnh. */
const SWIPE = 48;

const nextTo = (sect: SectId, step: number): SectId => SECTS[(SECTS.indexOf(sect) + step + SECTS.length) % SECTS.length]!;

function Detail({ sect }: { sect: SectId }) {
  const info = sects[sect];
  const { alignment, elite: troop } = specs[sect];
  const [who, setWho] = useState<HeroId>(SECT_HEROES[sect][0]);
  const joins = unlocks.heroes[SECT_HEROES[sect].indexOf(who)]!;
  const { branch, tier } = troops[troop];
  return (
    <div class="w-sect" aria-live="polite">
      <div class="w-title">
        <h2>{info.name}</h2>
        <span class="w-side" data-side={alignment}>
          {alignments[alignment]}
        </span>
        {EASY.includes(sect) && (
          <span class="w-easy">
            <Icon name="star" /> {words.easy}
          </span>
        )}
      </div>
      <blockquote>{info.motto}</blockquote>
      <p>{info.style}</p>
      <p class="w-rule">
        <small>{words.rule}</small>
        {info.trait}
      </p>
      <p class="w-elite">
        <TroopIcon troop={troop} size={22} />
        <span>{words.elite(info.elite, `${branches[branch].name} ${tierNames[tier]}`)}</span>
      </p>
      <div class="w-five" role="radiogroup" aria-label={words.heroes}>
        {SECT_HEROES[sect].map((id) => (
          <button key={id} type="button" role="radio" aria-checked={id === who} onClick={() => setWho(id)} data-testid={`sect-hero-${id}`}>
            <HeroPortrait hero={id} size={56} alt={heroes[id].name} />
          </button>
        ))}
      </div>
      <p class="w-who" key={who}>
        <b>{heroes[who].name}</b> {heroes[who].role}. {joins > 1 ? words.later(joins) : words.start}.
        <span>{heroes[who].about}</span>
      </p>
    </div>
  );
}

/** Dải tám huy hiệu, bên dưới là tờ giới thiệu. Vuốt tờ giới thiệu, chạm huy hiệu hoặc dùng phím mũi tên đều được. */
export function SectPicker({ value, onChange }: { value: SectId; onChange: (s: SectId) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [turn, setTurn] = useState<"left" | "right">("right");
  const choose = (next: SectId, way: 1 | -1) => {
    playSound("tap");
    setTurn(way > 0 ? "right" : "left");
    onChange(next);
  };
  // Huy hiệu đang chọn luôn nằm giữa dải.
  useEffect(() => {
    const strip = list.current!;
    const item = strip.querySelector<HTMLElement>(`[data-testid="sect-${value}"]`)!;
    strip.scrollTo({ left: item.offsetLeft + item.offsetWidth / 2 - strip.clientWidth / 2, behavior: "smooth" });
  }, [value]);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as const)[e.key as "ArrowRight"];
    if (!step) return;
    e.preventDefault();
    const next = nextTo(value, step);
    choose(next, step);
    list.current?.querySelector<HTMLElement>(`[data-testid="sect-${next}"]`)?.focus();
  };
  return (
    <section class="w-sects">
      <div ref={list} class="w-tabs" role="radiogroup" aria-label={words.sect} onKeyDown={onKeyDown}>
        {SECTS.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={s === value} tabIndex={s === value ? 0 : -1} onClick={() => choose(s, SECTS.indexOf(s) < SECTS.indexOf(value) ? -1 : 1)} data-testid={`sect-${s}`}>
            <Crest sect={s} size={46} />
            {EASY.includes(s) && <Icon name="star" label={words.easy} />}
            <span>{sects[s].name}</span>
          </button>
        ))}
      </div>
      <div
        class="w-swipe"
        data-turn={turn}
        onTouchStart={(e) => {
          const t = e.touches[0]!;
          start.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const from = start.current;
          const t = e.changedTouches[0]!;
          start.current = null;
          if (!from) return;
          const dx = t.clientX - from.x;
          if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(t.clientY - from.y) * 1.5) return;
          choose(nextTo(value, dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        }}
      >
        <Detail key={value} sect={value} />
      </div>
    </section>
  );
}
