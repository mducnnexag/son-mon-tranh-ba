/**
 * Khung vẽ của sân khấu: chạy đồng hồ, báo lại từng mốc cho phần giao diện quanh nó.
 * Khung trải kín màn hình để bóng tối và mảnh giấy không bị cắt ở mép, còn hai đội đứng gọn trong thẻ cha.
 */
import { useEffect, useRef } from "preact/hooks";
import { DUEL } from "./script.ts";
import { drawStage, type Scene } from "./stage.ts";

/** Trận đang tới đâu. Chỉ đổi vài lần mỗi trận, nên giao diện quanh sân khấu vẽ lại rất ít. */
export type Moment = {
  /** Số nhịp đã chạm. */
  landed: number;
  /** Nhịp đang tung tuyệt kỹ, hoặc -1. */
  casting: number;
  duel: "wait" | "reveal" | "hit" | "done";
};
export const START: Moment = { landed: 0, casting: -1, duel: "wait" };
/** Băng tên tuyệt kỹ còn nán lại chừng này sau khi đòn chạm. */
const LINGER = 420;

export function momentAt({ script: { beats }, duel }: Scene, ms: number): Moment {
  return {
    landed: beats.filter((b) => ms >= b.impact).length,
    casting: beats.findLastIndex((b) => !!b.cast && ms >= b.start && ms < b.impact + LINGER),
    duel: !duel || ms >= DUEL.leave ? "done" : ms < DUEL.reveal ? "wait" : ms < DUEL.impact ? "reveal" : "hit",
  };
}

const calmNow = (): boolean => document.documentElement.hasAttribute("data-calm");
/** Xong trận thì bên thắng còn reo mừng chừng này rồi đứng yên, khỏi tốn pin. */
const CHEER = 5_000;

type Props = { scene: Scene; /** Tốc độ: 1 là thường. */ speed: number; /** Nhảy thẳng tới cuối. */ over: boolean; onMoment?: (moment: Moment, before: Moment) => void; onEnd?: () => void };
export function Theater({ scene, speed, over, onMoment, onEnd }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ ms: 0, speed, moment: START, onMoment, onEnd });
  Object.assign(live.current, { speed, onMoment, onEnd });

  useEffect(() => {
    const now = live.current;
    now.ms = 0;
    now.moment = START;
  }, [scene]);

  useEffect(() => {
    const view = canvas.current!;
    const c = view.getContext("2d");
    if (!c) return;
    const now = live.current;
    const { length } = scene.script;
    if (over) now.ms = Math.max(now.ms, length);
    let frame = 0;
    let last = performance.now();
    let ended = over;
    const draw = (at: number) => {
      now.ms += Math.max(0, Math.min(64, at - last)) * (over ? 1 : now.speed);
      last = at;
      const { clientWidth: w, clientHeight: h } = view;
      const area = view.parentElement!.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (view.width !== Math.round(w * dpr) || view.height !== Math.round(h * dpr)) {
        view.width = Math.round(w * dpr);
        view.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      // Bảng kết quả trên máy nhỏ chiếm gần hết chỗ: thà để trống còn hơn vẽ quân đè lên con số.
      if (area.width > 0 && area.height > (over ? 120 : 0)) {
        const own = view.getBoundingClientRect();
        c.translate(area.left - own.left, area.top - own.top);
        drawStage(c, area.width, area.height, scene, now.ms, calmNow());
      }
      const moment = momentAt(scene, now.ms);
      const before = now.moment;
      if (moment.landed !== before.landed || moment.casting !== before.casting || moment.duel !== before.duel) {
        now.moment = moment;
        now.onMoment?.(moment, before);
      }
      if (!ended && now.ms >= length) {
        ended = true;
        now.onEnd?.();
      }
      if (now.ms < length + CHEER) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [scene, over]);

  return <canvas ref={canvas} class="b-theater" aria-hidden="true" />;
}
