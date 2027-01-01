import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { signOut } from "../../client.ts";
import { me } from "../../state/game.ts";
import { settings } from "../../state/ui.ts";
import { Button, confirm, Icon, Sheet, toast, type IconName } from "../kit/index.tsx";
import { recovery, showRecovery } from "../prefs.ts";

const words = {
  title: "Cài đặt",
  sound: "Âm thanh",
  soundHint: "Tiếng bấm, tiếng trận và nhạc nền",
  quality: "Hình ảnh",
  qualityHint: "Máy nóng hoặc giật thì chọn Nhẹ",
  qualities: { auto: "Tự chọn", low: "Nhẹ", high: "Đẹp" },
  calm: "Giảm chuyển động",
  calmHint: "Bớt rung, chớp sáng và hình bay lượn",
  fullscreen: "Toàn màn hình",
  fullscreenHint: "Nhìn được nhiều giang hồ hơn",
  on: "Bật",
  off: "Tắt",
  recovery: "Mã khôi phục",
  saved: "Bạn đã xác nhận cất giữ mã. Đổi máy thì dùng mã đó để vào lại.",
  unsaved: "Bạn chưa cất mã. Mất mã là mất sơn môn khi đổi máy.",
  show: "Xem mã",
  out: "Rời sơn môn",
  outHint: "Đăng xuất khỏi máy này",
  outAsk: {
    title: "Rời sơn môn trên máy này?",
    body: "Sơn môn vẫn còn đó và vẫn có thể bị đánh. Muốn vào lại, bạn cần mã khôi phục.",
    bodyUnsaved: "Bạn CHƯA cất mã khôi phục. Rời đi bây giờ là không vào lại được sơn môn này nữa. Hãy xem và chép mã trước.",
    yes: "Rời đi",
  },
  failed: "Chưa rời được. Kiểm tra mạng rồi thử lại.",
  player: (name: string) => `Đang chơi với danh hiệu ${name}`,
};

function Row({ icon, tone, title, hint, children }: { icon: IconName; tone: string; title: string; hint: string; children: ComponentChildren }) {
  return (
    <div class="setting">
      <Icon name={icon} tone={tone} />
      <p>
        <b>{title}</b>
        <small>{hint}</small>
      </p>
      <div>{children}</div>
    </div>
  );
}

function Switch({ on, label, onChange, testid }: { on: boolean; label: string; onChange: (on: boolean) => void; testid: string }) {
  return (
    <button type="button" class="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} data-testid={testid}>
      <i />
      <span>{on ? words.on : words.off}</span>
    </button>
  );
}

function Fullscreen() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const update = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  // Safari trên iPhone không cho trang chiếm cả màn hình.
  if (!document.fullscreenEnabled) return null;
  return (
    <Row icon="expand" tone="var(--cham)" title={words.fullscreen} hint={words.fullscreenHint}>
      <Switch on={on} label={words.fullscreen} onChange={(next) => void (next ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => undefined)} testid="fullscreen" />
    </Row>
  );
}

export function SettingsPanel() {
  const { sound, quality, calm } = settings.value;
  const set = (change: Partial<typeof settings.value>) => (settings.value = { ...settings.value, ...change });
  const { saved } = recovery.value;
  return (
    <Sheet title={words.title} sub={words.player(me.value!.name)} testid="settings-panel">
      <div class="settings">
        <Row icon="sound" tone="var(--hoe)" title={words.sound} hint={words.soundHint}>
          <Switch on={sound} label={words.sound} onChange={(on) => set({ sound: on })} testid="sound" />
        </Row>
        <Row icon="scout" tone="var(--dong)" title={words.quality} hint={words.qualityHint}>
          <div class="segments" role="radiogroup" aria-label={words.quality}>
            {(["auto", "low", "high"] as const).map((q) => (
              <button key={q} type="button" role="radio" aria-checked={quality === q} onClick={() => set({ quality: q })} data-testid={`quality-${q}`}>
                {words.qualities[q]}
              </button>
            ))}
          </div>
        </Row>
        <Row icon="incense" tone="var(--cham)" title={words.calm} hint={words.calmHint}>
          <Switch on={calm} label={words.calm} onChange={(on) => set({ calm: on })} testid="calm" />
        </Row>
        <Fullscreen />
        <Row icon="key" tone={saved ? "var(--dong)" : "var(--son)"} title={words.recovery} hint={saved ? words.saved : words.unsaved}>
          {saved ? (
            <Icon name="check" label="Đã cất" />
          ) : (
            <Button kind="gold" onClick={() => (showRecovery.value = true)} testid="show-recovery">
              {words.show}
            </Button>
          )}
        </Row>
        <Row icon="exit" tone="var(--son)" title={words.out} hint={words.outHint}>
          <Button
            onClick={async () => {
              const { title, body, bodyUnsaved, yes } = words.outAsk;
              if (!(await confirm(title, saved ? body : bodyUnsaved, yes))) return;
              await signOut().catch(() => toast(words.failed, { icon: "warning", tone: "bad" }));
            }}
            testid="sign-out"
          >
            {words.outAsk.yes}
          </Button>
        </Row>
      </div>
    </Sheet>
  );
}
