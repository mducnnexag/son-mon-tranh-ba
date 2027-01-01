/** Chạy trong trình duyệt: dựng từng model và chụp theo góc nhìn trong game. `shoot.ts` gọi vào đây. */
import {
  AmbientLight,
  BackSide,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  FrontSide,
  HemisphereLight,
  type Material,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Sphere,
  Vector3,
  WebGLRenderer,
} from "three";
import { HEROES, SECT_HEROES, SECTS } from "@smtb/config";
import { budget } from "../../apps/client/src/models/budget.ts";
import { heroModels } from "../../apps/client/src/models/heroes/index.ts";
import { getModel, type Lod, MODEL_IDS, type ModelId, portrait } from "../../apps/client/src/models/index.ts";
import { banditChief } from "../../apps/client/src/models/monsters.ts";
import { type At, type P, type Paint, Sculpt } from "../../apps/client/src/models/sculpt.ts";

const renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true });
const scene = new Scene();
const sun = new DirectionalLight("#fff3dc", 2.4);
sun.position.set(-3, 6, 4);
scene.add(sun, new AmbientLight("#9fb4cf", 1.1));
// Pháp tuyến nằm sẵn trong model: mặt phẳng thì phẳng, chỗ bo mượt thì mượt, đúng như trong game.
const lit = new MeshLambertMaterial({ vertexColors: true });
const flat = (side: typeof FrontSide | typeof BackSide, color: string, behind: boolean) =>
  new ShaderMaterial({
    side,
    // Lưỡi kiếm, tà áo có hai mặt trùng nhau. Đẩy mặt sau lùi lại một chút để chúng không bị tính nhầm.
    ...(behind && { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }),
    vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `void main() { gl_FragColor = vec4(${color}, 1.0); }`,
  });
/** Trắng là mặt trước, đỏ là mặt sau. Model kín thì không hướng nào thấy mặt sau. */
const front = flat(FrontSide, "1.0, 1.0, 1.0", false);
const back = flat(BackSide, "1.0, 0.0, 0.0", true);
const camera = new OrthographicCamera();

const sectOf = new Map(SECTS.flatMap((sect) => SECT_HEROES[sect].map((hero) => [hero, sect] as const)));
/** Hiệp khách có thêm tên kèm phái, để lọc `hero:vo_dang` ra cả năm người Võ Đang. */
const aliases = (id: ModelId): string[] => {
  const hero = HEROES.find((name) => id === `hero:${name}`);
  return hero ? [id, `hero:${sectOf.get(hero)}:${hero}`] : [id];
};

