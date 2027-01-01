/** Trang xem model khi phát triển: mở `/gallery.html`. Tham số trên URL: filter, yaw, pitch, size, ground. */
import { Box3, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, OrthographicCamera, Scene, Sphere, Vector3, WebGLRenderer } from "three";
import { HEROES } from "@smtb/config";
import { getModel, MODEL_IDS, portrait, type ModelId } from "./index.ts";

/** Số tam giác tối đa của từng nhóm, cũng là thứ bài kiểm thử canh giữ. */
export function budget(id: ModelId): number {
  const size = Number(id.at(-1));
  if (id.startsWith("troop")) return 200;
  if (id.startsWith("hero")) return 700;
  if (id.startsWith("stronghold")) return [900, 1600, 2400][size - 1]!;
  if (id.startsWith("building")) return [500, 900, 1400][size - 1]!;
  if (id.startsWith("tree")) return 60;
  if (id.startsWith("rock")) return 40;
  if (id.startsWith("peak")) return 150;
  if (id.startsWith("mountain")) return 6000;
  if (id === "boss") return 1500;
  if (id === "post" || id === "cart" || id === "bridge" || id === "gate") return 500;
  return 300;
}

const params = new URLSearchParams(location.search);
const form = document.querySelector("form")!;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
const defaults = { filter: "", yaw: "30", pitch: "38", size: "200", ground: "#a9b07a" };
for (const [name, value] of Object.entries(defaults)) field(name).value = params.get(name) ?? value;
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("input", draw);

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const scene = new Scene();
const sun = new DirectionalLight("#fff1d6", 2.2);
sun.position.set(-0.6, 1, 0.45);
scene.add(new HemisphereLight("#fff8e8", "#6d6a58", 1.6), sun);
const material = new MeshLambertMaterial({ vertexColors: true });
const camera = new OrthographicCamera();

/** `unit`: số điểm ảnh cho một đơn vị; bỏ trống thì vừa khung. */
function snap(id: ModelId, size: number, unit?: number): HTMLCanvasElement {
  const mesh = new Mesh(getModel(id), material);
  const sphere = new Box3().setFromObject(mesh).getBoundingSphere(new Sphere());
  const half = unit ? size / unit / 2 : sphere.radius * 0.98;
  Object.assign(camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 200 });
  camera.updateProjectionMatrix();
  const [yaw, pitch] = [Number(field("yaw").value), Number(field("pitch").value)].map((deg) => (deg * Math.PI) / 180) as [number, number];
  camera.position.copy(sphere.center).addScaledVector(new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), 60);
  camera.lookAt(sphere.center);
  const ratio = devicePixelRatio;
  renderer.setPixelRatio(ratio);
  renderer.setSize(size, size, false);
  scene.background = new Color(field("ground").value);
  scene.add(mesh);
  renderer.render(scene, camera);
  scene.remove(mesh);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * ratio;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.getContext("2d")!.drawImage(renderer.domElement, 0, 0);
  return canvas;
}

async function draw(): Promise<void> {
  const size = Number(field("size").value);
  const wanted = MODEL_IDS.filter((id) => id.includes(field("filter").value));
  const groups = Map.groupBy(wanted, (id) => id.split(":")[0]!);
  const main = document.querySelector("main")!;
  main.replaceChildren();
  for (const [name, ids] of groups) {
    const title = document.createElement("h2");
    title.textContent = `${name} (${ids.length})`;
    const section = document.createElement("section");
    for (const id of ids) {
      const figure = document.createElement("figure");
      const count = getModel(id).getAttribute("position").count / 3;
      const caption = document.createElement("figcaption");
      caption.textContent = `${id.split(":").slice(1).join(" ") || id} · ${count}`;
      figure.className = count > budget(id) ? "over" : "";
      figure.append(snap(id, size), caption);
      // Cỡ thật trong game: khoảng 90 điểm ảnh cho một ô ở mức nhìn gần.
      const tiny = snap(id, Math.min(90, size / 3), 60);
      tiny.style.cssText += ";position:absolute;right:0;bottom:0;border:1px solid #2a232033";
      if (!id.startsWith("mountain") && !id.startsWith("building")) figure.append(tiny);
      section.append(figure);
    }
    main.append(title, section);
  }
  if ("hero".includes(field("filter").value.split(":")[0]!)) {
    const section = document.createElement("section");
    for (const url of await Promise.all(HEROES.map((id) => portrait(id, 256)))) {
      const image = new Image(150, 150);
      image.src = url;
      section.append(image);
    }
    main.append(section);
  }
  document.body.dataset.ready = "1";
}
void draw();
