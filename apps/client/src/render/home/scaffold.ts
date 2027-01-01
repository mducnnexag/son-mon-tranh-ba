import { type BufferGeometry, Color } from "three";
import { Faces } from "../common/simple-shapes.ts";

const POLE = new Color("#a9924c");
const POLE_DARK = new Color("#8a7a3e");
const PLANK = new Color("#c39a63");
const CLOTH = new Color("#d8c59c");

let built: BufferGeometry | null = null;
/** Giàn giáo tre trong khối 1 × 1 × 1, cảnh kéo giãn cho vừa công trình. Gốc ở giữa mặt đáy. Dùng chung nên không hủy. */
export const scaffold = (): BufferGeometry => (built ??= build());

function build(): BufferGeometry {
  const faces = new Faces();
  const p = 0.013;
  const at = [-0.5, 0, 0.5];
  for (const x of at) {
    for (const z of at) {
      if (x === 0 && z === 0) continue;
      faces.box(x - p, 0, z - p, x + p, 1.06, z + p, POLE);
    }
  }
  for (const y of [0.32, 0.64, 0.96]) {
    for (const k of [-0.5, 0.5]) {
      faces.box(-0.55, y - p, k - p, 0.55, y + p, k + p, POLE_DARK);
      faces.box(k - p, y - p, -0.55, k + p, y + p, 0.55, POLE_DARK);
    }
  }
  // Sàn ván so le hai mặt trước và một mặt bên.
  faces.box(-0.5, 0.33, 0.5, 0.5, 0.35, 0.62, PLANK);
  faces.box(-0.5, 0.65, 0.5, 0.12, 0.67, 0.62, PLANK);
  faces.box(0.5, 0.65, -0.5, 0.62, 0.67, 0.5, PLANK);
  faces.box(-0.62, 0.33, -0.5, -0.5, 0.35, 0.5, PLANK);
  // Mảnh vải che bụi.
  faces.box(0.12, 0.38, 0.505, 0.48, 0.94, 0.515, CLOTH);
  return faces.build();
}
