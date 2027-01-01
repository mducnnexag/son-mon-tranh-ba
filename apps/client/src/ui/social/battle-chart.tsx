/** Quân còn lại theo giây của hai bên, có mốc tuyệt kỹ. Mình nét liền, địch nét đứt, để không chỉ dựa vào màu. */
import { useState } from "preact/hooks";
import type { BattleLog, SideReport } from "@smtb/protocol";
import { heroes } from "@smtb/text";
import { shareAt } from "../activities/stage/script.ts";
import { compact, full } from "../kit/index.tsx";
import { reportText as text } from "../text-b.ts";

const W = 360;
const H = 190;
const BOX = { left: 38, right: 46, top: 14, bottom: 24 };

/** Số tròn ngay trên giá trị lớn nhất, để trục dễ đọc. */
export function niceTop(max: number): number {
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, max)));
  return Math.round(([1, 1.5, 2, 3, 4, 5, 8, 10].find((k) => k * unit >= max) ?? 10) * unit);
}

export function BattleChart({ log, me, foe }: { log: BattleLog; me: SideReport; foe: SideReport }) {
  const [at, setAt] = useState<number | null>(null);
  const end = log.points.at(-1)?.[0] ?? 0;
  if (end <= 0 || log.points.length < 2) return null;
  const top = niceTop(Math.max(me.initial, foe.initial));
  const x = (t: number) => BOX.left + (t / end) * (W - BOX.left - BOX.right);
  const y = (n: number) => H - BOX.bottom - (n / top) * (H - BOX.top - BOX.bottom);
  const counts = (t: number): [number, number] => {
    const [a, b] = shareAt(log, t);
    return [Math.round(a * me.initial), Math.round(b * foe.initial)];
  };
  const line = (i: 1 | 2, total: number) => log.points.map((p, n) => `${n ? "L" : "M"}${x(p[0]).toFixed(1)} ${y((p[i] / 1000) * total).toFixed(1)}`).join("");
  const last = counts(end);
  const ends: [number, number] = [y(last[0]), y(last[1])];
  // Hai nhãn cuối đường không được đè lên nhau.
  if (Math.abs(ends[0] - ends[1]) < 15) {
    const middle = Math.min(H - BOX.bottom - 8, (ends[0] + ends[1]) / 2);
    const mineAbove = last[0] >= last[1];
    ends[mineAbove ? 0 : 1] = middle - 8;
    ends[mineAbove ? 1 : 0] = middle + 8;
  }
  const point = at === null ? null : counts(at);
  const near = at === null ? undefined : log.signatures.find((s) => Math.abs(s.at - at) <= Math.max(1, end * 0.025));
  const move = (e: PointerEvent) => {
    const box = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const t = ((((e.clientX - box.left) / box.width) * W - BOX.left) / (W - BOX.left - BOX.right)) * end;
    setAt(Math.round(Math.min(end, Math.max(0, t))));
  };
  const key = (e: KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt(Math.round(Math.min(end, Math.max(0, (at ?? 0) + step * Math.max(1, end / 24)))));
  };

  return (
    <figure class="b-chart" data-testid="battle-chart">
      <figcaption>
        <b class="grow">{text.chart}</b>
        <span class="b-key" data-mine>
          {text.mine}
        </span>
        <span class="b-key">{text.theirs}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${text.chart}. ${text.mine}: ${full(me.initial)} → ${full(last[0])}. ${text.theirs}: ${full(foe.initial)} → ${full(last[1])}.`}
        tabIndex={0}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setAt(null)}
        onKeyDown={key}
        onBlur={() => setAt(null)}
      >
        {[0, top / 2, top].map((n) => (
          <g key={n} class="b-grid">
            <line x1={BOX.left} x2={W - BOX.right} y1={y(n)} y2={y(n)} />
            <text x={BOX.left - 6} y={y(n) + 4} text-anchor="end">
              {compact(n)}
            </text>
          </g>
        ))}
        {[0, end / 2, end].map((t, i) => (
          <text key={t} x={x(t)} y={H - 7} text-anchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}>
            {Math.round(t)}s
          </text>
        ))}
        {at !== null && <line class="b-cross" x1={x(at)} x2={x(at)} y1={BOX.top - 8} y2={H - BOX.bottom} />}
        <path class="b-line" d={line(2, foe.initial)} />
        <path class="b-line" data-mine d={line(1, me.initial)} />
        {log.signatures.map((s, i) => {
          const cy = y(counts(s.at)[s.mine ? 0 : 1]);
          return s.mine ? (
            <circle key={i} class="b-cast" data-mine cx={x(s.at)} cy={cy} r="5.5" />
          ) : (
            <rect key={i} class="b-cast" x={x(s.at) - 5} y={cy - 5} width="10" height="10" transform={`rotate(45 ${x(s.at)} ${cy})`} />
          );
        })}
        <text class="b-end" x={W - BOX.right + 7} y={ends[0] + 4}>
          {compact(last[0])}
        </text>
        <text class="b-end" x={W - BOX.right + 7} y={ends[1] + 4}>
          {compact(last[1])}
        </text>
      </svg>
      <p class="b-readout" aria-live="polite">
        {point && at !== null ? (
          <>
            <b>{text.seconds(at)}</b> · {text.mine} <b class="num">{full(point[0])}</b> · {text.theirs} <b class="num">{full(point[1])}</b>
            {near && <> · {near.mine ? text.mine : text.theirs}, {text.signature(heroes[near.hero].name, heroes[near.hero].skill)}</>}
          </>
        ) : (
          <span class="muted">{log.signatures.length > 0 ? text.castKey : text.touchKey}</span>
        )}
      </p>
      <details class="b-details">
        <summary>{text.chartTable}</summary>
        <table class="b-table">
          <thead>
            <tr>
              <th>{text.time}</th>
              <th>{text.mine}</th>
              <th>{text.theirs}</th>
            </tr>
          </thead>
          <tbody>
            {log.points
              .filter((_, i) => i % Math.ceil(log.points.length / 10) === 0 || i === log.points.length - 1)
              .map(([t, a, b]) => (
                <tr key={t}>
                  <td>{text.seconds(t)}</td>
                  <td>{full(Math.round((a / 1000) * me.initial))}</td>
                  <td>{full(Math.round((b / 1000) * foe.initial))}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
