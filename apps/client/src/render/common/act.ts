/**
 * Động tác của người và máy, chạy trong vertex shader. Model không có xương: shader đoán tay, chân, thân theo chỗ
 * đứng của từng đỉnh rồi xoay từng phần, đủ thật ở cỡ vài chục điểm ảnh.
 *
 * Tham số gói trong bốn số của từng bản:
 * - x: kiểu động tác (phần nguyên) và nhịp riêng của từng người (phần lẻ).
 * - y: mức đi 0 tới 1; từ 2 tới 3 là đang ngã, từ 3 tới 4 là lún dần xuống đất.
 * - z: thế thủ chia tám nấc (phần nguyên) và nhát đánh 0 tới 1 (phần lẻ).
 * - w: chỉ hiệp khách. Dương là đang vận công, âm là đã tung chiêu ra.
 */

/** Kiểu động tác. Hiệp khách cộng thêm `HERO`. */
export const STYLE = { guard: 0, swift: 1, ranged: 2, shooter: 3, siege: 4, still: 5 } as const;
export type Style = keyof typeof STYLE;
const HERO = 8;
const STANCES = 8;

const unit = (v: number): number => Math.min(0.998, Math.max(0, v));
export const packStyle = (style: Style, phase: number, hero = false): number => STYLE[style] + (hero ? HERO : 0) + unit(phase);
/** `strike`: 0 là thu về, 1 là bổ hết tầm. `stance`: 0 đứng nghỉ, 1 thủ thế. */
export const packStrike = (stance: number, strike: number): number => Math.round(Math.min(1, Math.max(0, stance)) * STANCES) + unit(strike);
/** `fall`: 0 còn đứng, 1 đã nằm, 2 đã khuất. */
export const packWalk = (walk: number, fall: number): number => (fall > 0 ? 2 + Math.min(1.999, fall) : Math.min(1, Math.max(0, walk)));

