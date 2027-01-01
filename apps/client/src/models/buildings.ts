/** Tám công trình trong cảnh sơn môn, mỗi phái một dáng, ba cỡ theo cấp. Nền tối đa 4 × 4, mặt tiền quay về +z. */
import type { BuildingId } from "@smtb/config";
import { clinic } from "./buildings/clinic.ts";
import type { Build } from "./buildings/common.ts";
import { farm } from "./buildings/farm.ts";
import { gate } from "./buildings/gate.ts";
import { library } from "./buildings/library.ts";
import { lumber } from "./buildings/lumber.ts";
import { mainHall } from "./buildings/main-hall.ts";
import { mine } from "./buildings/mine.ts";
import { training } from "./buildings/training.ts";

export { guardian, sectTree, type Size } from "./buildings/common.ts";

export const buildingBuilders: Record<BuildingId, Build> = { main_hall: mainHall, farm, lumber, mine, training, clinic, library, wall: gate };
