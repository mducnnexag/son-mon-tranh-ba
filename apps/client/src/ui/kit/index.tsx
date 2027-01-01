import { signal } from "@preact/signals";
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { heroes, RESOURCES, troops, type HeroId, type Resources, type Reward, type SectId, type TroopId } from "@smtb/config";
import type { CommandArgs, CommandName, CommandResults } from "@smtb/protocol";
import { items as itemText, resourceNames, sects } from "@smtb/text";
import { portrait } from "../../models/index.ts";
import { CommandError, send } from "../../net/link.ts";
import { resources, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { commandErrors } from "../errors.ts";
import { commandSounds, playSound, type SoundName } from "../sound.ts";
import { compact, duration, full } from "./format.ts";
import { buildingIcons, buildingTones, Icon, itemIcons, type IconName } from "./icons.tsx";

export * from "./format.ts";
export { buildingIcons, buildingTones, Icon, itemIcons, type IconName };

// ───────────── Thông báo ngắn ─────────────

type Tone = "info" | "good" | "bad";
const tones: Record<Tone, string> = { info: "var(--cham-dark)", good: "var(--dong-dark)", bad: "var(--son-dark)" };
const toasts = signal<{ id: number; text: string; body: ComponentChildren; icon: IconName | undefined; tone: Tone }[]>([]);
let nextToast = 1;

/** Điện thoại chỉ đủ chỗ cho một thông báo: cái sau thay cái trước. */
const narrow = matchMedia("(max-width: 899px)");

/** `body` nằm dưới câu thông báo, ví dụ danh sách phần thưởng. */
export function toast(text: string, options: { icon?: IconName; tone?: Tone; ms?: number; body?: ComponentChildren } = {}): void {
  // Cùng một câu đang hiện thì thôi, tránh chồng chất khi bấm liên tục.
  if (toasts.value.some((t) => t.text === text)) return;
  const id = nextToast++;
  toasts.value = [...(narrow.matches ? [] : toasts.value.slice(-2)), { id, text, body: options.body, icon: options.icon, tone: options.tone ?? "info" }];
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), options.ms ?? 3_500);
}

export function ToastHost() {
  return (
    <div class="toasts" role="status">
      {toasts.value.map((t) => (
        <div key={t.id} class="toast" style={{ "--tone": tones[t.tone] }}>
          {t.icon && <Icon name={t.icon} />}
          <span>
            {t.text}
            {t.body}
          </span>
        </div>
      ))}
    </div>
  );
}

// ───────────── Gửi lệnh ─────────────

/** Gửi lệnh. Bị từ chối thì hiện lý do và trả về `undefined`. */
export async function run<K extends CommandName>(name: K, args: CommandArgs[K]): Promise<CommandResults[K] | undefined> {
  try {
    const result = await send(name, args);
    const sound = commandSounds[name];
    if (sound) playSound(sound);
    return result;
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    toast(commandErrors[error.code], { icon: "warning", tone: "bad" });
    return undefined;
  }
}

type ButtonProps = {
  children: ComponentChildren;
  /** Trả về Promise thì nút tự khóa cho tới khi xong, nên không lo bấm hai lần. */
  onClick?: () => unknown;
  kind?: "plain" | "primary" | "good" | "gold" | "quiet";
  /** Nút chính của bảng: rộng hết khung, chữ display. */
  big?: boolean;
  icon?: IconName;
  disabled?: boolean | undefined;
  label?: string;
  class?: string;
  testid?: string;
  type?: "button" | "submit";
  /** Tiếng khi bấm. Mặc định là tiếng chạm nhẹ. */
  sound?: SoundName | null;
};
export function Button({ children, onClick, kind = "plain", big, icon, disabled, label, testid, type = "button", sound = "tap", ...rest }: ButtonProps) {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);
  const click = async () => {
    if (sound) playSound(sound);
    const result = onClick?.();
    if (!(result instanceof Promise)) return;
    setBusy(true);
    try {
      await result;
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  return (
    <button
      type={type}
      class={`btn ${rest.class ?? ""}`}
      data-kind={kind}
      data-big={big || undefined}
      data-busy={busy || undefined}
      data-testid={testid}
      disabled={disabled || busy}
      aria-label={label}
      onClick={onClick && (() => void click())}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

// ───────────── Bảng và hộp thoại ─────────────

/** Các lớp đang mở, lớp trên cùng đứng cuối. Esc chỉ đóng lớp trên cùng. */
const layers: { close: (() => void) | undefined }[] = [];
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const top = layers.at(-1);
    if (!top?.close) return;
    e.preventDefault();
    top.close();
  });
}
/** Có bảng hoặc hộp thoại nào đang mở không. Dùng khi tự xử lý phím Esc. */
export const layerOpen = (): boolean => layers.length > 0;

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select, textarea, [tabindex='0']";

