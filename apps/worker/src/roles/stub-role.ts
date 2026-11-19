import type { RoleContext, RoleHandle } from "./types";

/** Phase 0 placeholder: proves role selection and graceful shutdown work end to end. */
export function startStubRole(name: string, ctx: RoleContext): Promise<RoleHandle> {
  ctx.logger.info(`${name} role started (stub)`);
  // Keeps the event loop alive, like a real poller/processor would.
  const heartbeat = setInterval(() => {
    ctx.logger.debug(`${name} heartbeat`);
  }, 30_000);

  return Promise.resolve({
    stop: () => {
      clearInterval(heartbeat);
      ctx.logger.info(`${name} role stopped`);
      return Promise.resolve();
    },
  });
}
