/** Ảnh chân dung chụp từ model hiệp khách. */
import { DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, OrthographicCamera, Scene, WebGLRenderer } from "three";
import type { HeroId } from "@smtb/config";
import { heroModels } from "./heroes/index.ts";
import { getModel } from "./index.ts";

const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

type Order = { hero: HeroId; size: number; done: (url: string) => void };
const shots = new Map<string, Promise<string>>();
let waiting: Order[] = [];

/** Ảnh chân dung (data URL, nền trong suốt) chụp từ chính model 3D. Đã nhớ. */
export function portrait(hero: HeroId, size = 128): Promise<string> {
  const key = `${hero}:${size}`;
  let shot = shots.get(key);
  if (!shot) {
    shot = new Promise((done) => {
      // Gom các lần gọi gần nhau vào một lượt, vì trình duyệt chỉ cho vài ngữ cảnh WebGL cùng lúc.
      if (waiting.length === 0) setTimeout(develop, 0);
      waiting.push({ hero, size, done });
    });
    shots.set(key, shot);
  }
  return shot;
}

function develop(): void {
  const orders = waiting;
  waiting = [];
  let renderer: WebGLRenderer | undefined;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setClearColor(0, 0);
    const material = new MeshLambertMaterial({ vertexColors: true });
    const scene = new Scene();
    const key = new DirectionalLight("#fff0d2", 2.3);
    key.position.set(-1.2, 1.5, 1.6);
    const rim = new DirectionalLight("#9fb9e0", 1.5);
    rim.position.set(1.4, 0.8, -1.2);
    scene.add(new HemisphereLight("#fff6e4", "#8a7f78", 1.5), key, rim);
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    for (const { hero, size, done } of orders) {
      const frame = heroModels[hero].frame;
      const mesh = new Mesh(getModel(`hero:${hero}`), material);
      mesh.rotation.y = frame.turn;
      scene.add(mesh);
      camera.left = camera.bottom = -frame.half;
      camera.right = camera.top = frame.half;
      const x = frame.x ?? 0;
      camera.position.set(x, frame.y + 0.55, 4);
      camera.lookAt(x, frame.y, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(size, size, false);
      renderer.render(scene, camera);
      done(renderer.domElement.toDataURL("image/png"));
      scene.remove(mesh);
    }
    material.dispose();
  } catch {
    // Không có WebGL: xóa khỏi bộ nhớ để lần sau thử lại.
    for (const { hero, size, done } of orders) {
      shots.delete(`${hero}:${size}`);
      done(BLANK);
    }
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
}
