import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { signOut } from "../../client.ts";
import { solo, type Solo } from "../../solo.ts";
import { me } from "../../state/game.ts";
import { panel, settings, showStats } from "../../state/ui.ts";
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
  survey: "Góp ý",
  surveyHint: "Ba câu hỏi, chừng 20 giây. Nói thẳng giúp bọn mình",
  write: "Viết",
  player: (name: string) => `Đang chơi với danh hiệu ${name}`,
  solo: {
    title: "Bản chơi thử một mình",
    kept: "Hàng xóm do máy chơi. Tiến độ lưu trong trình duyệt này. Đóng trang thì giang hồ vẫn trôi thêm, nhiều nhất 8 giờ.",
    lost: "Hàng xóm do máy chơi. Trình duyệt này không cho lưu, nên đóng trang là mất tiến độ.",
    skip: "Tua nhanh",
    skipHint: "Để xem tiếp mà không phải chờ. Chỉ bản chơi thử mới có",
    skips: [
      [10, "10 phút"],
      [60, "1 giờ"],
    ],
    skipped: "Giang hồ đã trôi thêm",
    stats: "Thông số máy",
    statsHint: "Hiện fps và số hình đang vẽ",
    diary: "Nhật ký chơi",
    diaryHint: "Chơi tới đâu, máy chạy ra sao. Chép rồi gửi cho người làm game",
    copy: "Chép",
    copyDiary: "Chép nhật ký",
    copied: "Đã chép nhật ký",
    restart: "Chơi lại từ đầu",
    restartHint: "Xóa sơn môn này, chọn phái khác",
    restartAsk: { title: "Xóa sơn môn và chơi lại?", body: "Sơn môn, hiệp khách và võ công trong trình duyệt này sẽ mất hẳn.", yes: "Xóa và chơi lại" },
  },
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

/** Chép nhật ký chơi. Trình duyệt không cho chép thì hiện ra để tự chọn. */
export function CopyDiary({ diary, big }: { diary: () => string; big?: boolean }) {
  const text = words.solo;
  const [shown, setShown] = useState<string | null>(null);
  return (
    <>
      <Button
        kind="gold"
        {...(big && { big, icon: "copy" as const })}
        onClick={async () => {
          const all = diary();
          try {
            await navigator.clipboard.writeText(all);
            toast(text.copied, { icon: "check" });
          } catch {
            setShown(all);
          }
        }}
        testid="copy-diary"
      >
        {big ? text.copyDiary : text.copy}
      </Button>
      {shown && <textarea class="solo-diary" readOnly value={shown} aria-label={text.diary} onFocus={(event) => event.currentTarget.select()} />}
    </>
  );
}

function SoloRows({ kept, skip, diary, restart }: Solo) {
  const text = words.solo;
  const [busy, setBusy] = useState(false);
  return (
    <>
      <div class="setting" data-testid="solo">
        <Icon name="info" tone="var(--hoe)" />
        <p>
          <b>{text.title}</b>
          <small>{kept ? text.kept : text.lost}</small>
        </p>
      </div>
      <Row icon="time" tone="var(--cham)" title={text.skip} hint={text.skipHint}>
        <div class="solo-skips">
          {text.skips.map(([minutes, label]) => (
            <Button
              key={minutes}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await skip(Number(minutes));
                setBusy(false);
                toast(`${text.skipped} ${label}`, { icon: "time" });
              }}
              testid={`skip-${minutes}`}
            >
              {label}
            </Button>
          ))}
        </div>
      </Row>
      <Row icon="copy" tone="var(--dong)" title={text.diary} hint={text.diaryHint}>
        <CopyDiary diary={diary} />
      </Row>
      <Row icon="power" tone="var(--cham)" title={text.stats} hint={text.statsHint}>
        <Switch on={showStats.value} label={text.stats} onChange={(on) => (showStats.value = on)} testid="stats" />
      </Row>
      <Row icon="exit" tone="var(--son)" title={text.restart} hint={text.restartHint}>
        <Button
          onClick={async () => {
            const { title, body, yes } = text.restartAsk;
            if (await confirm(title, body, yes)) await restart();
          }}
          testid="restart"
        >
          {text.restartAsk.yes}
        </Button>
      </Row>
    </>
  );
}

/** Việc của tài khoản trên máy chủ: mã khôi phục và đăng xuất. */
function AccountRows() {
  const { saved } = recovery.value;
  return (
    <>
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
    </>
  );
}

export function SettingsPanel() {
  const { sound, quality, calm } = settings.value;
  const set = (change: Partial<typeof settings.value>) => (settings.value = { ...settings.value, ...change });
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
        <Row icon="chat" tone="var(--son)" title={words.survey} hint={words.surveyHint}>
          <Button onClick={() => (panel.value = { kind: "survey", round: "free" })} testid="open-survey">
            {words.write}
          </Button>
        </Row>
        {solo.value ? <SoloRows {...solo.value} /> : <AccountRows />}
      </div>
    </Sheet>
  );
}
