import { Vector3 } from "three";
import { getModel, type ModelId } from "../../models/index.ts";

const sizes = new Map<ModelId, Vector3>();

/** Kích thước hộp bao của một model, để đặt vật vừa chỗ mà không phải biết trước model to chừng nào. */
export function modelSize(id: ModelId): Vector3 {
  let size = sizes.get(id);
  if (!size) {
    const geometry = getModel(id);
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    sizes.set(id, (size = geometry.boundingBox!.getSize(new Vector3())));
  }
  return size;
}
