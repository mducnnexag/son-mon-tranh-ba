import { Color, CustomBlending, DoubleSide, FrontSide, type IUniform, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from "three";
import { shared } from "../common/materials.ts";

/** Nhiễu và đường cong chung cho mọi khối dựng. */
const COMMON = `
  float fxHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float fxNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fxHash(i), fxHash(i + vec2(1.0, 0.0)), f.x), mix(fxHash(i + vec2(0.0, 1.0)), fxHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fxBack(float a) { float b = a - 1.0; return 1.0 + 2.9 * b * b * b + 1.9 * b * b; }
  float fxOut(float a) { float b = 1.0 - a; return 1.0 - b * b * b; }`;

const INK = new Color("#2a2320");
const INK_GLSL = `vec3(${INK.r.toFixed(4)}, ${INK.g.toFixed(4)}, ${INK.b.toFixed(4)})`;
const PAINT = `
  // Sắc khuất của một màu: tối đi và ngả chàm như bóng trong cả thế giới.
  vec3 fxDark(vec3 c) { return c * vec3(0.46, 0.46, 0.58); }
  vec3 fxTone(float tone, vec3 tint, vec3 light) { return tone < 0.5 ? mix(fxDark(tint), tint, tone * 2.0) : mix(tint, light, tone * 2.0 - 1.0); }
  // glow 0: sáng tối theo cảnh; 1: tự sáng; quá 1: cộng thêm ánh sáng.
  vec4 fxInk(vec3 color, float alpha, float glow, vec3 sky) {
    vec3 lit = mix(max(sky, vec3(0.6)), vec3(1.0), min(glow, 1.0));
    gl_FragColor = vec4(color * lit, 1.0);
    #include <colorspace_fragment>
    return vec4(gl_FragColor.rgb * alpha, alpha * (1.0 - clamp(glow - 1.0, 0.0, 1.0)));
  }`;

function material(vertex: string, fragment: string, options: { uniforms?: Record<string, IUniform>; ground?: boolean; solid?: boolean }): ShaderMaterial {
  const result = new ShaderMaterial({
    uniforms: { ...shared, ...options.uniforms },
    vertexShader: `uniform float uTime; uniform vec3 uLight; uniform vec3 uSun; uniform float uNight;\n${COMMON}\n${NEARER}\n${vertex}`,
    fragmentShader: `uniform float uTime; uniform vec3 uLight; uniform float uNight;\n${COMMON}\n${PAINT}\n${fragment}`,
    depthWrite: options.solid ?? false,
    depthTest: !options.ground,
    // Hình trên mặt đất nằm trong lượt vẽ vật đặc, sau mặt đất và trước mọi vật khác.
    transparent: !options.ground && !options.solid,
    side: options.solid ? FrontSide : DoubleSide,
  });
  if (!options.solid) {
    result.blending = CustomBlending;
    result.blendSrc = OneFactor;
    result.blendDst = OneMinusSrcAlphaFactor;
  }
  return result;
}

/** Ẩn cả bản khi chưa tới giờ hoặc đã hết đời. */
const HIDE = "gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return;";
/** Nhích độ sâu về phía người xem để nét và dấu hiệu không bị quân, cây, cỏ cắt ngang, mà chỗ trên màn hình không đổi. */
const NEARER = `
  vec4 fxNearer(vec4 mv, float by) {
    vec4 clip = projectionMatrix * mv; vec4 front = projectionMatrix * (mv + vec4(0.0, 0.0, by, 0.0));
    clip.z = front.z / front.w * clip.w;
    return clip;
  }`;
const GATE = `
  float t = uTime - aLife.x;
  if (t < 0.0 || t >= aLife.y) { ${HIDE} }
  float k = t / aLife.y;
  float a = aLife.z > 0.0 ? clamp(t / aLife.z, 0.0, 1.0) : 1.0;
  float o = aLife.w > 0.0 ? clamp((t - aLife.y + aLife.w) / aLife.w, 0.0, 1.0) : 0.0;`;

// ───────────── Mảnh giấy cắt và khối đặc ─────────────

export const SPRITE_LAYOUT = { aFrom: 4, aTo: 4, aPath: 4, aSize: 4, aTint: 4, aLight: 4, aRect: 4, aLife: 4, aShow: 2 };

const MOVE = `
  attribute vec4 aFrom; attribute vec4 aTo; attribute vec4 aPath; attribute vec4 aSize; attribute vec4 aTint; attribute vec4 aLight; attribute vec4 aRect; attribute vec4 aLife; attribute vec2 aShow;
  vec3 fxMove(float t, out vec3 dir) {
    int move = int(aFrom.w + 0.5);
    if (move == 0) {
      float drag = aPath.x;
      float fall = exp(-drag * t);
      vec3 p = aFrom.xyz + aTo.xyz * (drag > 0.001 ? (1.0 - fall) / drag : t) + vec3(0.0, 0.5 * aTo.w * t * t, 0.0);
      dir = aTo.xyz * fall + vec3(0.0, aTo.w * t, 0.0);
      p.y = max(p.y, aPath.y);
      return p;
    }
    if (move == 1) {
      float s = pow(clamp(t / aPath.x, 0.0, 1.0), aPath.y);
      vec3 d = aTo.xyz - aFrom.xyz;
      dir = d + vec3(0.0, aTo.w * 4.0 * (1.0 - 2.0 * s), 0.0);
      return aFrom.xyz + d * s + vec3(0.0, aTo.w * 4.0 * s * (1.0 - s), 0.0);
    }
    float turn = aPath.w + aPath.x * t;
    float r = mix(aTo.x, aTo.y, fxOut(t / aLife.y));
    dir = vec3(-sin(turn), 0.0, cos(turn)) * (aPath.x < 0.0 ? -1.0 : 1.0);
    return aFrom.xyz + vec3(cos(turn) * r, aTo.z * (t / aLife.y), sin(turn) * r);
  }
  float fxScale(float t, float k, float a, float o) {
    int appear = int(aShow.x + 0.5);
    float s = appear == 0 ? fxBack(a) : appear == 5 ? mix(2.5, 1.0, fxOut(a)) : 1.0;
    if (int(aShow.y + 0.5) == 1) s *= 1.0 - o * o;
    return s * aSize.x * mix(1.0, aSize.z, fxOut(k));
  }`;

export function glyphMaterial(atlas: IUniform, ground: boolean): ShaderMaterial {
  return material(
    `${MOVE}
    varying vec2 vUv; varying vec2 vP; varying vec4 vTint; varying vec4 vLight; varying vec4 vShow; varying vec2 vMisc;
    void main() {
      ${GATE}
      vec3 dir; vec3 at = fxMove(t, dir);
      float size = fxScale(t, k, a, o);
      vec2 q = position.xy * vec2(size * aSize.y, size);
      float turn = (int(aFrom.w + 0.5) == 2 ? 0.0 : aPath.w) + aPath.z * t;
      float c = cos(turn), s = sin(turn);
      vec2 flat2 = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
      int face = int(aSize.w + 0.5);
      vec3 world = at; float shade = 1.0;
      vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      if (face == 0) {
        world += camR * flat2.x + camU * flat2.y;
      } else if (face == 1) {
        // Mũi hướng theo đường bay, mặt giấy luôn quay về người xem.
        vec3 f = normalize(dir + vec3(0.0, 1e-4, 0.0));
        vec3 r = normalize(cross(f, cameraPosition - at));
        world += r * q.x + f * q.y;
      } else if (face == 2) {
        // Nằm trên đất, đầu hình chỉ về -z khi góc bằng 0.
        world += vec3(flat2.x, 0.0, -flat2.y);
      } else if (face == 3) {
        float yaw = aPath.w; world += vec3(cos(yaw), 0.0, -sin(yaw)) * q.x + vec3(0.0, q.y, 0.0);
      } else if (face == 4) {
        float b = turn * 0.73 + aLife.x * 5.0;
        vec3 p = vec3(q.x, cos(turn) * q.y, sin(turn) * q.y);
        p.xz = vec2(cos(b) * p.x - sin(b) * p.z, sin(b) * p.x + cos(b) * p.z);
        world += p; shade = 0.72 + 0.38 * abs(cos(turn));
      } else {
        // Đứng thẳng, chân ở điểm neo, xoay mặt về người xem.
        vec3 r = normalize(vec3(camR.x, 0.0, camR.z));
        world += r * (c * q.x + s * (q.y + size)) + vec3(0.0, c * (q.y + size) - s * q.x, 0.0);
      }
      vP = position.xy; vTint = aTint; vLight = aLight; vShow = vec4(aShow, a, o); vMisc = vec2(shade, fract(aLife.x * 7.31 + aFrom.x));
      vUv = aRect.xy + aRect.zw * vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
      gl_Position = ${ground ? "projectionMatrix * viewMatrix * vec4(world, 1.0)" : "fxNearer(viewMatrix * vec4(world, 1.0), 1.1)"};
    }`,
    `uniform sampler2D uAtlas;
    varying vec2 vUv; varying vec2 vP; varying vec4 vTint; varying vec4 vLight; varying vec4 vShow; varying vec2 vMisc;
    void main() {
      vec4 cut = texture2D(uAtlas, vUv);
      float w = fwidth(cut.a) * 0.7;
      float cover = w < 0.3 ? smoothstep(0.5 - w, 0.5 + w, cut.a) : cut.a;
      int appear = int(vShow.x + 0.5); int vanish = int(vShow.y + 0.5); float a = vShow.z, o = vShow.w;
      float r = length(vP);
      if (appear == 1) cover *= a;
      else if (appear == 2) cover *= 1.0 - smoothstep(a * 1.2 - 0.08, a * 1.2, r);
      else if (appear == 3) cover *= step(fract(atan(vP.x, vP.y) / 6.28318 + 1.0), a);
      else if (appear == 4) cover *= step(vP.y * 0.5 + 0.5, a);
      else if (appear == 5) cover *= min(1.0, a * 3.0);
      float rim = 0.0;
      if (o > 0.0) {
        if (vanish == 2) cover *= 1.0 - o;
        else if (vanish == 4) cover *= step(o, vP.y * 0.5 + 0.5);
        else if (vanish != 1) {
          float n = fxNoise(vP * 3.5 + vMisc.y * 50.0) * 0.65 + fxNoise(vP * 9.0 + vMisc.y * 31.0) * 0.35;
          float edge = o * 1.05;
          cover *= smoothstep(edge - 0.04, edge + 0.02, n);
          if (vanish == 3) rim = 1.0 - smoothstep(edge + 0.05, edge + 0.2, n);
        }
      }
      float alpha = cover * vLight.a;
      if (alpha < 0.01) discard;
      vec3 color = fxTone(clamp(cut.r / max(cut.a - cut.g, 0.001), 0.0, 1.0), vTint.rgb, vLight.rgb);
      color = mix(color, ${INK_GLSL}, smoothstep(0.3, 0.7, cut.g / max(cut.a, 0.001)));
      color = mix(color, mix(vec3(1.0, 0.62, 0.2), vLight.rgb, 0.4), rim);
      gl_FragColor = fxInk(color * vMisc.x, alpha, vTint.a, uLight);
    }`,
    { uniforms: { uAtlas: atlas }, ground },
  );
}

/** Khối đặc gấp giấy: mảnh thoi, trụ sáu cạnh, tảng đá. Một hình chứa cả ba, mỗi bản chọn một. */
export function solidMaterial(): ShaderMaterial {
  return material(
    `${MOVE}
    attribute float aPart;
    varying vec4 vTint; varying vec3 vLight; varying vec3 vLocal; varying vec3 vMisc;
    void main() {
      ${GATE}
      if (abs(aPart - aRect.x) > 0.5) { ${HIDE} }
      vec3 dir; vec3 at = fxMove(t, dir);
      float size = fxScale(t, k, a, o);
      int face = int(aSize.w + 0.5);
      vec3 f = face == 1 ? normalize(dir + vec3(1e-4)) : vec3(0.0, 1.0, 0.0);
      vec3 r = normalize(abs(f.y) > 0.97 ? cross(vec3(0.0, 0.0, 1.0), f) : cross(vec3(0.0, 1.0, 0.0), f));
      vec3 u = cross(f, r);
      float turn = aPath.w + aPath.z * t; float c = cos(turn), s = sin(turn);
      vec3 p = position, n = normal;
      if (face == 4) {
        float b = turn * 0.73 + aLife.x * 5.0; float cb = cos(b), sb = sin(b);
        p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); p.xz = vec2(cb * p.x - sb * p.z, sb * p.x + cb * p.z);
        n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); n.xz = vec2(cb * n.x - sb * n.z, sb * n.x + cb * n.z);
      } else {
        p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
      }
      p *= vec3(size * aSize.y, size * aSize.y, size);
      if (int(aShow.x + 0.5) == 4) p.z *= a;
      vec3 world = at + r * p.x + u * p.y + f * p.z;
      vec3 n2 = normalize(r * n.x + u * n.y + f * n.z * aSize.y);
      float lit = 0.66 + 0.5 * max(0.0, dot(n2, uSun)) + 0.12 * n2.y;
      vTint = aTint; vLight = aLight.rgb; vLocal = position; vMisc = vec3(lit, int(aShow.y + 0.5) == 1 ? 0.0 : o, aLife.x);
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }`,
    `varying vec4 vTint; varying vec3 vLight; varying vec3 vLocal; varying vec3 vMisc;
    void main() {
      if (vMisc.y > 0.0 && fxNoise(vLocal.xy * 4.0 + vLocal.z * 7.0 + vMisc.z * 13.0) < vMisc.y * 1.05) discard;
      vec3 color = mix(fxDark(vTint.rgb), mix(vTint.rgb, vLight, smoothstep(0.95, 1.2, vMisc.x)), smoothstep(0.55, 0.9, vMisc.x));
      gl_FragColor = vec4(fxInk(color, 1.0, min(vTint.a, 1.0), uLight).rgb, 1.0);
    }`,
    { solid: true },
  );
}

// ───────────── Dải: vệt chém, kiếm khí, tia, lụa, xích ─────────────

export const STROKE_LAYOUT = { aA: 4, aB: 4, aC: 4, aW: 4, aTint: 4, aLight: 4, aLife: 4, aTail: 2 };

export const strokeMaterial = (): ShaderMaterial =>
  material(
    `attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aW; attribute vec4 aTint; attribute vec4 aLight; attribute vec4 aLife; attribute vec2 aTail;
    varying vec4 vTint; varying vec4 vLight; varying vec4 vAt; varying vec4 vMisc;
    vec3 bend(float s, out vec3 up) {
      if (aA.w < 0.5) {
        vec3 n = normalize(aB.xyz);
        vec3 e1 = abs(n.z) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(n, vec3(0.0, 0.0, 1.0)));
        vec3 e2 = cross(e1, n);
        float turn = aC.x + aC.y * s; float r = mix(aB.w, aC.w, s);
        up = n;
        return aA.xyz + (e1 * cos(turn) + e2 * sin(turn)) * r + n * aC.z * s;
      }
      vec3 along = aB.xyz - aA.xyz;
      vec3 side = normalize(vec3(-along.z, 0.0, along.x) + vec3(1e-4, 0.0, 0.0));
      up = vec3(0.0, 1.0, 0.0);
      float wave = s * aC.y * 6.28318 + aC.z; float swell = aC.x * sin(3.14159 * s);
      return aA.xyz + along * s + side * sin(wave) * swell + up * (aB.w * 4.0 * s * (1.0 - s) + 0.4 * abs(swell) * cos(wave));
    }
    void main() {
      float t = uTime - aLife.x;
      if (t < 0.0 || t >= aLife.y) { ${HIDE} }
      // Đầu dải chạy trước, đuôi đuổi theo; đuôi dài từ 1 trở lên thì cả dải ở lại.
      float h = aLife.z > 0.0 ? t / aLife.z : 1.0;
      float head = h < 1.0 ? pow(h, aTail.y) : h;
      float lo = aTail.x >= 1.0 ? 0.0 : clamp(head - aTail.x, 0.0, 1.0);
      float hi = min(1.0, head);
      float o = aLife.w > 0.0 ? clamp((t - aLife.y + aLife.w) / aLife.w, 0.0, 1.0) : 0.0;
      if (hi - lo < 0.001) { ${HIDE} }
      float u = position.x; float s = mix(lo, hi, u);
      vec3 up; vec3 at = bend(s, up);
      vec3 skip; vec3 tangent = normalize(bend(min(1.0, s + 0.012), skip) - bend(max(0.0, s - 0.012), skip) + vec3(0.0, 1e-5, 0.0));
      float facing = floor(aW.y / 10.0); float style = aW.y - facing * 10.0;
      vec3 side = facing < 0.5 ? normalize(cross(tangent, cameraPosition - at)) : facing < 1.5 ? normalize(cross(tangent, up)) : up;
      float tail = 1.0 - min(1.0, u / max(aW.z, 0.001)); float nose = clamp((u - 1.0 + aW.w) / max(aW.w, 0.001), 0.0, 1.0);
      float width = aW.x * (1.0 - tail * tail) * sqrt(1.0 - nose * nose);
      at += side * position.y * width;
      vTint = aTint; vLight = aLight; vAt = vec4(s, position.y, u, style);
      vMisc = vec4(o, width, fract(aLife.x * 3.17 + aA.x * 0.37), aA.w < 0.5 ? abs(aC.y) * max(aB.w, aC.w) : length(aB.xyz - aA.xyz));
      gl_Position = fxNearer(viewMatrix * vec4(at, 1.0), 0.9);
    }`,
    `varying vec4 vTint; varying vec4 vLight; varying vec4 vAt; varying vec4 vMisc;
    void main() {
      float s = vAt.x, v = vAt.y, u = vAt.z; int style = int(vAt.w + 0.5);
      float o = vMisc.x, seed = vMisc.z * 40.0, span = vMisc.w;
      float fv = fwidth(v) * 0.9; float av = abs(v);
      float alpha = 1.0 - smoothstep(1.0 - fv * 1.6, 1.0, av); vec3 color = vTint.rgb; float ink = 0.0;
      // Sợi lông bút: nhiễu kéo rất dài dọc theo dải.
      float hair = fxNoise(vec2(s * span * 1.3 + seed, v * 9.0 + seed)) * 0.7 + fxNoise(vec2(s * span * 3.0 - seed, v * 21.0)) * 0.3;
      if (style == 0) {
        // Kiếm quang: lõi trắng, thân màu, mép ngoài viền mực, đuôi xơ ra như bút khô.
        float dry = mix(0.62, 0.0, smoothstep(0.0, 0.55, u)) + o * 0.9;
        alpha *= smoothstep(dry - 0.03, dry + 0.05, hair + 0.12 * (1.0 - av));
        color = mix(vTint.rgb, vLight.rgb, smoothstep(-0.25, -0.15, v) * (1.0 - smoothstep(0.62, 0.7, v)) * smoothstep(0.12, 0.3, u));
        color = mix(color, fxDark(vTint.rgb), 1.0 - smoothstep(-0.72, -0.62, v));
        ink = smoothstep(0.84 - fv, 0.84 + fv, v);
      } else if (style == 1) {
        // Nét mực.
        float dry = mix(0.55, 0.04, smoothstep(0.0, 0.5, u)) + smoothstep(0.75, 1.0, av) * 0.35 + o;
        alpha *= smoothstep(dry - 0.03, dry + 0.06, hair + 0.05);
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.66, 0.74, hair) * 0.55);
      } else if (style == 2) {
        // Lụa: nếp gấp sáng tối xen nhau.
        float fold = sin(s * span * 2.6 + v * 1.4 + seed);
        color = mix(vTint.rgb, vLight.rgb, smoothstep(-0.05, 0.05, fold));
        color = mix(color, fxDark(vTint.rgb), smoothstep(0.72, 0.78, -fold));
        ink = smoothstep(0.8 - fv, 0.8 + fv, av);
        alpha *= step(o * 1.05, hair + 0.02);
      } else if (style == 3) {
        // Lửa: mép răng cưa, hai lớp màu.
        float lick = fxNoise(vec2(s * span * 2.2 - uTime * 5.0 + seed, seed)) * 0.5 + 0.5;
        float body = 1.0 - av / max(0.05, lick * (1.0 - o));
        alpha = smoothstep(0.0, fv * 2.0 + 0.02, body);
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.38, 0.46, body));
        ink = 1.0 - smoothstep(0.1, 0.16, body);
      } else if (style == 4) {
        // Tia sáng: ba nấc, không mờ nhòe.
        float core = (1.0 - av) * (1.0 - o);
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.5, 0.56, core));
        alpha = smoothstep(0.03, 0.08, core) * (0.55 + 0.45 * smoothstep(0.24, 0.3, core));
      } else if (style == 5) {
        // Khói, sương: mép vảy cuộn.
        float puff = abs(sin(s * span * 2.4 + seed)) * 0.28 + 0.7;
        alpha = (1.0 - smoothstep(puff - fv * 2.0, puff, av)) * smoothstep(o * 1.1 - 0.05, o * 1.1, hair + 0.04);
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.1, 0.2, v + 0.2 * sin(s * span * 2.4)));
        ink = smoothstep(puff - 0.17, puff - 0.12, av) * 0.8;
      } else {
        // Xích: mắt tròn nối nhau.
        float link = fract(s * span / max(0.05, vMisc.y * 2.6)); vec2 p = vec2((link - 0.5) * 2.3, v);
        float ring = length(p * vec2(0.92, 1.1));
        float bar = (1.0 - smoothstep(0.24, 0.3, av)) * step(0.66, abs(p.x));
        alpha = max(smoothstep(0.38, 0.44, ring) * (1.0 - smoothstep(0.92, 1.0, ring)), bar) * step(o, hair + 0.02);
        color = mix(vTint.rgb, vLight.rgb, step(0.0, v) * 0.8);
        ink = max(smoothstep(0.78, 0.84, ring), 1.0 - smoothstep(0.5, 0.56, ring)) * (1.0 - bar);
      }
      alpha *= vLight.a;
      if (alpha < 0.01) discard;
      gl_FragColor = fxInk(mix(color, ${INK_GLSL}, ink), alpha, vTint.a, uLight);
    }`,
    {},
  );

// ───────────── Vỏ tròn xoay: chuông, vòm, vòng sóng, cột, lốc, sen ─────────────

export const SHELL_LAYOUT = { aAt: 4, aShape: 4, aGrow: 4, aTint: 4, aLight: 4, aLife: 4 };

export const shellMaterial = (): ShaderMaterial =>
  material(
    `attribute vec4 aAt; attribute vec4 aShape; attribute vec4 aGrow; attribute vec4 aTint; attribute vec4 aLight; attribute vec4 aLife;
    varying vec4 vTint; varying vec4 vLight; varying vec3 vAt; varying vec2 vMisc; varying float vFace; varying float vEdge;
    void main() {
      ${GATE}
      float h = position.y; float turn = position.x * 6.28318; int kind = int(aAt.w + 0.5);
      float r = 1.0, y = h;
      if (kind == 0) { r = h > 0.99 ? 0.0 : 0.5 * pow(1.0 - h, 0.42) + 0.34 + 0.22 * pow(1.0 - h, 6.0); }
      else if (kind == 1) { r = cos(h * 1.5708); y = sin(h * 1.5708); }
      else if (kind == 2) { y = h * (0.72 + 0.28 * sin(turn * 9.0) * sin(turn * 4.0 + 1.3)); r = 1.0 - 0.1 * h + 0.26 * h * h; }
      else if (kind == 4) { r = mix(0.36, 1.0, pow(h, 1.25)) * (1.0 + 0.05 * sin(turn * 3.0 + h * 9.0 - uTime * 9.0)); }
      else if (kind == 5) { r = mix(0.3, 0.42 + 0.75 * h, a); y = h * mix(1.0, 0.72, a * h); }
      float grow = fxOut(clamp(t / max(aGrow.z, 0.001), 0.0, 1.0));
      float radius = aShape.x * mix(aGrow.x, 1.0, grow); float tall = aShape.y * mix(1.0, aGrow.y, grow);
      // Mọc từ đất lên, trừ vòng sóng vốn tự lan.
      float rise = kind == 2 ? 1.0 : fxBack(a);
      turn += aShape.z * h + aShape.w * t;
      vec3 world = aAt.xyz + vec3(cos(turn) * r * radius, y * tall * rise, sin(turn) * r * radius);
      vec3 out3 = normalize(vec3(cos(turn), kind == 1 ? h * 1.5 : 0.25 + h * h * h * 2.0, sin(turn)));
      vEdge = dot(out3, normalize(cameraPosition - world));
      vFace = vEdge > 0.0 ? 1.0 : 0.0;
      vTint = aTint; vLight = aLight; vAt = vec3(position.x, h, float(kind)); vMisc = vec2(o, fract(aLife.x * 3.7));
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }`,
    `varying vec4 vTint; varying vec4 vLight; varying vec3 vAt; varying vec2 vMisc; varying float vFace; varying float vEdge;
    void main() {
      float x = vAt.x, h = vAt.y; int kind = int(vAt.z + 0.5); float o = vMisc.x, seed = vMisc.y * 30.0;
      float fh = fwidth(h); vec3 color = vTint.rgb; float alpha = 1.0, ink = 0.0;
      if (kind == 0) {
        // Chuông đồng: đai ngang, vành miệng, hàng núm.
        float band = max(1.0 - smoothstep(0.02, 0.02 + fh, abs(h - 0.34)), 1.0 - smoothstep(0.02, 0.02 + fh, abs(h - 0.66)));
        float lip = 1.0 - smoothstep(0.09, 0.09 + fh, h);
        float knob = 1.0 - smoothstep(0.5, 0.6, length(vec2((fract(x * 14.0) - 0.5) * 2.2, (h - 0.5) * 11.0)));
        float rib = (1.0 - smoothstep(0.03, 0.06, abs(fract(x * 7.0) - 0.5))) * step(0.36, h) * step(h, 0.64);
        float rim = 1.0 - smoothstep(0.16, 0.3, abs(vEdge));
        float shine = smoothstep(0.55, 0.6, vEdge) * (1.0 - smoothstep(0.74, 0.78, vEdge));
        alpha = max(max(0.34, shine * 0.55), max(rib * 0.7, max(max(band, rim), max(lip, knob)) * 0.95));
        color = mix(vTint.rgb, vLight.rgb, max(max(knob, lip), shine) * 0.85);
        ink = max((1.0 - smoothstep(0.012, 0.012 + fh, abs(h - 0.1))) * 0.9, 1.0 - smoothstep(0.07, 0.12, abs(vEdge)));
      } else if (kind == 1) {
        // Vòm: lưới mai rùa.
        vec2 g = vec2(x * 12.0, h * 5.0); g.x += 0.5 * mod(floor(g.y), 2.0);
        vec2 f = abs(fract(g) - 0.5); float line = smoothstep(0.4, 0.46, max(f.x, f.y));
        float rim = (1.0 - smoothstep(0.12, 0.26, abs(vEdge))) * smoothstep(0.0, 0.1, h);
        alpha = max(max(0.16, rim * 0.9), line * 0.85) * (1.0 - smoothstep(0.9, 1.0, h) * 0.5);
        color = mix(vTint.rgb, vLight.rgb, line);
      } else if (kind == 2) {
        // Vòng sóng đất hoặc khí: chân đặc, ngọn xơ.
        float n = fxNoise(vec2(x * 40.0 + seed, h * 3.0)) * 0.6 + fxNoise(vec2(x * 90.0, h * 2.0 + seed)) * 0.4;
        alpha = step(h * 0.75 + o * 1.05, n + 0.3);
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.5, 0.56, h + n * 0.3));
        ink = (1.0 - smoothstep(0.07, 0.07 + fh, h)) * 0.85;
      } else if (kind == 3) {
        // Cột: nét cọ dựng đứng.
        float n = fxNoise(vec2(x * 26.0 + seed, h * 2.0 - uTime * 2.4)) * 0.65 + fxNoise(vec2(x * 70.0, h * 3.0 - uTime * 4.0)) * 0.35;
        alpha = smoothstep(0.34, 0.42, n - h * 0.42 + 0.14 - o * 0.9) * 0.85;
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.58, 0.64, n));
      } else if (kind == 4) {
        // Lốc: vệt cọ xoắn.
        float n = fxNoise(vec2(x * 9.0 + seed, h * 11.0)) * 0.7 + fxNoise(vec2(x * 24.0, h * 26.0 + seed)) * 0.3 + 0.06 - o * 0.9;
        alpha = smoothstep(0.5, 0.56, n) * (1.0 - smoothstep(0.88, 1.0, h));
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.68, 0.72, n));
        ink = (1.0 - smoothstep(0.58, 0.61, n)) * 0.55;
      } else {
        // Sen: mỗi cánh một thùy nhọn.
        float p = abs(fract(x * 8.0) - 0.5) * 2.0;
        float tip = (1.0 - p * p) * (1.0 - 0.28 * p) * 1.02 - h; float fp = fwidth(tip);
        alpha = smoothstep(0.0, fp, tip) * 0.96 * step(o * 1.05, fxNoise(vec2(x * 30.0, h * 5.0) + seed) + 0.02);
        color = mix(vTint.rgb, vLight.rgb, smoothstep(0.1, 0.75, h));
        ink = 1.0 - smoothstep(0.04, 0.04 + fp, tip);
      }
      if (kind < 2) alpha *= step(o * 1.05, fxNoise(vec2(x * 26.0, h * 9.0) + seed) + 0.02);
      // Nửa sau nhạt và tối hơn để thấy hình khối.
      alpha *= vLight.a * mix(0.55, 1.0, vFace); color = mix(fxDark(color), color, 0.45 + 0.55 * vFace);
      if (alpha < 0.01) discard;
      gl_FragColor = fxInk(mix(color, ${INK_GLSL}, ink), alpha, vTint.a, uLight);
    }`,
    {},
  );

// ───────────── Con số ─────────────

export const numberMaterial = (atlas: IUniform): ShaderMaterial => {
  const result = material(
    `attribute vec4 aAt; attribute vec4 aBox; attribute vec4 aRect; attribute vec4 aTint; attribute vec4 aLight; attribute vec4 aEdge; attribute vec4 aLife;
    uniform vec2 uPixel;
    varying vec2 vUv; varying vec3 vTint; varying vec3 vLight; varying vec3 vEdge; varying float vFade; varying float vP;
    void main() {
      ${GATE}
      float kick = aAt.w; float size = aLight.w;
      // Nảy to quá cỡ rồi về đúng cỡ, trôi lên và chậm dần.
      float pop = a < 0.3 ? mix(0.3, 1.0 + kick, a / 0.3) : mix(1.0 + kick, 1.0, fxOut((a - 0.3) / 0.7));
      float rise = fxOut(k) * (size * 0.9 + 16.0);
      vec2 px = (aBox.xy + position.xy * aBox.zw) * pop * (1.0 - 0.25 * o) + vec2(aTint.w * fxOut(k), rise);
      vec4 clip = projectionMatrix * viewMatrix * vec4(aAt.xyz, 1.0);
      clip.xy += px * uPixel * clip.w;
      gl_Position = clip;
      vUv = aRect.xy + aRect.zw * vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
      vTint = aTint.rgb; vLight = aLight.rgb; vEdge = aEdge.rgb; vFade = o; vP = position.x * 0.5 + 0.5;
    }`,
    `uniform sampler2D uAtlas;
    varying vec2 vUv; varying vec3 vTint; varying vec3 vLight; varying vec3 vEdge; varying float vFade; varying float vP;
    void main() {
      vec4 cut = texture2D(uAtlas, vUv);
      float w = fwidth(cut.a) * 0.7;
      float cover = (w < 0.3 ? smoothstep(0.5 - w, 0.5 + w, cut.a) : cut.a) * (1.0 - vFade * vFade);
      if (cover < 0.01) discard;
      vec3 color = fxTone(clamp(cut.r / max(cut.a - cut.g, 0.001), 0.0, 1.0), vTint, vLight);
      color = mix(color, vEdge, smoothstep(0.3, 0.7, cut.g / max(cut.a, 0.001)));
      gl_FragColor = fxInk(color, cover, 1.0, uLight);
    }`,
    { uniforms: { uAtlas: atlas } },
  );
  result.depthTest = false;
  return result;
};
