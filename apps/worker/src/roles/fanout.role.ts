import { startStubRole } from "./stub-role";
import type { RoleStarter } from "./types";

export const startFanoutRole: RoleStarter = (ctx) => startStubRole("fanout", ctx);
