/** Tranh minh họa giấy gấp vẽ bằng SVG: nền cho từng hoạt động, triện son, hào quang, sao. */
import type { ComponentChildren } from "preact";

/** Pha một màu trong bảng với màu khác. `share` là phần trăm của màu đầu. */
const mix = (color: string, share: number, other = "paper") => `color-mix(in srgb, var(--${color}) ${share}%, var(--${other}))`;
const fill = (color: string) => ({ fill: color });

/** Ngọn núi gấp: mặt trái đón nắng, mặt phải ngả bóng, thêm một nếp gấp ở chân. */
function Peak({ x, y = 150, w, h, color, share = 100, other = "paper" }: { x: number; y?: number; w: number; h: number; color: string; share?: number; other?: string }) {
  const top = `${x},${y - h}`;
  const fold = `${x + w * 0.08},${y}`;
  return (
    <g>
      <polygon points={`${x - w / 2},${y} ${top} ${fold}`} style={fill(mix(color, share, other))} />
      <polygon points={`${top} ${x + w / 2},${y} ${fold}`} style={fill(`color-mix(in srgb, ${mix(color, share, other)} 78%, var(--ink))`)} />
      <polygon points={`${x - w / 2},${y} ${x - w * 0.2},${y - h * 0.42} ${x - w * 0.12},${y}`} style={fill(`color-mix(in srgb, ${mix(color, share, other)} 82%, var(--paper))`)} />
    </g>
  );
}

function Pine({ x, y, s = 1, color = "dong" }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-1.5" y="-6" width="3" height="7" style={fill("var(--hoe-dark)")} />
      {[0, 9, 18].map((up, i) => (
        <g key={up}>
          <polygon points={`${-12 + i * 3},${-5 - up} 0,${-22 - up} 0,${-5 - up}`} style={fill(`var(--${color})`)} />
          <polygon points={`0,${-22 - up} ${12 - i * 3},${-5 - up} 0,${-5 - up}`} style={fill(`var(--${color}-dark)`)} />
        </g>
      ))}
    </g>
  );
}

function Hall({ x, y, s = 1, roof = "son", tiers = 1 }: { x: number; y: number; s?: number; roof?: string; tiers?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {Array.from({ length: tiers }, (_, i) => {
        const w = 24 - i * 5;
        const base = -i * 20;
        return (
          <g key={i}>
            <rect x={-w * 0.7} y={base - 12} width={w * 0.7} height="12" style={fill(mix("hoe", 22))} />
            <rect x="0" y={base - 12} width={w * 0.7} height="12" style={fill(mix("hoe", 30, "paper-3"))} />
            <rect x="-3" y={base - 9} width="6" height="9" style={fill("var(--ink)")} />
            <polygon points={`${-w - 3},${base - 11} ${-w * 0.45},${base - 22} 0,${base - 22} 0,${base - 11}`} style={fill(`var(--${roof})`)} />
            <polygon points={`0,${base - 22} ${w * 0.45},${base - 22} ${w + 3},${base - 11} 0,${base - 11}`} style={fill(`var(--${roof}-dark)`)} />
          </g>
        );
      })}
    </g>
  );
}

