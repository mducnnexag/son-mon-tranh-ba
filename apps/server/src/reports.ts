import type { ReportBody, ReportView } from "@smtb/protocol";
import type { StoredReport, Table } from "./store.ts";

const MAX_PER_PLAYER = 50;
const KEEP_MS = 7 * 86_400_000;

/** Mã ngắn cho báo cáo và tin chat. Ngẫu nhiên nên không trùng sau khi máy chủ khởi động lại. */
export const shortId = (prefix: string): string =>
  prefix + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replaceAll("+", "-").replaceAll("/", "_");

/** Chiến báo của mọi người chơi. `touch` được gọi cho mỗi dòng cần ghi hoặc xóa. */
export class ReportBook {
  #byId = new Map<string, StoredReport>();
  /** Mới nhất đứng đầu. */
  #byPlayer = new Map<string, StoredReport[]>();
  #touch: (table: Table, id: string) => void;

  constructor(saved: StoredReport[], now: number, touch: (table: Table, id: string) => void) {
    this.#touch = touch;
    for (const report of saved.sort((a, b) => a.at - b.at)) this.#insert(report, now);
  }

  get(id: string): StoredReport | undefined {
    return this.#byId.get(id);
  }

  list(player: string): ReportView[] {
    return (this.#byPlayer.get(player) ?? []).map(toView);
  }

  add(player: string, at: number, body: ReportBody): ReportView {
    const report: StoredReport = { id: shortId("r"), at, read: false, player, ...body };
    this.#insert(report, at);
    this.#touch("reports", report.id);
    return toView(report);
  }

  markRead(player: string, ids: readonly string[]): void {
    for (const id of ids) {
      const report = this.#byId.get(id);
      if (report?.player !== player || report.read) continue;
      report.read = true;
      this.#touch("reports", id);
    }
  }

  #insert(report: StoredReport, now: number): void {
    this.#byId.set(report.id, report);
    const list = [report, ...(this.#byPlayer.get(report.player) ?? [])];
    const keep = list.filter((r, i) => i < MAX_PER_PLAYER && r.at > now - KEEP_MS);
    this.#byPlayer.set(report.player, keep);
    for (const old of list) {
      if (keep.includes(old)) continue;
      this.#byId.delete(old.id);
      this.#touch("reports", old.id);
    }
  }
}

function toView({ player: _player, ...view }: StoredReport): ReportView {
  return view as ReportView;
}
