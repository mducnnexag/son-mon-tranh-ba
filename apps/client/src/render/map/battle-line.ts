import { PACE, type Slot, STAND } from "./formation.ts";

/**
 * Bày một trận cho dễ nhìn từ camera (luôn nhìn từ phía +z xuống): đệ tử hai bên giáp mặt nhau dọc một tuyến, chủ tướng hai bên
 * tỷ thí ở đầu tuyến gần camera nhất, chỗ không ai che. Hai đạo tự tính riêng mà vẫn khớp nhau, vì chỉ dựa vào hai tâm.
 */
export type Line = {
  /** Hướng tới địch, dài 1. */
  dx: number;
  dz: number;
  /** Hướng dọc tuyến về phía camera, dài 1. Hai bên của một trận có cùng hướng này. */
  px: number;
  pz: number;
  /** Bên này lệch nửa bước để hai hàng đầu đứng xen kẽ nhau. */
  shift: number;
};
type Spot = { x: number; z: number };

/** Hàng đầu cách tuyến giáp mặt chừng này ô, hai chủ tướng cách nhau gấp đôi `DUEL`. */
export const CONTACT = 0.25;
export const DUEL = 0.46;
/** Hai tâm xa nhau hơn chừng này thì hàng đầu không kéo ra tới giữa đường nữa. */
const STRETCH = 2.4;

export function lineTo(from: Spot, to: Spot): Line {
  let dx = to.x - from.x;
  let dz = to.z - from.z;
  const gap = Math.hypot(dx, dz);
  if (gap < 0.05) [dx, dz] = [1, 0];
  else [dx, dz] = [dx / gap, dz / gap];
  // Đánh theo trục trước sau thì hai đầu tuyến cách camera như nhau: cả hai bên cùng chọn đầu bên phải màn hình.
  const level = Math.abs(dx) < 0.05;
  const first = level ? dz > 0 : dx > 0;
  const side = level ? (dz > 0 ? -1 : 1) : dx > 0 ? 1 : -1;
  return { dx, dz, px: -dz * side, pz: dx * side, shift: first ? 0 : PACE / 2 };
}

/** Giữa tuyến giáp mặt của hai đạo. */
function middle(from: Spot, to: Spot, line: Line): Spot {
  const half = Math.min(Math.hypot(to.x - from.x, to.z - from.z) / 2, STRETCH / 2);
  return { x: from.x + line.dx * half, z: from.z + line.dz * half };
}

/** Chỗ của một người khi hai đạo giáp mặt. `dash`: đang lao qua tuyến chừng này ô. */
export function rankSpot(from: Spot, to: Spot, line: Line, slot: Slot, dash: number, out: Spot): Spot {
  const mid = middle(from, to, line);
  const back = CONTACT - slot.ahead - dash;
  const along = slot.side - line.shift;
  out.x = mid.x + line.px * along - line.dx * back;
  out.z = mid.z + line.pz * along - line.dz * back;
  return out;
}

/** Hướng đấu của chủ tướng: nghiêng về trục ngang màn hình, để thấy mặt cả hai thay vì một người quay lưng. */
function duelAxis(line: Line): { x: number; z: number } {
  const toward = Math.abs(line.dx) > 0.05 ? Math.sign(line.dx) : Math.sign(line.dz);
  const x = line.dx * 0.5 + toward * 0.5;
  const z = line.dz * 0.5;
  const long = Math.hypot(x, z);
  return { x: x / long, z: z / long };
}

/** Chỗ và hướng đánh của chủ tướng khi đấu với chủ tướng bên kia. `grow`: hình đang được phóng to bao nhiêu. */
export function duelSpot(from: Spot, to: Spot, line: Line, grow: number, out: Spot & { yaw: number }): Spot & { yaw: number } {
  const mid = middle(from, to, line);
  const axis = duelAxis(line);
  out.x = mid.x + line.px * STAND - axis.x * DUEL * grow;
  out.z = mid.z + line.pz * STAND - axis.z * DUEL * grow;
  out.yaw = Math.atan2(axis.x, axis.z);
  return out;
}

/**
 * Chỗ trên vòng vây bán kính `radius` quanh `center`. `line` là hướng từ người đứng tới tâm vòng; người giữ bên trong dùng
 * cùng hướng đó với bán kính nhỏ hơn. Ai cũng đứng trên cung tròn nên không ai chui vào trong nhà.
 */
export function arcSpot(center: Spot, line: Line, radius: number, side: number, back: number, out: Spot): Spot {
  const r = Math.max(0.3, radius + back);
  const a = side / Math.max(radius, r);
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  out.x = center.x + r * (-line.dx * cos + line.px * sin);
  out.z = center.z + r * (-line.dz * cos + line.pz * sin);
  return out;
}

/** Xoay chủ tướng nghiêng về phía camera tối đa 30 độ để thấy mặt mà đòn vẫn hướng tới địch. */
export function showFace(yaw: number): number {
  const a = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  return a - Math.sign(a) * Math.min(0.52, Math.abs(a) * 0.45);
}
