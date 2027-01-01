import { useState } from "preact/hooks";
import { Button, Dialog, toast } from "../kit/index.tsx";
import { confirmRecoverySaved, recovery, showRecovery } from "../prefs.ts";
import "./welcome.css";

const words = {
  title: "Mã khôi phục của bạn",
  why: "Đây là chìa khóa duy nhất để vào lại sơn môn khi đổi máy hoặc xóa dữ liệu trình duyệt. Hãy chép vào nơi chỉ mình bạn đọc được.",
  copy: "Chép mã",
  copied: "Đã chép",
  failed: "Trình duyệt không cho chép. Hãy chạm giữ vào mã để chép tay.",
  warn: "Cất xong thì mã biến mất khỏi máy này và không xem lại được. Ai có mã này đều vào được sơn môn của bạn.",
  done: "Tôi đã cất giữ",
  later: "Để sau, nhắc tôi trong Cài đặt",
};

/** Mã khôi phục, hiện ngay sau khi đăng ký. Chưa xác nhận đã cất thì mở lại được từ Cài đặt. */
export function RecoveryCode() {
  const [copied, setCopied] = useState(false);
  const { code } = recovery.value;
  if (!code || !showRecovery.value) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      toast(words.failed, { icon: "warning", tone: "bad" });
    }
  };
  return (
    <Dialog label={words.title} testid="recovery">
      <h2>{words.title}</h2>
      <p>{words.why}</p>
      <output class="recovery-code" data-testid="recovery-code">
        {code}
      </output>
      <Button kind={copied ? "plain" : "gold"} icon={copied ? "check" : "copy"} onClick={copy} testid="recovery-copy">
        {copied ? words.copied : words.copy}
      </Button>
      <p class="muted">{words.warn}</p>
      <Button kind="primary" big onClick={confirmRecoverySaved} testid="recovery-done">
        {words.done}
      </Button>
      <Button kind="quiet" onClick={() => (showRecovery.value = false)} testid="recovery-later">
        {words.later}
      </Button>
    </Dialog>
  );
}
