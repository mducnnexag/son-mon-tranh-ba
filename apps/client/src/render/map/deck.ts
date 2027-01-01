import { type BufferGeometry, Color } from "three";
import { Faces } from "../common/simple-shapes.ts";
import { DECK_Y } from "./surface.ts";

const WOOD = [new Color("#a97b4f"), new Color("#9a6d45"), new Color("#b4875a")];
const DARK = new Color("#5e3f2a");
const RED = new Color("#b8402a");
const RED_LIGHT = new Color("#c9553d");
const GOLD = new Color("#e0a32e");
const STONE = new Color("#b3a78f");

const built = new Map<boolean, BufferGeometry>();

/**
 * Một nhịp cầu ván dài 1 ô theo trục z, rộng 3 ô, để ghép thành cầu dài bao nhiêu cũng được.
 * Nhịp cuối dốc xuống bờ về phía +z và có trụ đá.
 */
export function deck(end: boolean): BufferGeometry {
  const ready = built.get(end);
  if (ready) return ready;
  const faces = new Faces();
  const y = (z: number) => (end ? DECK_Y - Math.max(0, z + 0.25) * 0.32 : DECK_Y);
  const planks = 4;
  const reach = end ? 0.85 : 0.5;
  for (let i = 0; i < planks; i++) {
    const z0 = -0.5 + (i / planks) * (reach + 0.5);
    const z1 = -0.5 + ((i + 1) / planks) * (reach + 0.5) - 0.03;
    const color = WOOD[i % WOOD.length]!;
    const a = [-1.4, y(z0), z0];
    const b = [1.4, y(z0), z0];
    const c = [1.4, y(z1), z1];
    const d = [-1.4, y(z1), z1];
    faces.tri(a, d, c, color).tri(a, c, b, color);
  }
  for (const k of [-1, 1]) {
    const x = k * 1.38;
    faces.box(x - 0.05, -0.5, -0.06, x + 0.05, DECK_Y + 0.36, 0.06, RED);
    faces.cone(4, 0.1, DECK_Y + 0.36, 0, DECK_Y + 0.48, GOLD, 0.5, x, 0);
    faces.box(x - 0.03, DECK_Y + 0.22, -0.5, x + 0.03, DECK_Y + 0.28, 0.5, RED_LIGHT);
    // Thành cầu nhìn từ bên cạnh.
    faces.box(x - 0.06, DECK_Y - 0.12, -0.5, x + 0.06, DECK_Y - 0.005, 0.5, DARK);
    if (end) faces.box(x - 0.16, -0.3, 0.4, x + 0.16, DECK_Y + 0.3, 0.72, STONE);
  }
  const geometry = faces.build();
  built.set(end, geometry);
  return geometry;
}
