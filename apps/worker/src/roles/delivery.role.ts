import { startStubRole } from "./stub-role";
import type { RoleStarter } from "./types";

export const startDeliveryRole: RoleStarter = (ctx) => startStubRole("delivery", ctx);
