import { Ground } from "@smtb/sim/shared";
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshLambertMaterial } from "three";
import { clamp, hash2, lerp, noise2, smoothstep } from "../common/noise.ts";
import { inkMaterial, shared } from "../common/materials.ts";
import type { Surface } from "./surface.ts";

/** Cạnh một mảnh mặt đất, tính bằng ô. Mảnh ngoài khung nhìn thì Three.js tự bỏ qua. */
export const CHUNK = 32;

type RGB = readonly [number, number, number];
const rgb = (hex: string): RGB => {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
};
/** Màu đất pha từ giấy điệp, hoa hòe và gỉ đồng. */
const C = {
  straw: rgb("#d3c67f"),
  grass: rgb("#b3b766"),
  moss: rgb("#8fa858"),
  sand: rgb("#e6dbb4"),
  bed: rgb("#8fa98e"),
  bedDeep: rgb("#3c6a72"),
  wood: rgb("#7f9a52"),
  woodDark: rgb("#698a4c"),
  slope: rgb("#a9a765"),
  rock: rgb("#b79c74"),
  rockDark: rgb("#8d8178"),
  rockHigh: rgb("#8b97a2"),
  road: rgb("#cfae78"),
} satisfies Record<string, RGB>;

const mixed: [number, number, number] = [0, 0, 0];
function mix(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Màu của một tam giác: theo loại đất, độ cao, độ dốc và vài lớp nhiễu. */
function faceColor(kind: number, cx: number, cy: number, height: number, steep: number, salt: number): RGB {
  let color: RGB;
  const wide = noise2(cx / 11, cy / 11, 5);
  const fine = noise2(cx / 3.5, cy / 3.5, 6);
  const grain = hash2(Math.floor(cx * 4), Math.floor(cy * 4), 7 + salt);
  if (height < -0.02) {
    color = mix(mix(C.sand, C.bed, smoothstep(0.03, 0.3, -height)), C.bedDeep, smoothstep(0.2, 0.9, -height));
  } else if (kind === Ground.pass) {
    color = mix(C.road, C.slope, smoothstep(0.55, 0.8, fine) * 0.6);
  } else if (height > 0.98 || kind === Ground.mountain) {
    const rock = mix(mix(C.rock, C.rockDark, fine), C.rockHigh, smoothstep(1.8, 3.4, height));
    color = mix(C.slope, rock, clamp(smoothstep(0.2, 0.5, steep) + smoothstep(1.1, 1.9, height + fine * 0.6), 0, 1) * 0.85);
  } else if (kind === Ground.forest) {
    color = mix(C.wood, C.woodDark, fine);
  } else {
    color = mix(mix(C.straw, C.grass, smoothstep(0.22, 0.5, wide * 0.8 + fine * 0.2)), C.moss, smoothstep(0.58, 0.8, wide * 0.7 + fine * 0.3));
    color = mix(color, C.sand, smoothstep(0.13, 0.03, height));
  }
  const shade = 0.955 + grain * 0.09;
  mixed[0] = clamp(color[0] * shade, 0, 1);
  mixed[1] = clamp(color[1] * shade, 0, 1);
  mixed[2] = clamp(color[2] * shade, 0, 1);
  return mixed;
}

function buildChunk(surface: Surface, startX: number, startY: number): BufferGeometry {
  const width = Math.min(CHUNK, surface.size - startX);
  const depth = Math.min(CHUNK, surface.size - startY);
  const row = width + 1;
  const grid = new Float32Array(row * (depth + 1) * 3);
  for (let y = 0; y <= depth; y++) {
    for (let x = 0; x <= width; x++) surface.vertex(startX + x, startY + y, grid, (y * row + x) * 3);
  }

  // Mỗi tam giác có ba đỉnh riêng để mang đúng một màu và một hướng sáng.
  const faces = width * depth * 2;
  const positions = new Float32Array(faces * 9);
  const normals = new Int8Array(faces * 12);
  const colors = new Uint8Array(faces * 12);
  let face = 0;
  for (let y = 0; y < depth; y++) {
    for (let x = 0; x < width; x++) {
      const a = y * row + x;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      const kind = surface.kind(startX + x, startY + y);
      const flip = hash2(startX + x, startY + y, 3) > 0.5;
      const triangles = flip ? [[a, c, b], [b, c, d]] : [[a, c, d], [a, d, b]];
      triangles.forEach((corners, salt) => {
        const [i, j, k] = corners.map((v) => v * 3) as [number, number, number];
        const ux = grid[j]! - grid[i]!;
        const uy = grid[j + 1]! - grid[i + 1]!;
        const uz = grid[j + 2]! - grid[i + 2]!;
        const vx = grid[k]! - grid[i]!;
        const vy = grid[k + 1]! - grid[i + 1]!;
        const vz = grid[k + 2]! - grid[i + 2]!;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const length = Math.hypot(nx, ny, nz) || 1;
        nx /= length;
        ny /= length;
        nz /= length;
        const cx = (grid[i]! + grid[j]! + grid[k]!) / 3;
        const cy = (grid[i + 2]! + grid[j + 2]! + grid[k + 2]!) / 3;
        const height = (grid[i + 1]! + grid[j + 1]! + grid[k + 1]!) / 3;
        const color = faceColor(kind, cx, cy, height, 1 - ny, salt);
        for (const [n, v] of [i, j, k].entries()) {
          const p = face * 9 + n * 3;
          positions[p] = grid[v]!;
          positions[p + 1] = grid[v + 1]!;
          positions[p + 2] = grid[v + 2]!;
          const o = face * 12 + n * 4;
          normals[o] = nx * 127;
          normals[o + 1] = ny * 127;
          normals[o + 2] = nz * 127;
          colors[o] = color[0] * 255;
          colors[o + 1] = color[1] * 255;
          colors[o + 2] = color[2] * 255;
          colors[o + 3] = 255;
        }
        face++;
      });
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(normals, 4, true));
  geometry.setAttribute("color", new BufferAttribute(colors, 4, true));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Mặt đất có bóng mây trôi rất nhẹ cho đỡ tĩnh. Tính theo đỉnh vì bóng mây rộng hơn ô đất nhiều. */
function groundMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        float cell(vec2 p) { return fract(sin(dot(p, vec2(12.7, 78.2))) * 43758.5); }
        float puff(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
        vec2 sky = position.xz * 0.055 + vec2(uTime * 0.012, uTime * 0.007);
        float shade = smoothstep(0.5, 0.72, puff(sky) * 0.7 + puff(sky * 2.3 + 7.0) * 0.3);
        vColor.rgb *= mix(vec3(1.0), vec3(0.84, 0.88, 0.95), shade);`,
      );
  };
  return material;
}

/** Khoảng cách từ mỗi đỉnh lưới trong nước tới bờ gần nhất, tính bằng ô và dừng ở `limit`. */
function shoreDistance(surface: Surface, limit: number): Float32Array {
  const row = surface.size + 1;
  const wet = (x: number, y: number) => {
    const kind = surface.kind(x, y);
    return kind === Ground.water || kind === Ground.bridge || kind === -1;
  };
  const distance = new Float32Array(row * row);
  for (let y = 0; y < row; y++) {
    for (let x = 0; x < row; x++) distance[y * row + x] = wet(x - 1, y - 1) && wet(x, y - 1) && wet(x - 1, y) && wet(x, y) ? limit : 0;
  }
  // Quét xuôi rồi quét ngược là đủ gần đúng khoảng cách thật.
  const relax = (i: number, x: number, y: number, dx: number, dy: number, step: number) => {
    if (x + dx < 0 || x + dx >= row || y + dy < 0 || y + dy >= row) return;
    distance[i] = Math.min(distance[i]!, distance[i + dy * row + dx]! + step);
  };
  for (const way of [-1, 1]) {
    for (let n = 0; n < row * row; n++) {
      const i = way < 0 ? n : row * row - 1 - n;
      const x = i % row;
      const y = (i - x) / row;
      relax(i, x, y, way, 0, 1);
      relax(i, x, y, 0, way, 1);
      relax(i, x, y, way, way, 1.414);
      relax(i, x, y, -way, way, 1.414);
    }
  }
  return distance;
}

/** Mọi ô có nước gộp thành một lưới, mang theo khoảng cách tới bờ để shader vẽ vành bọt. */
function buildWater(surface: Surface): { mesh: Mesh; rows: number[] } {
  const positions: number[] = [];
  const depths: number[] = [];
  const indices: number[] = [];
  const index = new Map<number, number>();
  const point = [0, 0, 0];
  const row = surface.size + 1;
  const shore = shoreDistance(surface, 8);
  const vertex = (x: number, y: number): number => {
    const key = y * row + x;
    let at = index.get(key);
    if (at === undefined) {
      surface.vertex(x, y, point, 0);
      at = depths.length / 2;
      index.set(key, at);
      positions.push(point[0]!, 0, point[2]!);
      depths.push(shore[key]!, -point[1]!);
    }
    return at;
  };
  /** Hàng ô `y` bắt đầu từ chỗ nào trong `indices`, để chỉ vẽ những hàng trong khung nhìn. */
  const rows: number[] = [];
  for (let y = 0; y < surface.size; y++) {
    rows.push(indices.length);
    for (let x = 0; x < surface.size; x++) {
      const kind = surface.kind(x, y);
      const near = kind === Ground.water || kind === Ground.bridge;
      if (!near && ![[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => surface.kind(x + dx!, y + dy!) === Ground.water)) continue;
      const [a, b, c, d] = [vertex(x, y), vertex(x + 1, y), vertex(x, y + 1), vertex(x + 1, y + 1)];
      if (hash2(x, y, 3) > 0.5) indices.push(a, c, b, b, c, d);
      else indices.push(a, c, d, a, d, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("aShore", new BufferAttribute(new Float32Array(depths), 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const mesh = new Mesh(
    geometry,
    inkMaterial({
      layer: "sheet",
      vertex: `
        attribute vec2 aShore; varying vec2 vShore; varying vec2 vAt;
        void main() {
          vShore = aShore; vAt = position.xz;
          vec4 mvPosition = viewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      // vShore.x: cách bờ mấy ô. vShore.y: độ sâu thật, dùng để mép nước ôm sát bờ đất.
      fragment: `
        varying vec2 vShore; varying vec2 vAt;
        float wobble(vec2 p) { return sin(p.x * 1.9 + sin(p.y * 1.3 + uTime * 0.5)) * 0.5 + sin(p.y * 2.3 - uTime * 0.35 + p.x * 0.7) * 0.5; }
        void main() {
          float w = wobble(vAt);
          float far = vShore.x + w * 0.1;
          vec3 color = mix(vec3(0.17, 0.42, 0.40), vec3(0.03, 0.125, 0.215), smoothstep(0.1, 4.5, far));
          float soft = fwidth(far) + 0.008;
          // Một viền bọt sát bờ, thêm một gợn mảnh ra vào theo nhịp sóng và đứt quãng.
          float beat = sin(uTime * 0.55 + vAt.x * 0.21 + vAt.y * 0.17);
          float line = 1.0 - smoothstep(0.022, 0.022 + soft, abs(far - 0.72 - 0.2 * beat));
          float foam = line * (0.3 - 0.14 * beat) * smoothstep(-0.25, 0.35, sin(vAt.x * 0.9 + sin(vAt.y * 1.1) * 1.4) + 0.3);
          foam = max(foam, (1.0 - smoothstep(0.015, 0.05, vShore.y + w * 0.012)) * 0.8);
          // Nét sóng ngắn ngoài xa.
          float row = sin(vAt.y * 2.1 + sin(vAt.x * 0.9) * 0.8);
          float dash = smoothstep(0.985, 0.995, row) * smoothstep(0.72, 0.84, sin(vAt.x * 1.5 + floor(vAt.y * 0.334) * 2.4 + uTime * 0.22));
          foam = max(foam, dash * 0.26 * smoothstep(1.6, 3.2, far));
          color = mix(color, vec3(0.80, 0.88, 0.80), foam);
          vec4 ink = vec4(color * uLight, clamp(0.72 + vShore.y * 1.6 + foam * 0.3, 0.0, 1.0) * smoothstep(-0.03, 0.01, vShore.y));
          // @out
        }`,
    }),
  );
  mesh.renderOrder = -3;
  // Mỗi khung hình chỉ vẽ vài hàng nên khối cầu bao của cả lưới không nói lên gì.
  mesh.frustumCulled = false;
  rows.push(indices.length);
  return { mesh, rows };
}

/** Mảnh đất nhô cao hơn chừng này mới đổ bóng. */
const HILLY = 1.3;
function highest(geometry: BufferGeometry): number {
  const points = geometry.getAttribute("position");
  let top = -Infinity;
  for (let i = 0; i < points.count; i++) top = Math.max(top, points.getY(i));
  return top;
}

/** Mặt đất và nước. Mảnh đất được dựng dần theo vùng nhìn. */
export class TerrainMesh {
  readonly group = new Group();
  #surface: Surface;
  #chunks = new Map<number, Mesh>();
  #ground = groundMaterial();
  #water: { mesh: Mesh; rows: number[] };

  constructor(surface: Surface) {
    this.#surface = surface;
    this.#water = buildWater(surface);
    this.group.add(this.#water.mesh);
  }

  /** Chỉ vẽ các hàng nước nằm trong vùng nhìn. */
  #showWater(z0: number, z1: number): void {
    const { mesh, rows } = this.#water;
    const row = (v: number) => clamp(v, 0, rows.length - 1);
    const from = rows[row(Math.floor(z0))]!;
    const count = rows[row(Math.ceil(z1))]! - from;
    mesh.visible = count > 0;
    mesh.geometry.setDrawRange(from, count);
  }

  /** Dựng các mảnh chạm vào vùng nhìn. Trả về `true` nếu còn mảnh chưa dựng vì đã hết phần việc của khung hình này. */
  show(x0: number, z0: number, x1: number, z1: number, budget: number): boolean {
    this.#showWater(z0, z1);
    const last = Math.ceil(this.#surface.size / CHUNK) - 1;
    const range = (v: number) => clamp(Math.floor(v / CHUNK), 0, last);
    for (let cy = range(z0); cy <= range(z1); cy++) {
      for (let cx = range(x0); cx <= range(x1); cx++) {
        const key = cy * 1_000 + cx;
        if (this.#chunks.has(key)) continue;
        if (budget-- <= 0) return true;
        const geometry = buildChunk(this.#surface, cx * CHUNK, cy * CHUNK);
        const mesh = new Mesh(geometry, this.#ground);
        mesh.receiveShadow = true;
        // Đồng bằng chỉ gợn nhẹ, không có bóng nào đáng vẽ.
        mesh.castShadow = highest(geometry) > HILLY;
        mesh.renderOrder = -4;
        mesh.matrixAutoUpdate = false;
        this.#chunks.set(key, mesh);
        this.group.add(mesh);
      }
    }
    return false;
  }
}
