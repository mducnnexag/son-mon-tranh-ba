import { useEffect, useRef, useState } from "preact/hooks";
import { SECT_HEROES, SECTS, type SectId } from "@smtb/config";
import { heroes, sects } from "@smtb/text";
import { inviteRequired, signIn, signUp } from "../../client.ts";
import { text } from "../../i18n.ts";
import { SessionError } from "../../net/session.ts";
import { previewSect } from "../../render/index.ts";
import { me, status } from "../../state/game.ts";
import { Button, Crest, HeroPortrait, Icon } from "../kit/index.tsx";
import { playSound } from "../sound.ts";
import "./welcome.css";

const words = {
  sect: "Chọn môn phái",
  first: "Người đầu tiên theo bạn",
  name: "Danh hiệu",
  nameHint: "2 tới 16 chữ. Cả giang hồ sẽ gọi bạn bằng tên này.",
  namePlaceholder: "Ví dụ: Vân Du Khách",
  invite: "Mã mời",
  inviteHint: "Đợt thử này cần mã mời từ người tổ chức.",
  choose: (sect: string) => `Chọn ${sect}`,
  chosen: (sect: string) => `Gia nhập ${sect}`,
  change: "Đổi phái",
  start: "Lập sơn môn",
  entering: "Đang lên núi…",
  toRecover: "Đã có sơn môn? Vào bằng mã khôi phục",
  toRegister: "Chưa có sơn môn? Lập môn phái mới",
  recoverTitle: "Trở về sơn môn",
  recoverHint: "Mã khôi phục bạn đã cất lúc tạo nhân vật.",
  code: "Mã khôi phục",
  recover: "Vào sơn môn",
  expired: "Phiên đăng nhập đã hết. Dùng mã khôi phục để vào lại sơn môn của bạn.",
};
type Code = SessionError["code"] | "empty_name" | "short_code" | "empty_invite";
/** Ô nào gây lỗi thì báo ngay dưới ô đó, còn lại báo trên nút. */
const errors: Record<Code, { at: "name" | "invite" | "code" | "form"; text: string }> = {
  empty_name: { at: "name", text: "Danh hiệu cần ít nhất 2 chữ." },
  bad_input: { at: "name", text: "Danh hiệu chỉ gồm chữ, số và khoảng trắng, dài 2 tới 16 chữ." },
  name_taken: { at: "name", text: "Đã có người mang danh hiệu này. Hãy chọn tên khác." },
  empty_invite: { at: "invite", text: "Nhập mã mời để vào." },
  bad_invite: { at: "invite", text: "Mã mời không đúng hoặc đã dùng hết lượt." },
  short_code: { at: "code", text: "Mã còn thiếu. Mã đầy đủ có 20 chữ và số, chia thành 5 cụm." },
  bad_code: { at: "code", text: "Không có sơn môn nào khớp với mã này. Kiểm tra lại từng ký tự." },
  world_full: { at: "form", text: "Giang hồ đã đủ người. Hãy quay lại khi có đợt mới." },
  too_many: { at: "form", text: "Bạn thử nhiều lần quá. Chờ vài phút rồi thử lại." },
  offline: { at: "form", text: "Chưa nối được với máy chủ. Kiểm tra mạng rồi thử lại." },
};

function Field(props: { id: string; label: string; hint?: string; error?: string | undefined; value: string; onInput: (v: string) => void; placeholder?: string; maxLength: number; autocomplete?: string }) {
  const { id, label, hint, error, value, onInput, ...rest } = props;
  return (
    <label class="w-field" for={id}>
      <b>{label}</b>
      <input
        id={id}
        class="field"
        type="text"
        value={value}
        onInput={(e) => onInput(e.currentTarget.value)}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={`${id}-note`}
        spellcheck={false}
        data-testid={id}
        {...rest}
      />
      <small id={`${id}-note`} data-error={error ? true : undefined} role={error ? "alert" : undefined}>
        {error ?? hint}
      </small>
    </label>
  );
}

function SectPicker({ value, onChange }: { value: SectId; onChange: (s: SectId) => void }) {
  const info = sects[value];
  const first = SECT_HEROES[value][0];
  const hero = heroes[first];
  const list = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = SECTS[(SECTS.indexOf(value) + step + SECTS.length) % SECTS.length]!;
    onChange(next);
    list.current?.querySelector<HTMLElement>(`[data-testid="sect-${next}"]`)?.focus();
  };
  return (
    <section class="w-sects">
      <div ref={list} class="w-tabs" role="radiogroup" aria-label={words.sect} onKeyDown={move}>
        {SECTS.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={s === value}
            tabIndex={s === value ? 0 : -1}
            onClick={() => {
              playSound("tap");
              onChange(s);
            }}
            data-testid={`sect-${s}`}
          >
            <Crest sect={s} size={52} />
            <span>{sects[s].name}</span>
          </button>
        ))}
      </div>
      <div class="w-sect" key={value} aria-live="polite">
        <blockquote>{info.motto}</blockquote>
        <p>
          {info.style} {info.trait}
        </p>
        <div class="w-first">
          <HeroPortrait hero={first} size={60} />
          <p>
            <small>{words.first}</small>
            <b>{hero.name}</b>
            <span>{hero.about}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

