import type { Signal } from "@preact/signals";
import { useEffect, useRef, useState } from "preact/hooks";
import { SECT_HEROES, SECTS, type SectId } from "@smtb/config";
import { heroes, sects } from "@smtb/text";
import { inviteRequired, signIn, signUp } from "../../client.ts";
import { text } from "../../i18n.ts";
import { SessionError } from "../../net/session.ts";
import * as scenes from "../../render/index.ts";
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
  start: (sect: string) => `Gia nhập ${sect}`,
  entering: "Đang lên núi…",
  toRecover: "Đã có sơn môn? Vào bằng mã khôi phục",
  toRegister: "Chưa có sơn môn? Lập môn phái mới",
  recoverTitle: "Trở về sơn môn",
  recoverHint: "Mã khôi phục bạn đã cất lúc tạo nhân vật.",
  code: "Mã khôi phục",
  recover: "Vào sơn môn",
  expired: "Phiên đăng nhập đã hết. Dùng mã khôi phục để vào lại sơn môn của bạn.",
};
type Code = SessionError["code"] | "empty_name" | "empty_code" | "empty_invite";
/** Ô nào gây lỗi thì báo ngay dưới ô đó, còn lại báo trên nút. */
const errors: Record<Code, { at: "name" | "invite" | "code" | "form"; text: string }> = {
  empty_name: { at: "name", text: "Danh hiệu cần ít nhất 2 chữ." },
  bad_input: { at: "name", text: "Danh hiệu chỉ gồm chữ, số và khoảng trắng, dài 2 tới 16 chữ." },
  name_taken: { at: "name", text: "Đã có người mang danh hiệu này. Hãy chọn tên khác." },
  empty_invite: { at: "invite", text: "Nhập mã mời để vào." },
  bad_invite: { at: "invite", text: "Mã mời không đúng hoặc đã dùng hết lượt." },
  empty_code: { at: "code", text: "Nhập mã khôi phục của bạn." },
  bad_code: { at: "code", text: "Không có sơn môn nào khớp với mã này. Kiểm tra lại từng ký tự." },
  world_full: { at: "form", text: "Giang hồ đã đủ người. Hãy quay lại khi có đợt mới." },
  too_many: { at: "form", text: "Bạn thử nhiều lần quá. Chờ vài phút rồi thử lại." },
  offline: { at: "form", text: "Chưa nối được với máy chủ. Kiểm tra mạng rồi thử lại." },
};

/** Cảnh 3D phía sau đổi theo phái đang xem. */
const preview = (scenes as { previewSect?: Signal<SectId | null> }).previewSect;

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
  const [mode, setMode] = useState<"register" | "recover">(expired ? "recover" : "register");
  const [sect, setSect] = useState<SectId>("thieu_lam");
  const [name, setName] = useState("");
  const [invite, setInvite] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<Code | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (preview) preview.value = sect;
  }, [sect]);
  useEffect(() => () => void (preview && (preview.value = null)), []);

  const wrong = (at: "name" | "invite" | "code" | "form") => (error && errors[error].at === at ? errors[error].text : undefined);
  const submit = async () => {
    const local: Code | null =
      mode === "recover"
        ? code.trim().length < 8
          ? "empty_code"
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
      await (mode === "recover" ? signIn(code.trim()) : signUp({ name: name.trim().replace(/\s+/g, " "), sect, invite: invite.trim() }));
      // Giữ trạng thái chờ: màn hình này tự biến mất khi máy chủ gửi thế giới về.
    } catch (e) {
      if (!(e instanceof SessionError)) throw e;
      setError(e.code);
      setBusy(false);
    }
  };
  const swap = () => {
    setError(null);
    setMode(mode === "register" ? "recover" : "register");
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
        class="w-sheet"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void submit();
        }}
        data-testid="welcome"
      >
        {mode === "register" ? (
          <>
            <SectPicker value={sect} onChange={setSect} />
            <div class="w-fields">
              <Field id="name" label={words.name} hint={words.nameHint} placeholder={words.namePlaceholder} maxLength={16} value={name} onInput={typed(setName)} error={wrong("name")} autocomplete="nickname" />
              {inviteRequired.value && (
                <Field id="invite" label={words.invite} hint={words.inviteHint} maxLength={40} value={invite} onInput={typed(setInvite)} error={wrong("invite")} autocomplete="off" />
              )}
            </div>
          </>
        ) : (
          <div class="w-recover">
            <h2>{words.recoverTitle}</h2>
            {expired && <p>{words.expired}</p>}
            <Field id="code" label={words.code} hint={words.recoverHint} maxLength={64} value={code} onInput={typed(setCode)} error={wrong("code")} autocomplete="off" />
          </div>
        )}
        {wrong("form") && (
          <p class="w-error" role="alert">
            <Icon name="warning" /> {wrong("form")}
          </p>
        )}
        <Button kind="primary" big type="submit" disabled={busy} testid="enter">
          {busy ? (status.value === "reconnecting" ? text.loadingRetry : words.entering) : mode === "register" ? words.start(sects[sect].name) : words.recover}
        </Button>
        <Button kind="quiet" onClick={swap} disabled={busy} testid="toggle-recover">
          {mode === "register" ? words.toRecover : words.toRegister}
        </Button>
      </form>
    </main>
  );
}