function Flag({ x, y, h = 46, color = "son", flip = false }: { x: number; y: number; h?: number; color?: string; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})${flip ? " scale(-1 1)" : ""}`}>
      <rect x="-1.2" y={-h} width="2.4" height={h} style={fill("var(--ink)")} />
      <polygon points={`1,${-h + 2} 26,${-h + 6} 18,${-h + 13} 26,${-h + 21} 1,${-h + 22}`} style={fill(`var(--${color})`)} />
      <polygon points={`1,${-h + 12} 18,${-h + 13} 26,${-h + 21} 1,${-h + 22}`} style={fill(`var(--${color}-dark)`)} />
    </g>
  );
}

const Disc = ({ x, y, r, color }: { x: number; y: number; r: number; color: string }) => <circle cx={x} cy={y} r={r} style={fill(color)} />;
const Ground = ({ y, color }: { y: number; color: string }) => (
  <>
    <polygon points={`0,${y} 120,${y - 7} 260,${y + 3} 400,${y - 5} 400,150 0,150`} style={fill(color)} />
    <polygon points={`0,${y + 12} 170,${y + 5} 400,${y + 14} 400,150 0,150`} style={fill(`color-mix(in srgb, ${color} 84%, var(--ink))`)} />
  </>
);

export type SceneryKind = "quests" | "daily" | "bounty" | "encounters" | "boss" | "arena" | "campaign" | "dungeon" | "escort" | "defense" | "contest" | "guild";

const views: Record<SceneryKind, { sky: [string, string]; draw: (aside: boolean) => ComponentChildren }> = {
  quests: {
    sky: [mix("hoe", 34), mix("son", 16)],
    draw: () => (
      <>
        <Disc x={292} y={66} r={26} color={mix("son", 72)} />
        <Peak x={70} w={190} h={96} color="cham" share={34} />
        <Peak x={220} w={210} h={74} color="cham" share={46} />
        <Peak x={350} w={200} h={104} color="dong" share={52} />
        <Hall x={352} y={56} s={0.72} roof="hoe" tiers={2} />
        <Peak x={130} w={230} h={58} color="dong" share={80} />
        <Ground y={128} color={mix("dong", 88)} />
        <Pine x={40} y={136} s={1.05} />
        <Pine x={66} y={142} s={0.8} />
        <Pine x={262} y={138} s={0.85} />
      </>
    ),
  },
  daily: {
    sky: [mix("hoe", 46), mix("hoe", 14)],
    draw: () => (
      <>
        <Disc x={200} y={82} r={34} color="var(--hoe)" />
        <Peak x={60} w={220} h={78} color="dong" share={46} />
        <Peak x={330} w={240} h={90} color="dong" share={58} />
        <Ground y={118} color={mix("dong", 74)} />
        <Hall x={124} y={122} s={1} roof="son" />
        <Pine x={180} y={130} s={0.8} />
        <Pine x={300} y={132} s={1} />
        <Pine x={326} y={138} s={0.75} />
      </>
    ),
  },
  bounty: {
    sky: [mix("hoe", 30, "paper-3"), mix("hoe", 16)],
    draw: () => (
      <>
        <Peak x={40} w={200} h={70} color="hoe-dark" share={34} />
        <Peak x={360} w={220} h={86} color="hoe-dark" share={44} />
        <Ground y={122} color={mix("hoe-dark", 62)} />
        <Hall x={92} y={126} s={1.5} roof="cham" />
        <g transform="translate(262 62)">
          <rect x="-52" y="-22" width="104" height="64" style={fill("var(--hoe-dark)")} />
          <rect x="-46" y="-16" width="92" height="52" style={fill(mix("hoe-dark", 60, "paper-3"))} />
          <polygon points="-38,-10 -14,-12 -12,20 -37,22" style={fill("var(--paper)")} />
          <polygon points="-8,-9 14,-11 16,24 -6,23" style={fill("var(--paper-2)")} />
          <polygon points="20,-11 40,-8 39,18 21,20" style={fill("var(--paper)")} />
          <rect x="-44" y="42" width="6" height="34" style={fill("var(--ink)")} />
          <rect x="38" y="42" width="6" height="34" style={fill("var(--ink)")} />
          <circle cx="-25" cy="14" r="3" style={fill("var(--son)")} />
          <circle cx="30" cy="12" r="3" style={fill("var(--son)")} />
        </g>
      </>
    ),
  },
  encounters: {
    sky: [mix("cham", 82), mix("cham", 42)],
    draw: () => (
      <>
        <Disc x={306} y={42} r={19} color={mix("hoe", 30)} />
        <Peak x={80} w={220} h={92} color="cham-dark" share={74} />
        <Peak x={290} w={260} h={70} color="cham-dark" share={84} />
        <Ground y={124} color={mix("cham-dark", 92)} />
        <polygon points="176,150 226,150 212,124 204,124" style={fill(mix("hoe", 48, "cham"))} />
        {[24, 54, 92, 320, 352, 384].map((x, i) => (
          <Pine key={x} x={x} y={136 + (i % 2) * 8} s={1.25 - (i % 3) * 0.15} color="cham" />
        ))}
        <g transform="translate(232 120)">
          <rect x="-1" y="-34" width="2" height="36" style={fill("var(--ink)")} />
          <circle cx="8" cy="-24" r="17" style={{ fill: "var(--hoe)", opacity: 0.25 }} />
          <polygon points="2,-32 14,-32 12,-17 4,-17" style={fill("var(--hoe)")} />
        </g>
      </>
    ),
  },
  boss: {
    sky: [mix("son-dark", 86, "ink"), mix("son", 78)],
    draw: (aside) => (
      <>
        <Disc x={aside ? 300 : 200} y={76} r={48} color={mix("hoe", 62, "son")} />
        <Peak x={50} w={190} h={112} color="ink" share={76} other="son" />
        <Peak x={352} w={200} h={104} color="ink" share={80} other="son" />
        <g transform={`translate(${aside ? 300 : 200} 82)`}>
          <polygon points="-34,-6 -50,-46 -22,-24 0,-32 22,-24 50,-46 34,-6 26,30 0,46 -26,30" style={fill("var(--ink)")} />
          <polygon points="0,-32 22,-24 50,-46 34,-6 26,30 0,46" style={fill("color-mix(in srgb, var(--ink) 84%, black)")} />
          <polygon points="-22,-2 -5,7 -20,11" style={fill("var(--hoe)")} />
          <polygon points="22,-2 5,7 20,11" style={fill("var(--hoe)")} />
          <polygon points="-15,24 -9,24 -12,34" style={fill("var(--paper)")} />
          <polygon points="15,24 9,24 12,34" style={fill("var(--paper)")} />
          <polygon points="-9,20 9,20 0,25" style={fill("var(--son)")} />
        </g>
        <Ground y={132} color={mix("ink", 88, "son")} />
      </>
    ),
  },
  arena: {
    sky: [mix("hoe", 52), mix("son", 22)],
    draw: () => (
      <>
        <Peak x={70} w={210} h={88} color="cham" share={36} />
        <Peak x={330} w={230} h={98} color="cham" share={44} />
        <Ground y={122} color={mix("hoe-dark", 40)} />
        <polygon points="92,116 308,116 336,138 64,138" style={fill(mix("son", 78))} />
        <polygon points="64,138 336,138 336,150 64,150" style={fill("var(--son-dark)")} />
        <polygon points="130,119 270,119 286,133 114,133" style={fill(mix("hoe", 60, "son"))} />
        <Flag x={96} y={118} h={66} color="cham" />
        <Flag x={304} y={118} h={66} color="son" flip />
        <g transform="translate(200 84)" style={{ stroke: "var(--ink)", strokeWidth: 1.2, strokeLinejoin: "round" }}>
          <polygon points="-34,-32 -28,-34 16,22 12,26" style={fill("var(--paper)")} />
          <polygon points="34,-32 28,-34 -16,22 -12,26" style={fill("var(--paper-2)")} />
          <polygon points="8,16 20,26 16,31 4,21" style={fill("var(--hoe)")} />
          <polygon points="-8,16 -20,26 -16,31 -4,21" style={fill("var(--hoe)")} />
        </g>
      </>
    ),
  },
  campaign: {
    sky: [mix("cham", 30), mix("hoe", 22)],
    draw: () => (
      <>
        <Peak x={200} w={300} h={140} color="cham" share={54} />
        <polygon points="200,10 222,34 210,40 198,32 186,42 180,34" style={fill("var(--paper)")} />
        <Peak x={60} w={200} h={84} color="dong" share={66} />
        <Peak x={348} w={210} h={92} color="dong" share={74} />
        <Ground y={130} color={mix("dong", 90)} />
        <polyline points="120,148 210,132 150,112 232,96 184,78 214,60 198,44" style={{ fill: "none", stroke: "var(--hoe)", strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round", strokeDasharray: "1 9" }} />
        <Hall x={200} y={34} s={0.6} roof="son" />
        <Pine x={40} y={138} s={1} />
        <Pine x={320} y={138} s={1.1} />
        <Pine x={348} y={144} s={0.8} />
      </>
    ),
  },
  dungeon: {
    sky: [mix("cham-dark", 90, "ink"), mix("cham", 80)],
    draw: (aside) => (
      <>
        <Peak x={90} w={320} h={150} color="cham-dark" share={74} other="ink" />
        <Peak x={320} w={300} h={142} color="cham-dark" share={86} other="ink" />
        <g transform={aside ? "translate(92 0)" : undefined}>
        <polygon points="156,150 166,84 200,58 234,84 244,150" style={fill("var(--ink)")} />
        <polygon points="170,150 178,92 200,74 222,92 230,150" style={fill(mix("dong", 70, "ink"))} />
        <polygon points="184,150 190,104 200,94 210,104 216,150" style={fill(mix("hoe", 72, "dong"))} />
        {[118, 284].map((x) => (
          <g key={x} transform={`translate(${x} 132)`}>
            <rect x="-2" y="-16" width="4" height="18" style={fill("var(--hoe-dark)")} />
            <polygon points="-7,-16 0,-34 7,-16 0,-11" style={fill("var(--hoe)")} />
            <polygon points="-3,-16 0,-26 4,-16" style={fill("var(--son)")} />
          </g>
        ))}
        </g>
      </>
    ),
  },
  escort: {
    sky: [mix("hoe", 40), mix("son", 20)],
    draw: () => (
      <>
        <Disc x={96} y={56} r={20} color={mix("son", 62)} />
        <Peak x={130} w={260} h={84} color="son" share={34} />
        <Peak x={330} w={240} h={104} color="hoe-dark" share={40} />
        <Ground y={118} color={mix("hoe-dark", 54)} />
        <polygon points="0,146 400,128 400,138 0,150" style={fill(mix("hoe", 46))} />
        <g transform="translate(196 126)">
          <rect x="-42" y="-30" width="58" height="22" style={fill("var(--hoe-dark)")} />
          <polygon points="-46,-30 -36,-48 12,-48 20,-30" style={fill("var(--son)")} />
          <polygon points="-12,-48 12,-48 20,-30 -12,-30" style={fill("var(--son-dark)")} />
          <circle cx="-26" cy="-4" r="11" style={{ fill: "var(--paper-3)", stroke: "var(--ink)", strokeWidth: 3 }} />
          <circle cx="6" cy="-4" r="11" style={{ fill: "var(--paper-3)", stroke: "var(--ink)", strokeWidth: 3 }} />
          <polygon points="16,-18 58,-18 66,-30 74,-26 70,-16 60,-8 60,6 55,6 53,-6 34,-6 32,6 27,6 26,-8" style={fill("var(--ink)")} />
        </g>
        <Flag x={156} y={98} h={38} color="dong" />
      </>
    ),
  },
  defense: {
    sky: [mix("cham", 68), mix("son", 46)],
    draw: () => (
      <>
        <Peak x={60} w={230} h={110} color="cham" share={72} />
        <Peak x={340} w={240} h={118} color="cham" share={82} />
        <Ground y={128} color={mix("dong-dark", 88)} />
        {[104, 128, 152, 248, 272, 296].map((x) => (
          <g key={x}>
            <polygon points={`${x - 11},140 ${x - 11},92 ${x},78 ${x},140`} style={fill(mix("hoe-dark", 72))} />
            <polygon points={`${x},140 ${x},78 ${x + 11},92 ${x + 11},140`} style={fill("var(--hoe-dark)")} />
          </g>
        ))}
        <rect x="166" y="76" width="68" height="64" style={fill("var(--son-dark)")} />
        <rect x="178" y="92" width="22" height="48" style={fill("var(--ink)")} />
        <rect x="201" y="92" width="22" height="48" style={fill("color-mix(in srgb, var(--ink) 88%, var(--paper))")} />
        <polygon points="144,78 164,54 200,54 200,78" style={fill("var(--hoe)")} />
        <polygon points="200,54 236,54 256,78 200,78" style={fill("var(--hoe-dark)")} />
        <Flag x={104} y={88} h={44} color="son" flip />
        <Flag x={296} y={88} h={44} color="son" />
      </>
    ),
  },
  contest: {
    sky: [mix("son", 30), mix("hoe", 34)],
    draw: () => (
      <>
        <Peak x={90} w={260} h={92} color="son" share={30} />
        <Peak x={320} w={260} h={80} color="cham" share={34} />
        <Ground y={126} color={mix("hoe-dark", 52)} />
        {[
          { x: 140, h: 38, c: "cham" },
          { x: 200, h: 58, c: "hoe" },
          { x: 260, h: 28, c: "dong" },
        ].map(({ x, h, c }) => (
          <g key={x}>
            <rect x={x - 28} y={140 - h} width="28" height={h} style={fill(`var(--${c})`)} />
            <rect x={x} y={140 - h} width="28" height={h} style={fill(`var(--${c}-dark)`)} />
          </g>
        ))}
        <Flag x={196} y={82} h={56} color="son" />
        <Flag x={138} y={102} h={34} color="cham" flip />
      </>
    ),
  },
  guild: {
    sky: [mix("dong", 34), mix("hoe", 24)],
    draw: () => (
      <>
        <Peak x={60} w={220} h={90} color="dong" share={54} />
        <Peak x={210} w={240} h={112} color="cham" share={44} />
        <Peak x={350} w={220} h={96} color="dong" share={64} />
        <Ground y={124} color={mix("dong", 86)} />
        <Hall x={200} y={130} s={1.9} roof="son" tiers={1} />
        <Flag x={122} y={134} h={72} color="hoe" />
        <Flag x={278} y={134} h={72} color="hoe" flip />
        <Pine x={56} y={138} s={1} />
        <Pine x={346} y={140} s={1.1} />
      </>
    ),
  },
};

/** `aside`: dời hình chính sang phải, chừa góc trái cho chữ. */
export function Scenery({ kind, aside = false }: { kind: SceneryKind; aside?: boolean }) {
  const { sky, draw } = views[kind];
  const id = `sky-${kind}${aside ? "-aside" : ""}`;
  return (
    <svg class="b-scenery" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: sky[0] }} />
        <stop offset="1" style={{ stopColor: sky[1] }} />
      </linearGradient>
      <rect width="400" height="150" fill={`url(#${id})`} />
      {draw(aside)}
    </svg>
  );
}