export function Welcome() {
  const expired = status.value === "unauthorized" && me.value !== null;
  /** Chọn phái trước, đặt tên sau: mỗi bước một tờ giấy thấp để còn thấy núi phía sau. */
  const [step, setStep] = useState<"sect" | "name" | "recover">(expired ? "recover" : "sect");
  const form = useRef<HTMLFormElement>(null);
  const [sect, setSect] = useState<SectId>("thieu_lam");
  const [name, setName] = useState("");
  const [invite, setInvite] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<Code | null>(null);
  const [busy, setBusy] = useState(false);

  // Cảnh 3D phía sau đổi theo phái đang xem.
  useEffect(() => void (previewSect.value = sect), [sect]);
  useEffect(() => () => void (previewSect.value = null), []);

  const wrong = (at: "name" | "invite" | "code" | "form") => (error && errors[error].at === at ? errors[error].text : undefined);
  const go = (next: typeof step) => {
    setError(null);
    setStep(next);
  };
  // Sang bước mới thì đưa tiêu điểm vào ô nhập đầu tiên. Lần đầu mở trang thì không, kẻo bàn phím điện thoại bật lên.
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) form.current?.querySelector("input")?.focus({ preventScroll: true });
    first.current = false;
  }, [step]);

  const submit = async () => {
    if (step === "sect") return go("name");
    const local: Code | null =
      step === "recover"
        ? code.replace(/[^0-9a-z]/gi, "").length < 20
          ? "short_code"
          : null
        : [...name.trim()].length < 2
          ? "empty_name"
          : inviteRequired.value && !invite.trim()
            ? "empty_invite"
            : null;
    setError(local);
    if (local) return;
    setBusy(true);
    try {
      await (step === "recover" ? signIn(code.trim()) : signUp({ name: name.trim().replace(/\s+/g, " "), sect, invite: invite.trim() }));
      // Giữ trạng thái chờ: màn hình này tự biến mất khi máy chủ gửi thế giới về.
    } catch (e) {
      if (!(e instanceof SessionError)) throw e;
      setError(step === "recover" && e.code === "bad_input" ? "short_code" : e.code);
      setBusy(false);
    }
  };
  const typed = (set: (v: string) => void) => (v: string) => {
    setError(null);
    set(v);
  };

  return (
    <main class="welcome" data-sect={sect}>
      <header>
        <h1>{text.title}</h1>
        <p>{text.tagline}</p>
      </header>
      <form
        ref={form}
        class="w-sheet"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void submit();
        }}
        data-testid="welcome"
        data-step={step}
      >
        {step === "sect" && <SectPicker value={sect} onChange={setSect} />}
        {step === "name" && (
          <div class="w-fields">
            <header>
              <Crest sect={sect} size={44} />
              <h2>{words.chosen(sects[sect].name)}</h2>
              <Button kind="quiet" onClick={() => go("sect")} disabled={busy} testid="change-sect">
                {words.change}
              </Button>
            </header>
            <Field id="name" label={words.name} hint={words.nameHint} placeholder={words.namePlaceholder} maxLength={16} value={name} onInput={typed(setName)} error={wrong("name")} autocomplete="nickname" />
            {inviteRequired.value && (
              <Field id="invite" label={words.invite} hint={words.inviteHint} maxLength={40} value={invite} onInput={typed(setInvite)} error={wrong("invite")} autocomplete="off" />
            )}
          </div>
        )}
        {step === "recover" && (
          <div class="w-fields">
            <header>
              <h2>{words.recoverTitle}</h2>
            </header>
            {expired && <p>{words.expired}</p>}
            <Field id="code" label={words.code} hint={words.recoverHint} maxLength={64} value={code} onInput={typed(setCode)} error={wrong("code")} autocomplete="off" />
          </div>
        )}
        {wrong("form") && (
          <p class="w-error" role="alert">
            <Icon name="warning" /> {wrong("form")}
          </p>
        )}
        <Button kind="primary" big type="submit" disabled={busy} testid={step === "sect" ? "choose-sect" : "enter"}>
          {busy ? (status.value === "reconnecting" ? text.loadingRetry : words.entering) : step === "sect" ? words.choose(sects[sect].name) : step === "name" ? words.start : words.recover}
        </Button>
        {step !== "name" && (
          <Button kind="quiet" onClick={() => go(step === "sect" ? "recover" : "sect")} disabled={busy} testid="toggle-recover">
            {step === "sect" ? words.toRecover : words.toRegister}
          </Button>
        )}
      </form>
    </main>
  );
}