/** Chọn mã chứa một trong các mẫu. Trong mẫu, `*` là đoạn bất kỳ. */
export function select(filters: string[]): ModelId[] {
  if (!filters.length) return [...MODEL_IDS];
  const patterns = filters.map((text) => new RegExp(text.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")));
  return MODEL_IDS.filter((id) => aliases(id).some((name) => patterns.some((pattern) => pattern.test(name))));
}

/** Ảnh chân dung đúng như trong game. Chỉ hiệp khách mới có. */
export async function face(id: ModelId, size: number): Promise<string | null> {
  const hero = HEROES.find((name) => id === `hero:${name}`);
  return hero ? portrait(hero, size) : null;
}

export type Shot = { url: string; triangles: number; budget: number; buildMs: number; radius: number; height: number; width: number };

/**
 * Ảnh dải ngang: mỗi hướng một ô `size` × `size`. Hàng trên là ảnh có ánh sáng, hàng dưới là ảnh mặt trước/mặt sau.
 * Bản `far` chụp cùng khung với bản gần để so được hai bóng. Model chỉ có một bản thì trả về `null`.
 */
export function shoot(id: ModelId, lod: Lod, size: number, yaws: number[], pitchDeg: number): Shot | null {
  const start = performance.now();
  const geometry = getModel(id, lod);
  const buildMs = performance.now() - start;
  const near = getModel(id);
  if (lod === "far" && geometry === near) return null;
  const mesh = new Mesh<BufferGeometry, Material>(geometry, lit);
  scene.add(mesh);
  const boxOf = (model: BufferGeometry) => new Box3().setFromBufferAttribute(model.getAttribute("position") as never);
  const sphere = boxOf(near).getBoundingSphere(new Sphere());
  const half = sphere.radius * 1.04;
  Object.assign(camera, { left: -half, right: half, top: half, bottom: -half, near: 0.01, far: sphere.radius * 20 + 20 });
  camera.updateProjectionMatrix();

  renderer.setSize(size * yaws.length, size * 2, false);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color(0), 0);
  renderer.autoClear = false;
  const pitch = (pitchDeg * Math.PI) / 180;
  const distance = sphere.radius * 8 + 5;
  for (const [column, yawDeg] of yaws.entries()) {
    const yaw = (yawDeg * Math.PI) / 180;
    const direction = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    camera.position.copy(sphere.center).addScaledVector(direction, distance);
    camera.lookAt(sphere.center);
    for (const [row, materials] of [[front, back], [lit]].entries()) {
      renderer.setViewport(column * size, row * size, size, size);
      renderer.setScissor(column * size, row * size, size, size);
      renderer.clear();
      for (const material of materials) {
        mesh.material = material;
        renderer.render(scene, camera);
      }
    }
  }
  scene.remove(mesh);
  const dimensions = boxOf(geometry).getSize(new Vector3());
  return {
    url: renderer.domElement.toDataURL("image/png"),
    triangles: geometry.getAttribute("position").count / 3,
    budget: budget(id, lod),
    buildMs: Math.round(buildMs * 10) / 10,
    radius: sphere.radius,
    height: dimensions.y,
    width: Math.max(dimensions.x, dimensions.z),
  };
}

// ───────────── Khuôn mặt ─────────────

/** Ghi lại tam giác nào thuộc đầu, mắt, miệng trong lúc model tự vẽ, nên không phải sửa mã game để tách mặt. */
class FaceProbe extends Sculpt {
  /** Hệ trục đang vẽ, gồm cả các hệ trục bọc ngoài. Hai lần `atHead` cùng tư thế thì trùng khóa. */
  #frame = "";
  #spans: { frame: string; from: number; to: number }[] = [];
  #paints: Paint[] = [];
  #head: { frame: string; marker: number; from: number; to: number } | undefined;

  override at(local: At, draw: () => void): void {
    const [outer, from] = [this.#frame, this.triangles];
    this.#frame += JSON.stringify(local);
    super.at(local, draw);
    this.#spans.push({ frame: this.#frame, from, to: this.triangles });
    this.#frame = outer;
  }

  override face(points: readonly P[], paint: Paint): void {
    super.face(points, paint);
    while (this.#paints.length < this.triangles) this.#paints.push(paint);
  }

  /** `face()` trong `heroes/parts.ts` gọi `dome` đầu tiên, ngay trong hệ trục đầu. */
  override dome(center: P, k: number, draw: () => void): void {
    if (this.#head) return super.dome(center, k, draw);
    // Tam giác mốc giữ vị trí hệ trục đầu. Màu tự sáng không tiêu số ngẫu nhiên nên phần vẽ sau vẫn y như trong game.
    const marker = this.triangles;
    this.face([[0, 0, 0], [1, 0, 0], [0, 1, 0]], "!#000000");
    super.dome(center, k, draw);
    this.#head = { frame: this.#frame, marker, from: marker + 1, to: this.triangles };
  }

  /** Đầu đã dựng thẳng, cằm ở y = 0, đỉnh ở y = 1, mặt nhìn về +z. Model không vẽ mặt bằng `face()` thì trả `null`. */
  cut(): Cut | null {
    const head = this.#head;
    if (!head) return null;
    const whole = this.finish(0.3, true);
    const position = whole.getAttribute("position");
    const corner = (i: number) => new Vector3().fromBufferAttribute(position as BufferAttribute, head.marker * 3 + i);
    const origin = corner(0);
    const [x, y] = [corner(1).sub(origin), corner(2).sub(origin)];
    const z = new Vector3().crossVectors(x, y).divideScalar(x.length());
    whole.applyMatrix4(new Matrix4().makeBasis(x, y, z).setPosition(origin).invert());

    const pick = (wanted: (t: number) => boolean): BufferGeometry => {
      const list = this.#paints.flatMap((_, t) => (t !== head.marker && wanted(t) ? [t] : []));
      const part = new BufferGeometry();
      for (const name of ["position", "normal", "color"]) {
        const from = whole.getAttribute(name).array;
        const to = new Float32Array(list.length * 9);
        list.forEach((t, i) => to.set(from.subarray(t * 9, t * 9 + 9), i * 9));
        part.setAttribute(name, new BufferAttribute(to, 3));
      }
      return part;
    };
    const skin = this.#paints[head.from];
    /** Nét vẽ trên da có tâm nằm trong khung cho trước. */
    const within = (x0: number, x1: number, y0: number, y1: number) => (t: number): boolean => {
      if (t < head.from || t >= head.to || this.#paints[t] === skin) return false;
      const [cx, cy] = [0, 1].map((k) => [0, 1, 2].reduce((sum, i) => sum + position.array[t * 9 + i * 3 + k]!, 0) / 3) as [number, number];
      return cx > x0 && cx < x1 && cy > y0 && cy < y1;
    };
    const eyes = [within(-0.31, -0.06, 0.31, 0.53), within(0.06, 0.31, 0.31, 0.53)] as const;
    return {
      head: pick((t) => this.#spans.some((s) => s.frame === head.frame && t >= s.from && t < s.to)),
      eyes: pick((t) => eyes.some((eye) => eye(t))),
      mouth: pick(within(-0.1, 0.1, 0.08, 0.235)),
      // Mắt nhắm không có lòng trắng.
      open: eyes.map((eye) => this.#paints.some((paint, t) => paint === "~#fdf7ec" && eye(t))),
    };
  }
}

type Cut = { head: BufferGeometry; eyes: BufferGeometry; mouth: BufferGeometry; /** Mắt bên trái ảnh, bên phải ảnh. */ open: boolean[] };

/** Nửa khung ảnh mặt, theo chiều cao đầu. `faces.py` dùng chung số này. */
const FACE_HALF = 0.72;
/** Đèn của ảnh chân dung trong `portrait.ts`. */
const studio = new Scene();
const key = new DirectionalLight("#fff0d2", 2.3);
key.position.set(-1.2, 1.5, 1.6);
const rim = new DirectionalLight("#9fb9e0", 1.5);
rim.position.set(1.4, 0.8, -1.2);
studio.add(new HemisphereLight("#fff6e4", "#8a7f78", 1.5), key, rim);
const inks = { black: "0.0, 0.0, 0.0", red: "1.0, 0.0, 0.0", green: "0.0, 1.0, 0.0" };
const ink = Object.fromEntries(Object.entries(inks).map(([name, color]) => [name, flat(FrontSide, color, false)])) as Record<keyof typeof inks, ShaderMaterial>;

export type FaceShot = { url: string; open: boolean[] };

/**
 * Bốn ô `size` × `size`: mặt chính diện, mặt quay nghiêng, mắt (đỏ) và miệng (lục) khi không có gì che, rồi khi có cả
 * tóc, râu, mũ. So hai ô cuối là biết bị che bao nhiêu.
 */
export function shootFace(id: ModelId, size: number): FaceShot | null {
  const draw = id === "hero:bandit" ? banditChief : heroModels[id.replace("hero:", "") as keyof typeof heroModels]?.draw;
  if (!draw) return null;
  const probe = new FaceProbe(id);
  draw(probe);
  const cut = probe.cut();
  if (!cut) return null;
  const parts: [BufferGeometry, Material][] = [[cut.eyes, ink.red], [cut.mouth, ink.green]];
  const tiles: [number, [BufferGeometry, Material][]][] = [[0, [[cut.head, lit]]], [0.6, [[cut.head, lit]]], [0, parts], [0, [[cut.head, ink.black], ...parts]]];
  Object.assign(camera, { left: -FACE_HALF, right: FACE_HALF, top: FACE_HALF, bottom: -FACE_HALF, near: 0.1, far: 20 });
  camera.position.set(0, 1.05, 6);
  camera.lookAt(0, 0.5, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(size * tiles.length, size, false);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color(0), 0);
  renderer.autoClear = false;
  for (const [column, [turn, layers]] of tiles.entries()) {
    renderer.setViewport(column * size, 0, size, size);
    renderer.setScissor(column * size, 0, size, size);
    renderer.clear();
    const meshes = layers.map(([geometry, material]) => new Mesh(geometry, material));
    for (const mesh of meshes) mesh.rotation.y = turn;
    studio.add(...meshes);
    renderer.render(studio, camera);
    studio.remove(...meshes);
  }
  return { url: renderer.domElement.toDataURL("image/png"), open: cut.open };
}