/** Dải tranh ở đầu mỗi trang, chữ đặt trên băng giấy để luôn đọc rõ. */
/** Nền đất cho màn diễn trận: vẽ riêng cho khổ dọc, chân trời nằm trên cao để quân đứng trên đất. */
const grounds: Partial<Record<SceneryKind, { land: [string, string]; peak: [string, number, string] }>> = {
  arena: { land: [mix("hoe", 62), mix("son", 46)], peak: ["cham", 42, "paper"] },
  dungeon: { land: [mix("cham", 56, "ink"), mix("cham-dark", 84, "ink")], peak: ["cham-dark", 70, "ink"] },
  escort: { land: [mix("hoe", 46), mix("hoe-dark", 44)], peak: ["hoe", 52, "paper"] },
  boss: { land: [mix("son-dark", 64, "ink"), mix("ink", 84, "son")], peak: ["ink", 74, "son"] },
};
export function Battlefield({ kind }: { kind: SceneryKind }) {
  const { sky } = views[kind];
  const { land, peak } = grounds[kind] ?? { land: [mix("dong", 34), mix("dong", 62)], peak: ["cham", 34, "paper"] };
  const ridge = { color: peak[0], share: peak[1], other: peak[2] };
  const wood = kind === "arena";
  return (
    <svg class="b-scenery b-field" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <linearGradient id={`field-${kind}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: sky[0] }} />
        <stop offset="1" style={{ stopColor: sky[1] }} />
      </linearGradient>
      <linearGradient id={`land-${kind}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: land[0] }} />
        <stop offset="1" style={{ stopColor: land[1] }} />
      </linearGradient>
      <rect width="400" height="240" fill={`url(#field-${kind})`} />
      <Peak x={92} y={214} w={220} h={96} {...ridge} />
      <Peak x={318} y={214} w={250} h={116} {...ridge} />
      <Peak x={206} y={214} w={170} h={62} {...ridge} />
      <polygon points="0,206 130,198 262,208 400,196 400,600 0,600" fill={`url(#land-${kind})`} />
      {wood ? (
        <>
          <polygon points="40,232 360,232 430,600 -30,600" style={fill(mix("son", 58))} />
          {[92, 146, 200, 254, 308].map((x) => (
            <line key={x} x1={x} y1="232" x2={200 + (x - 200) * 1.44} y2="600" style={{ stroke: "var(--ink)", strokeOpacity: 0.16, strokeWidth: 1.5 }} />
          ))}
          <Flag x={70} y={234} h={84} color="cham" />
          <Flag x={316} y={234} h={84} color="son" flip />
        </>
      ) : (
        <>
          <polygon points="0,206 130,198 262,208 400,196 400,222 250,236 110,224 0,238" style={{ fill: "var(--ink)", opacity: 0.07 }} />
          <polygon points="0,420 190,380 400,436 400,600 0,600" style={{ fill: "var(--ink)", opacity: 0.06 }} />
          {kind !== "dungeon" && kind !== "boss" && [[74, 222, 0.9], [330, 218, 1], [302, 226, 0.7]].map(([x, y, s]) => <Pine key={x} x={x!} y={y!} s={s!} />)}
        </>
      )}
    </svg>
  );
}

