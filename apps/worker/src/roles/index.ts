import { startDeliveryRole } from "./delivery.role";
import { startFanoutRole } from "./fanout.role";
import { startMaintenanceRole } from "./maintenance.role";
import type { RoleName } from "./parse-roles";
import type { RoleStarter } from "./types";

export const ROLE_STARTERS: Record<RoleName, RoleStarter> = {
  fanout: startFanoutRole,
  delivery: startDeliveryRole,
  maintenance: startMaintenanceRole,
};
