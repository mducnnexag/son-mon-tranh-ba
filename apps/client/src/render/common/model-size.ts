import { type Box3, Vector3 } from "three";
import { getModel, type ModelId } from "../../models/index.ts";

const sizes = new Map<ModelId, Vector3>();

/** Hộp bao của một model, đo trên bản nhẹ để không phải dựng bản nhiều chi tiết chỉ để biết cỡ. */
export function modelBounds(id: ModelId): Box3 {
  const geometry = getModel(id, "far");
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** Kích thước hộp bao, để đặt vật vừa chỗ mà không phải biết trước model to chừng nào. */
export function modelSize(id: ModelId): Vector3 {
  let size = sizes.get(id);
  if (!size) sizes.set(id, (size = modelBounds(id).getSize(new Vector3())));
  return size;
}