export const ACT = `
mat2 spun(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
// Xoay quanh trục ngang, a dương là chúi về phía trước.
void pitch(inout vec3 p, inout vec3 n, float a, float y, float z) {
  mat2 r = spun(-a);
  p.zy = r * (p.zy - vec2(z, y)) + vec2(z, y);
  n.zy = r * n.zy;
}
void yaw(inout vec3 p, inout vec3 n, float a) { mat2 r = spun(-a); p.xz = r * p.xz; n.xz = r * n.xz; }
void roll(inout vec3 p, inout vec3 n, float a) { mat2 r = spun(a); p.xy = r * p.xy; n.xy = r * n.xy; }

void act(inout vec3 p, inout vec3 n) {
#ifdef USE_BATCHING_COLOR
  vec4 m = getBatchingColor(getIndirectIndex(gl_DrawID));
#elif defined(USE_INSTANCING_COLOR)
  vec4 m = vec4(instanceColor, 0.0);
#else
  vec4 m = vec4(5.0, 0.0, 0.0, 0.0);
#endif
  float style = floor(m.x);
  float seed = fract(m.x);
  bool hero = style > ${HERO - 0.5};
  if (hero) style -= ${HERO}.0;
  if (style > 4.5) return;
  float walk = m.y < 1.5 ? m.y : 0.0;
  float fall = m.y < 1.5 ? 0.0 : m.y - 2.0;
  float ready = floor(m.z) / ${STANCES}.0;
  float hit = fract(m.z) * ready;
  float back = ready - hit;
  float power = max(m.w, 0.0);
  float loosed = max(-m.w, 0.0);
  float gait = uTime * 10.0 + seed * 6.283;

  if (style > 3.5 && !hero) {
    // Cỗ máy cứng: lăn bánh thì xóc, bắn thì giật lùi và hếch mũi lên.
    pitch(p, n, sin(gait * 1.7) * 0.025 * walk - hit * 0.2 - fall * 0.1, 0.0, -0.18);
    roll(p, n, sin(gait * 1.1) * 0.035 * walk + min(fall, 1.0) * (seed > 0.5 ? 0.5 : -0.5));
    p.z -= hit * 0.13;
    p.y += abs(sin(gait * 1.7)) * 0.012 * walk + hit * 0.02 - min(fall, 1.0) * 0.07 - max(fall - 1.0, 0.0) * 0.7;
    return;
  }

  float tall = hero ? 0.84 : 0.6;
  float h = p.y / tall;
  float r = length(p.xz);
  float side = clamp(p.x * 18.0, -1.0, 1.0);
  float upper = smoothstep(0.3, 0.55, h);
  // Tay và binh khí: những gì chìa ra ngoài thân. Vật dài kéo tới sát đất vẫn phải xoay liền một khối.
  float inner = hero ? 0.16 : 0.115;
  float reach = smoothstep(inner, inner * 1.45, r);
  float arm = reach * max(smoothstep(0.3, 0.42, h), smoothstep(inner * 1.5, inner * 1.8, r));

  float lean = 0.0, twist = 0.0, raise = 0.0, push = 0.0, lift = 0.0;
  if (style < 0.5) {
    // Hộ Pháp: nhấc binh khí lên cao, nện xuống bằng cả thân người.
    raise = -0.75 * back + 0.95 * hit;
    lean = -0.14 * back + 0.42 * hit;
    push = 0.1 * hit;
    lift = 0.07 * back * upper - 0.05 * hit * arm;
  } else if (style < 1.5) {
    // Khinh Công: lướt tới sát mặt địch chém một nhát rồi bật lùi về.
    push = 0.36 * hit - 0.06 * back;
    lean = 0.16 * back + 0.5 * hit;
    twist = 0.55 * back - 0.85 * hit;
    raise = -0.3 * back + 0.35 * hit;
    lift = sin(min(hit, 1.0) * 3.14) * 0.09;
  } else if (style < 2.5) {
    // Ám Khí: vặn người lấy đà rồi giật tay ném.
    twist = 0.7 * back - 0.55 * hit;
    lean = -0.16 * back + 0.26 * hit;
    raise = -0.9 * back + 0.8 * hit;
    push = 0.06 * hit;
  } else {
    // Nỏ và cơ quan cầm tay: giật lùi theo phát bắn.
    lean = 0.1 * back - 0.16 * hit;
    push = -0.09 * hit;
    raise = -0.28 * hit;
  }
  if (hero) { lean *= 0.9; push *= 1.05; lift *= 1.3; }

  // Vận công: người nhấc khỏi đất, ngả ra sau, hai tay đưa lên. Tung chiêu: dồn cả thân tới trước.
  lean += -0.26 * power + 0.5 * loosed;
  raise += -1.35 * power + 0.55 * loosed;
  lift += 0.17 * power + sin(uTime * 34.0) * 0.006 * power;
  push += 0.24 * loosed;

  // Bước đi: hai chân thay nhau, thân chúi tới, vai lắc ngược chân. Khinh Công thì chạy.
  float run = style > 0.5 && style < 1.5 ? 1.45 : 1.0;
  float leg = 1.0 - smoothstep(0.08, 0.42, h);
  float stride = sin(gait) * side;
  p.z += stride * 0.125 * tall * leg * walk * run;
  p.y += max(0.0, cos(gait) * side) * 0.045 * leg * walk * run;
  lean += 0.13 * walk * run;
  twist += sin(gait) * 0.2 * walk;
  raise -= stride * 0.28 * walk;
  lift += abs(cos(gait)) * 0.035 * walk * run;

  // Thở, và nhún nhẹ khi thủ thế.
  p.y *= 1.0 + 0.016 * sin(uTime * 2.3 + seed * 40.0) + 0.04 * power;
  lift += ready * (sin(uTime * 5.0 + seed * 23.0) * 0.012 - 0.012) * upper;

  pitch(p, n, raise * arm, 0.66 * tall, 0.0);
  yaw(p, n, twist * upper);
  pitch(p, n, lean * upper, 0.3 * tall, 0.0);
  p.z += push;
  p.y += lift;

  if (fall > 0.0) {
    // Ngã ngửa, mỗi người một hướng, nằm đó một lúc rồi khuất dần.
    float down = min(fall, 1.0);
    down *= down * (3.0 - 2.0 * down);
    yaw(p, n, (seed - 0.5) * 1.5 * down);
    pitch(p, n, -1.5 * down, 0.0, -0.09);
    p.z -= down * 0.1;
    p.y -= max(fall - 1.0, 0.0) * 0.3;
  }
}`;