/**
 * Cho một lớp nổi: Esc để đóng, đưa tiêu điểm vào khi mở và trả về chỗ cũ khi đóng.
 * `trap` giữ phím Tab ở trong, dùng cho hộp thoại che cả màn hình.
 */
export function useLayer(ref: RefObject<HTMLElement | null>, close: (() => void) | undefined, trap = false): void {
  const layer = useRef<{ close: (() => void) | undefined }>({ close });
  layer.current.close = close;
  useLayoutEffect(() => {
    const mine = layer.current;
    const before = document.activeElement as HTMLElement | null;
    layers.push(mine);
    ref.current?.focus({ preventScroll: true });
    return () => {
      layers.splice(layers.indexOf(mine), 1);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const root = ref.current;
    if (!trap || !root) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const edge = e.shiftKey ? list[0] : list.at(-1);
      if (document.activeElement !== edge && !(e.shiftKey && document.activeElement === root)) return;
      e.preventDefault();
      (e.shiftKey ? list.at(-1) : list[0])?.focus();
    };
    root.addEventListener("keydown", onKey);
    return () => root.removeEventListener("keydown", onKey);
  }, [trap]);
}

/** Bảng trượt từ dưới lên trên điện thoại, nằm bên phải trên máy tính. Nút đóng gọi `onClose`, mặc định đóng `panel`. */
export function Sheet(props: {
  title: ComponentChildren;
  /** Dấu triện, huy hiệu hoặc chân dung ở đầu bảng. */
  lead?: ComponentChildren;
  /** Dòng nhỏ dưới tên bảng. */
  sub?: ComponentChildren;
  children: ComponentChildren;
  footer?: ComponentChildren;
  tabs?: ComponentChildren;
  onClose?: () => void;
  testid?: string;
}) {
  const close = props.onClose ?? (() => (panel.value = null));
  const ref = useRef<HTMLElement>(null);
  const title = useId();
  useLayer(ref, close);
  useEffect(() => playSound("open"), []);
  return (
    <section ref={ref} class="sheet" role="dialog" aria-modal="false" aria-labelledby={title} tabIndex={-1} data-testid={props.testid}>
      <header>
        {props.lead}
        <h2 id={title}>
          {props.title}
          {props.sub && <small>{props.sub}</small>}
        </h2>
        <Button kind="quiet" icon="close" label="Đóng" onClick={close} testid="close" sound="close">
          {null}
        </Button>
      </header>
      {props.tabs}
      <div class="body stack">{props.children}</div>
      {props.footer && <footer>{props.footer}</footer>}
    </section>
  );
}

export function Dialog({ children, onClose, testid, label }: { children: ComponentChildren; onClose?: () => void; testid?: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayer(ref, onClose, true);
  return (
    <div class="dialog-back" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={ref} class="dialog" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} data-testid={testid}>
        {children}
      </div>
    </div>
  );
}

/** Hộp thoại đang mở ở trên cùng, dùng cho kết quả trận và phần thưởng. */
const overlay = signal<(() => ComponentChildren) | null>(null);
export const showOverlay = (view: () => ComponentChildren): void => void (overlay.value = view);
export const hideOverlay = (): void => void (overlay.value = null);
export function OverlayHost() {
  const View = overlay.value;
  return View ? <>{View()}</> : null;
}

