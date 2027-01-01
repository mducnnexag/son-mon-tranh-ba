/** Chạy trong trình duyệt: dựng từng model và chụp theo góc nhìn trong game. `shoot.ts` gọi vào đây. */
import {
  AmbientLight,
  BackSide,
  Box3,
  type BufferGeometry,
  Color,
  DirectionalLight,
  FrontSide,
  type Material,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Sphere,
  Vector3,
  WebGLRenderer,
} from "three";
import { getModel, MODEL_IDS, type ModelId } from "../../apps/client/src/models/index.ts";

const renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true });
const scene = new Scene();
const sun = new DirectionalLight("#fff3dc", 2.4);
sun.position.set(-3, 6, 4);
scene.add(sun, new AmbientLight("#9fb4cf", 1.1));
const lit = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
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

export const ids = MODEL_IDS;

/** Ảnh dải ngang: mỗi hướng một ô `size` × `size`. Hàng trên là ảnh có ánh sáng, hàng dưới là ảnh mặt trước/mặt sau. */
export function shoot(id: ModelId, size: number, yaws: number[], pitchDeg: number, unitsPerCell?: number): { url: string; triangles: number; radius: number; height: number; width: number } {
  const geometry = getModel(id);
  const mesh = new Mesh<BufferGeometry, Material>(geometry, lit);
  scene.add(mesh);
  const box = new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never);
  const sphere = box.getBoundingSphere(new Sphere());
  const half = unitsPerCell ? unitsPerCell / 2 : sphere.radius * 1.04;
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
  const dimensions = box.getSize(new Vector3());
  return {
    url: renderer.domElement.toDataURL("image/png"),
    triangles: geometry.getAttribute("position").count / 3,
    radius: sphere.radius,
    height: dimensions.y,
    width: Math.max(dimensions.x, dimensions.z),
  };
}
