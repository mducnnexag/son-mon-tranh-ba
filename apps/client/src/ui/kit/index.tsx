import { signal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { RESOURCES, type HeroId, type Resources, type Reward } from "@smtb/config";
import type { CommandArgs, CommandName, CommandResults } from "@smtb/protocol";
import { items as itemText, resourceNames } from "@smtb/text";
import { portrait } from "../../models/index.ts";
import { CommandError, send } from "../../net/link.ts";
import { resources, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { commandErrors } from "../errors.ts";
import { compact, duration } from "./format.ts";
import { Icon, type IconName } from "./icons.tsx";

export * from "./format.ts";
export { Icon, type IconName };

// ───────────── Thông báo ngắn ─────────────

type Tone = "info" | "good" | "bad";
const tones: Record<Tone, string> = { info: "var(--cham-dark)", good: "var(--dong-dark)", bad: "var(--son-dark)" };
const toasts = signal<{ id: number; text: string; icon: IconName | undefined; tone: Tone }[]>([]);
let nextToast = 1;

export function toast(text: string, options: { icon?: IconName; tone?: Tone; ms?: number } = {}): void {
  // Cùng một câu đang hiện thì thôi, tránh chồng chất khi bấm liên tục.
  if (toasts.value.some((t) => t.text === text)) return;
  const id = nextToast++;
  toasts.value = [...toasts.value.slice(-2), { id, text, icon: options.icon, tone: options.tone ?? "info" }];
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), options.ms ?? 3_500);
}

export function ToastHost() {
  return (
    <div class="toasts" role="status">
      {toasts.value.map((t) => (
        <div key={t.id} class="toast" style={{ "--tone": tones[t.tone] }}>
          {t.icon && <Icon name={t.icon} />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

// ───────────── Gửi lệnh ─────────────

/** Gửi lệnh. Bị từ chối thì hiện lý do và trả về `undefined`. */
export async function run<K extends CommandName>(name: K, args: CommandArgs[K]): Promise<CommandResults[K] | undefined> {
  try {
    return await send(name, args);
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
  icon?: IconName;
  disabled?: boolean | undefined;
  label?: string;
  class?: string;
  testid?: string;
  type?: "button" | "submit";
};
export function Button({ children, onClick, kind = "plain", icon, disabled, label, testid, type = "button", ...rest }: ButtonProps) {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);
  const click = async () => {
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

/** Bảng trượt từ dưới lên trên điện thoại, nằm bên phải trên máy tính. Nút đóng gọi `onClose`, mặc định đóng `panel`. */
export function Sheet(props: {
  title: ComponentChildren;
  children: ComponentChildren;
  footer?: ComponentChildren;
  tabs?: ComponentChildren;
  onClose?: () => void;
  testid?: string;
}) {
  const close = props.onClose ?? (() => (panel.value = null));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <section class="sheet" role="dialog" aria-modal="false" data-testid={props.testid}>
      <header>
        <h2>{props.title}</h2>
        <Button kind="quiet" icon="close" label="Đóng" onClick={close} testid="close">
          {null}
        </Button>
      </header>
      {props.tabs}
      <div class="body stack">{props.children}</div>
      {props.footer && <footer>{props.footer}</footer>}
    </section>
  );
}

export function Dialog({ children, onClose, testid }: { children: ComponentChildren; onClose?: () => void; testid?: string }) {
  return (
    <div class="dialog-back" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div class="dialog" role="dialog" aria-modal="true" data-testid={testid}>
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
        <button key={tab.id} type="button" role="tab" aria-selected={tab.id === value} onClick={() => onChange(tab.id)} data-testid={`tab-${tab.id}`}>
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
  return (
    <span style={{ color: `var(--${resource})`, display: "inline-flex" }}>
      <Icon name={resource} label={resourceNames[resource]} />
    </span>
  );
}

/** Các món trong phần thưởng. */
export function RewardList({ reward }: { reward: Reward }) {
  const items = Object.entries(reward.items ?? {}) as [keyof typeof itemText, number][];
  return (
    <span class="row wrap">
      {reward.res && <Cost cost={reward.res} check={false} />}
      {items.map(([id, n]) => (
        <span key={id} class="cost">
          <Icon name="bag" /> {itemText[id].name} ×{n}
        </span>
      ))}
      {reward.xp ? (
        <span class="cost">
          <Icon name="star" /> {compact(reward.xp)} kinh nghiệm
        </span>
      ) : null}
      {reward.fragments ? (
        <span class="cost">
          <Icon name="fragment" /> {reward.fragments} tàn quyển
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
export function HeroPortrait({ hero, size = 56, alt = "" }: { hero: HeroId; size?: number; alt?: string }) {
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
    <span
      style={{ width: size, height: size, flex: "none", overflow: "hidden", borderRadius: "var(--r-1)", background: "var(--paper-3)", border: "1.5px solid var(--ink)" }}
    >
      {src && <img src={src} alt={alt} width={size} height={size} style={{ display: "block" }} />}
    </span>
  );
}
