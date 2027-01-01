import { world as config } from "@smtb/config";
import { Ground, heightAt, type Terrain } from "@smtb/sim/shared";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
} from "three";

/** Bảng màu tạm, chờ chốt phong cách hình ảnh. */
const COLORS: Record<Ground, Color> = {
  [Ground.water]: new Color("#5f7f86"),
  [Ground.plain]: new Color("#a9b07a"),
  [Ground.forest]: new Color("#5f7f55"),
  [Ground.mountain]: new Color("#8b8579"),
};
/** Sát mép bờ (độ cao 0) để nước phủ gần kín các ô nước. */
const WATER_Y = -0.02;

/** Đổi độ cao 0–1 của địa hình sang chiều cao trong cảnh: đồng bằng thoải, núi dựng. */
function elevation(h: number): number {
  if (h < 0.34) return (h - 0.34) * 10;
  if (h < 0.64) return (h - 0.34) * 3;
  return 0.9 + (h - 0.64) * 32;
}

function buildChunk(terrain: Terrain, startX: number, startY: number): BufferGeometry {
  const width = Math.min(config.chunkSize, terrain.size - startX);
  const depth = Math.min(config.chunkSize, terrain.size - startY);
  const cells = width * depth;
  // Mỗi ô có bốn đỉnh riêng để mang đúng một màu.
  const positions = new Float32Array(cells * 4 * 3);
  const colors = new Uint8Array(cells * 4 * 3);
  const indices = new Uint16Array(cells * 6);
  const color = new Color();

  let cell = 0;
  for (let y = startY; y < startY + depth; y++) {
    for (let x = startX; x < startX + width; x++, cell++) {
      const kind = terrain.ground[y * terrain.size + x] as Ground;
      // Sáng tối xen kẽ nhẹ để nhìn ra ô khi phóng gần.
      color.copy(COLORS[kind]).multiplyScalar((x + y) % 2 === 0 ? 1 : 0.96);
      const corners = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] as const;
      corners.forEach(([cx, cy], i) => {
        const v = (cell * 4 + i) * 3;
        positions[v] = cx;
        positions[v + 1] = elevation(heightAt(terrain, cx, cy));
        positions[v + 2] = cy;
        colors[v] = color.r * 255;
        colors[v + 1] = color.g * 255;
        colors[v + 2] = color.b * 255;
      });
      const v = cell * 4;
      indices.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], cell * 6);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3, true));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Mặt đất chia mảnh, mảnh nào ngoài khung nhìn thì Three.js tự bỏ qua. Trục x, z ứng với x, y của bản đồ. */
export function buildTerrainMesh(terrain: Terrain): Group {
  const group = new Group();
  const ground = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  for (let y = 0; y < terrain.size; y += config.chunkSize) {
    for (let x = 0; x < terrain.size; x += config.chunkSize) {
      group.add(new Mesh(buildChunk(terrain, x, y), ground));
    }
  }

  const water = new Mesh(
    new PlaneGeometry(terrain.size, terrain.size).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ color: "#7fa3aa", transparent: true, opacity: 0.72 }),
  );
  water.position.set(terrain.size / 2, WATER_Y, terrain.size / 2);
  group.add(water);
  return group;
}
