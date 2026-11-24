import type { Logger, Metrics } from "@whk/observability";
import type { WorkerEnv } from "../config/env";

export interface RoleContext {
  logger: Logger;
  env: WorkerEnv;
  metrics: Metrics;
}

export interface RoleHandle {
  /** Stop taking work, drain what's in flight, release resources. */
  stop: () => Promise<void>;
}

export type RoleStarter = (ctx: RoleContext) => Promise<RoleHandle>;
