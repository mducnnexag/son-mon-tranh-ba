import {
  AdditiveBlending,
  Color,
  CustomBlending,
  DoubleSide,
  FrontSide,
  type IUniform,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector2,
} from "three";

/** Giá trị dùng chung cho mọi shader tự viết. Cập nhật một lần mỗi khung hình. */
export const shared = {
  uTime: { value: 0 },
  /** 0 ban ngày, 1 đêm. */
  uNight: { value: 0 },
  /** Ánh sáng trên mặt phẳng nằm ngang. */
  uLight: { value: new Color(1, 1, 1) },
  /** Một điểm ảnh CSS trong tọa độ khung nhìn. */
  uPixel: { value: new Vector2(0.002, 0.002) },
};

/**
 * Cách một nhóm vật chuyển động trong vertex shader. Với mọi kiểu khác `still`, màu riêng của từng vật
 * (`instanceColor`) được dùng để chở tham số chuyển động, nên không đổi được màu.
 * - `sway`: cây đung đưa theo gió, không cần tham số.
 * - `march`: người, tham số là (pha, mức đi, mức đánh).
 * - `fly`: chim vỗ cánh, tham số là (pha, _, _).
 * - `breathe`: thở phập phồng, tham số là (pha, _, mức đánh).
 */
export type Motion = "still" | "sway" | "march" | "fly" | "breathe";

const MOVES: Record<Exclude<Motion, "still">, string> = {
  sway: `
    vec3 root = instanceMatrix[3].xyz;
    float gust = sin(uTime * 1.3 + root.x * 0.55 + root.z * 0.35) + 0.5 * sin(uTime * 2.7 + root.x * 1.7);
    transformed.xz += vec2(0.022, 0.012) * gust * transformed.y * transformed.y;`,
  march: `
    vec3 m = instanceColor;
    float top = clamp(transformed.y * 1.8, 0.0, 1.4);
    float gait = uTime * 10.0 + m.x * 6.283;
    transformed.y += abs(sin(gait)) * 0.055 * m.y;
    transformed.x += sin(gait) * 0.045 * top * m.y;
    transformed.z += 0.05 * top * m.y;
    float beat = uTime * 4.2 + m.x * 6.283;
    float hit = pow(max(0.0, sin(beat)), 5.0) * m.z;
    float wind = pow(max(0.0, sin(beat + 1.1)), 4.0) * m.z;
    transformed.z += (hit * 0.2 - wind * 0.07) * top;
    transformed.y += (wind * 0.5 - hit * 0.35) * smoothstep(0.09, 0.3, abs(transformed.z) + abs(transformed.x) * 0.5) * 0.35;
    transformed.y *= 1.0 + 0.018 * sin(uTime * 2.3 + m.x * 40.0);`,
  fly: `
    float flap = sin(uTime * 15.0 + instanceColor.x * 6.283);
    transformed.y += abs(transformed.x) * flap * 0.75 + flap * -0.03;`,
  breathe: `
    vec3 m = instanceColor;
    float breath = sin(uTime * 1.6 + m.x * 6.283);
    transformed.y *= 1.0 + 0.02 * breath;
    transformed.xz *= 1.0 + 0.012 * breath;
    float slam = pow(max(0.0, sin(uTime * 2.6)), 6.0) * m.z;
    transformed.z += slam * 0.22 * transformed.y;`,
};

const cache = new Map<Motion, MeshLambertMaterial>();

/** Vật liệu giấy gấp dùng chung cho mọi model: màu đặc theo đỉnh, mỗi kiểu chuyển động một bản. */
export function paper(motion: Motion): MeshLambertMaterial {
  let material = cache.get(motion);
  if (material) return material;
  material = new MeshLambertMaterial({ vertexColors: true });
  if (motion !== "still") {
    const move = MOVES[motion];
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shared.uTime;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace("#include <color_vertex>", "vColor = vec4(1.0);\nvColor.rgb *= color;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${move}`);
    };
    material.customProgramCacheKey = () => motion;
  }
  cache.set(motion, material);
  return material;
}

/** Vật liệu tự viết, đã nối sẵn giờ, ánh sáng và sương. Mảnh `fragment` phải gán `vec4 ink` (màu tuyến tính, độ đục). */
export function inkMaterial(options: {
  vertex: string;
  fragment: string;
  uniforms?: Record<string, IUniform>;
  /**
   * `sheet`: mặt nước, trộn lên mặt đất. `decal`: hình vẽ đè lên mặt đất, trước mọi vật thể.
   * `glass`: trong suốt giữa không trung. `over`: luôn nổi lên trên.
   */
  layer?: "solid" | "sheet" | "decal" | "glass" | "over";
  additive?: boolean;
  doubleSided?: boolean;
  fog?: boolean;
}): ShaderMaterial {
  const { layer = "solid", additive = false, fog = true } = options;
  const material = new ShaderMaterial({
    uniforms: { ...shared, fogColor: { value: new Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, ...options.uniforms },
    vertexShader: `
      uniform float uTime; uniform float uNight; uniform vec2 uPixel; uniform vec3 uLight;
      #include <common>
      ${fog ? "#include <fog_pars_vertex>" : ""}
      ${options.vertex}`,
    fragmentShader: `
      uniform float uTime; uniform float uNight; uniform vec3 uLight;
      #include <common>
      ${fog ? "#include <fog_pars_fragment>" : ""}
      ${options.fragment.replace(
        "// @out",
        `gl_FragColor = ink;
        #include <colorspace_fragment>
        ${fog ? "#include <fog_fragment>" : ""}`,
      )}`,
    fog,
    depthWrite: layer === "solid",
    depthTest: layer !== "decal" && layer !== "over",
    transparent: layer === "glass" || layer === "over",
    side: options.doubleSided ? DoubleSide : FrontSide,
  });
  if (layer === "decal" || layer === "sheet") {
    // Trộn màu nhưng vẫn nằm trong lượt vẽ vật đặc, để vẽ sau mặt đất và trước mọi vật khác.
    material.blending = CustomBlending;
    material.blendSrc = SrcAlphaFactor;
    material.blendDst = additive ? OneFactor : OneMinusSrcAlphaFactor;
  } else if (additive) {
    material.blending = AdditiveBlending;
  }
  return material;
}