/** Hỏi lại trước khi làm việc khó hoàn tác. */
export function confirm(title: string, body: string, yes: string, danger = true): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (value: boolean) => {
      hideOverlay();
      resolve(value);
    };
    showOverlay(() => (
      <Dialog onClose={() => done(false)} testid="confirm">
        <h2>{title}</h2>
        <p>{body}</p>
        <div class="row" style={{ justifyContent: "flex-end" }}>
          <Button onClick={() => done(false)}>Để sau</Button>
          <Button kind={danger ? "primary" : "good"} onClick={() => done(true)} testid="confirm-yes">
            {yes}
          </Button>
        </div>
      </Dialog>
    ));
  });
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; badge?: number | undefined }[]; value: T; onChange: (id: T) => void }) {
  return (
    <div class="tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === value}
          onClick={() => {
            playSound("tap");
            onChange(tab.id);
          }}
          data-testid={`tab-${tab.id}`}
        >
          {tab.label} {tab.badge ? <span class="dot">{tab.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

// ───────────── Số liệu ─────────────

export function Bar({ value, label, color }: { /** 0 tới 1. */ value: number; label?: ComponentChildren; color?: string }) {
  return (
    <div class="bar" style={color ? { "--fill": color } : undefined}>
      <i style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%` }} />
      <span>{label ?? "\u00a0"}</span>
    </div>
  );
}

/** Đếm ngược tới một mốc giờ thế giới. Tự cập nhật mỗi giây. */
export function Countdown({ until }: { until: number }) {
  void worldSeconds.value;
  return <span class="num">{duration((until - worldNow()) / 1000)}</span>;
}

/** Thanh tiến độ của một hàng chờ, kèm giờ còn lại. */
export function Progress({ start, end, label, color }: { start: number; end: number; label?: string; color?: string }) {
  void worldSeconds.value;
  const now = worldNow();
  return (
    <Bar
      value={(now - start) / Math.max(1, end - start)}
      {...(color && { color })}
      label={
        <>
          {label} {duration((end - now) / 1000)}
        </>
      }
    />
  );
}

/** Danh sách chi phí, loại nào thiếu thì tô đỏ. */
export function Cost({ cost, check = true }: { cost: Partial<Resources>; check?: boolean }) {
  const have = resources.value;
  return (
    <span class="row wrap">
      {RESOURCES.filter((r) => cost[r]).map((r) => (
        <span key={r} class="cost" data-short={(check && have && have[r] < cost[r]!) || undefined}>
          <ResourceIcon resource={r} />
          {compact(cost[r]!)}
        </span>
      ))}
    </span>
  );
}
export function canAfford(cost: Partial<Resources>): boolean {
  const have = resources.value;
  return !!have && RESOURCES.every((r) => have[r] >= (cost[r] ?? 0));
}
export function ResourceIcon({ resource }: { resource: keyof Resources }) {
  return <Icon name={resource} tone={`var(--${resource})`} label={resourceNames[resource]} />;
}

/** Các món trong phần thưởng. */
export function RewardList({ reward }: { reward: Reward }) {
  const items = Object.entries(reward.items ?? {}) as [keyof typeof itemText, number][];
  return (
    <span class="row wrap">
      {reward.res && <Cost cost={reward.res} check={false} />}
      {items.map(([id, n]) => (
        <span key={id} class="cost">
          <Icon name={itemIcons[id]} tone="var(--hoe)" /> {itemText[id].name} ×{n}
        </span>
      ))}
      {reward.xp ? (
        <span class="cost">
          <Icon name="star" tone="var(--hoe)" /> {compact(reward.xp)} kinh nghiệm
        </span>
      ) : null}
      {reward.fragments ? (
        <span class="cost">
          <Icon name="fragment" tone="var(--paper-3)" /> {reward.fragments} tàn quyển
        </span>
      ) : null}
      {reward.infamy ? (
        <span class="cost">
          <Icon name="infamy" /> {reward.infamy > 0 ? "+" : ""}
          {reward.infamy} ác danh
        </span>
      ) : null}
    </span>
  );
}

const portraits = new Map<HeroId, string>();
/** `dim`: chưa có hiệp khách này, chỉ hiện bóng. */
export function HeroPortrait({ hero, size = 56, alt = "", dim }: { hero: HeroId; size?: number; alt?: string; dim?: boolean }) {
  const [src, setSrc] = useState(portraits.get(hero));
  useEffect(() => {
    let live = true;
    setSrc(portraits.get(hero));
    void portrait(hero).then((url) => {
      portraits.set(hero, url);
      if (live) setSrc(url);
    });
    return () => void (live = false);
  }, [hero]);
  return (
    <span class="portrait" style={{ "--size": `${size}px`, "--sect": `var(--${heroes[hero].sect})` }} data-dim={dim || undefined} role={alt ? "img" : undefined} aria-label={alt || undefined}>
      {src && <img src={src} alt="" width={size} height={size} draggable={false} />}
    </span>
  );
}

// ───────────── Hình nhận diện ─────────────

/** Dấu triện son, dùng cho cấp, hạng và những con số cần đóng dấu. `note` là chữ nhỏ phía trên. */
export function Seal({ children, note, size = 44, tone }: { children: ComponentChildren; note?: string; size?: number; tone?: string }) {
  return (
    <span class="seal" style={{ "--size": `${size}px`, ...(tone && { "--tone": tone }) }}>
      <span>
        {note && <small>{note}</small>}
        {children}
      </span>
    </span>
  );
}

const crests: Record<SectId, string> = {
  thieu_lam:
    '<path d="M12 1.500v3M5 9c3.500-.3 6-1.800 7-4.500 1 2.700 3.500 4.200 7 4.500M7.500 9v4M16.500 9v4M3.500 16c4.500-.3 7.500-1.300 8.500-3.500 1 2.200 4 3.200 8.500 3.500M6 16v6h12v-6M10 22v-3.500a2 2 0 0 1 4 0V22"/>',
  vo_dang:
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20 5 5 0 0 1 0-10 5 5 0 0 0 0-10Z" fill="currentColor"/><circle cx="12" cy="7" r="1.400" fill="currentColor" stroke="none"/><circle cx="12" cy="17" r="1.400" fill="var(--sect)" stroke="none"/>',
  nga_mi:
    '<path d="M12 3c3.200 3.400 4 8 0 13.500C8 11 8.800 6.400 12 3Z"/><path d="M8.600 10.500C7.500 8.600 6.200 7.600 4.500 7c-.5 5 1.600 9 7.500 9.500 5.900-.5 8-4.500 7.500-9.500-1.700.6-3 1.600-4.100 3.500"/><path d="M4.600 11.800c-1.300 0-2.400.3-3.400 1 1.600 4.400 5.600 6 10.800 6s9.200-1.600 10.800-6c-1-.7-2.100-1-3.400-1M7.500 22h9"/>',
  hoa_son: '<path d="M1.500 21 8 7l3.500 6L15 5l7.500 16ZM8 7l-1.700 5.500L8.500 11l1.500 2.500M15 5l-1.500 7 2.500-2 2 3.500"/>',
  cai_bang:
    '<path d="M9 6c-2 .4-3.200 1.700-3.200 3.300 0 1.200.5 2.100 1.400 2.800C4.700 13.100 3 15 3 17.300 3 20.300 5.600 22.300 9 22.300s6-2 6-5c0-2.300-1.700-4.200-4.200-5.200.9-.7 1.400-1.600 1.400-2.800C12.200 7.700 11 6.400 9 6ZM9 6V3.500l2-1.700M6.800 12.100h4.400"/><path d="M19.500 1.700v20.600M17.700 7.500h3.600M17.700 15h3.600"/>',
  duong_mon:
    '<path d="M3.500 17.500C2.300 9 7.500 2.800 19 2c.8 8.300-3 14.500-9.500 15.300-2.300.3-4.300.3-6 .2ZM2 20.500 13.500 7.500"/><path d="m13 22 8.500-8.500M18.500 22l3.500-3.500"/>',
  mac_gia:
    '<circle cx="10" cy="10" r="5.700"/><circle cx="10" cy="10" r="1.700"/><path d="M10 1.500v2.800M10 15.700v2.800M1.500 10h2.800M15.700 10h2.800M4 4l2 2M14 14l2 2M16 4l-2 2M6 14l-2 2"/><path d="M22.300 8.500v13.800H8.500M22.300 13h-2.500M14 22.300v-2.500"/>',
  minh_giao:
    '<path d="M12.500 1.500c.5 4.500 6.500 6.500 6.500 13a7 7 0 0 1-14 0c0-3.500 2.200-5 2.500-8 2 1 3 2.500 3 4.500 1.500-2.500 2.500-5.500 2-9.500Z"/><path d="M12 21.500a3.200 3.200 0 0 1-3.200-3.300c0-2 2.200-2.700 3.200-5.200 1 2.500 3.200 3.200 3.200 5.200 0 1.900-1.300 3.300-3.200 3.300Z"/>',
};
/** Huy hiệu môn phái: tháp chuông, âm dương, sen, núi, hồ lô và gậy trúc, lá và kim, lửa, bánh răng. Không có phái thì vẽ cờ của quân máy. */
export function Crest({ sect, size = 40 }: { sect: SectId | null; size?: number }) {
  if (!sect) {
    return (
      <span class="crest" style={{ "--size": `${size}px`, "--sect": "var(--neutral)", "--sect-on": "var(--paper)" }} role="img" aria-label="Quân vô chủ">
        <Icon name="infamy" />
      </span>
    );
  }
  return (
    <span class="crest" style={{ "--size": `${size}px`, "--sect": `var(--${sect})`, "--sect-on": `var(--${sect}-on)` }} role="img" aria-label={sects[sect].name}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.800"
        stroke-linejoin="round"
        stroke-linecap="round"
        aria-hidden
        dangerouslySetInnerHTML={{ __html: crests[sect] }}
      />
    </span>
  );
}

const branchTones = { guard: "var(--dong)", swift: "var(--cham)", ranged: "var(--hoe)", siege: "var(--mac_gia)" } as const;
/** Biểu tượng nhánh đệ tử. Bậc Nội Môn có thêm sao nhỏ. */
export function TroopIcon({ troop, size }: { troop: TroopId; size?: number }) {
  const { branch, tier } = troops[troop];
  return (
    <span class="troop-icon" style={size ? { fontSize: `${size / 1.35}px` } : undefined}>
      <Icon name={branch} tone={branchTones[branch]} />
      {tier === 2 && (
        <b>
          <Icon name="star" tone="var(--hoe)" />
        </b>
      )}
    </span>
  );
}

/** Kéo để chọn số lượng, kèm ô gõ số. */
export function NumberSlider({ value, max, onChange, label, step = 1, testid }: { value: number; max: number; onChange: (n: number) => void; label: string; step?: number; testid?: string }) {
  const set = (n: number) => onChange(Math.max(0, Math.min(max, Math.round(n) || 0)));
  return (
    <span class="number-slider">
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        disabled={max <= 0}
        style={{ "--p": `${max > 0 ? (value / max) * 100 : 0}%` }}
        aria-label={label}
        aria-valuetext={`${full(value)} trên ${full(max)}`}
        onInput={(e) => {
          const raw = Number(e.currentTarget.value);
          // Kéo hết cỡ thì lấy đúng số lớn nhất, dù nó không chia hết cho bước.
          set(raw + step > max ? max : raw);
        }}
        data-testid={testid}
      />
      <input
        class="field num"
        type="text"
        inputMode="numeric"
        value={value}
        disabled={max <= 0}
        aria-label={`${label}, gõ số`}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          set(Number(e.currentTarget.value.replace(/\D/g, "")));
          e.currentTarget.value = String(value);
        }}
        data-testid={testid && `${testid}-number`}
      />
    </span>
  );
}

/** Chưa có gì để hiện: nói rõ vì sao và làm gì tiếp. */
export function Empty({ icon, children }: { icon: IconName; children: ComponentChildren }) {
  return (
    <div class="empty">
      <Icon name={icon} tone="var(--paper-3)" />
      <p>{children}</p>
    </div>
  );
}