export function Banner({ kind, title, children }: { kind: SceneryKind; title: ComponentChildren; children?: ComponentChildren }) {
  return (
    <div class="b-banner" data-kind={kind}>
      <Scenery kind={kind} aside />
      <div class="b-banner-text">
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

/** Triện lớn đóng nghiêng lên kết quả. */
export function Stamp({ text, tone = "var(--son)", small }: { text: string; tone?: string; small?: boolean }) {
  return (
    <span class="b-stamp" data-small={small || undefined} style={{ "--tone": tone }}>
      {text}
    </span>
  );
}

/** Hào quang xoay chậm sau phần thưởng. */
export const Rays = () => <i class="b-rays" aria-hidden="true" />;

/** Hàng sao, sao mới đạt nảy lên lần lượt. */
export function Stars({ count, of = 3, pop }: { count: number; of?: number; pop?: boolean }) {
  return (
    <span class="b-stars" data-pop={pop || undefined} role="img" aria-label={`${count} trên ${of} sao`}>
      {Array.from({ length: of }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" data-on={i < count || undefined} style={{ "--i": i }} aria-hidden="true">
          <path d="m12 2.500 2.900 6.100 6.600.900-4.800 4.600 1.200 6.600L12 17.500 6.100 20.700l1.200-6.600L2.500 9.500l6.600-.900Z" />
        </svg>
      ))}
    </span>
  );
}
