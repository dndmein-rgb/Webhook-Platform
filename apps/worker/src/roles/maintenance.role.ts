import { startStubRole } from "./stub-role";
import type { RoleStarter } from "./types";

export const startMaintenanceRole: RoleStarter = (ctx) => startStubRole("maintenance", ctx);
